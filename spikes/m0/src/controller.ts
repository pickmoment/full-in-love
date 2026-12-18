import { build, type Bundle, type Request } from './bundle.ts'
import type { Control, Files, Key, Run, Signal, Sound, Start } from './protocol.ts'

export type State = 'Idle' | 'Building' | 'Starting' | 'Running' | 'Failed' | 'Stopping'
export interface Host {
  runtimeURL: string
  createWorker(): Worker
  mount(): OffscreenCanvas
  release(): void
  audio(message: Sound): void
  log(run: Run, text: string, kind?: 'error' | 'ready' | 'stop', ms?: number): void
  render(): void
}

export class Controller {
  state: State = 'Idle'
  last?: Bundle
  current?: Request
  pending?: Request
  frame = 0
  phase = ''
  private host: Host
  private serial = 0
  private worker?: Worker
  private seq = 0
  private held = new Set<Key>()
  private progress = 0
  private stopTime = 0
  private timer?: ReturnType<typeof setTimeout>

  constructor(host: Host) {
    this.host = host
  }

  request(files: Files, revision: number, saveScope: string, started = performance.now()) {
    const request = { runId: ++this.serial, files, revision, started, saveScope }
    if (this.state === 'Idle' || this.state === 'Building') {
      void this.start(request)
    } else {
      this.pending = request
      this.cleanup()
    }
  }

  private async start(request: Request) {
    this.current = request
    this.frame = this.seq = 0
    this.state = 'Building'
    this.host.log(request, '실행본 준비 중')
    this.host.render()
    try {
      const bundle = await build(request)
      if (this.current !== request) return
      this.state = 'Starting'
      this.phase = 'Worker 시작'
      this.observe()
      const worker = this.host.createWorker()
      this.worker = worker
      worker.onmessage = (e: MessageEvent<Signal>) => this.receive(e.data)
      worker.onerror = (event) => {
        event.preventDefault()
        if (this.worker === worker) this.fail(event.message || 'Worker 시작 실패')
      }
      worker.onmessageerror = () => {
        if (this.worker === worker) this.fail('Worker 메시지 해석 실패')
      }
      const canvas = this.host.mount()
      const { files, runId, revision, saveScope } = request
      const command: Start = {
        type: 'Start',
        files,
        runId,
        revision,
        canvas,
        width: 640,
        height: 360,
        runtimeURL: this.host.runtimeURL,
        saveScope,
      }
      // Structured clone the files. Only transfer ownership of this run's canvas.
      worker.postMessage(command, [canvas])
      this.last = bundle
      this.host.render()
    } catch (error) {
      if (this.current === request) this.fail(String(error))
    }
  }

  private receive(signal: Signal) {
    const run = this.current
    if (!run || signal.runId !== run.runId || signal.revision !== run.revision) return
    if (this.state === 'Stopping') {
      if (signal.type === 'Stopped') this.finish(!signal.released)
      return
    }
    if (this.state !== 'Running' && this.state !== 'Starting') return
    switch (signal.type) {
      case 'Error':
        this.fail(signal.raw)
        return
      case 'Log':
        if (
          this.state === 'Starting' &&
          ['love.js 로드', 'WASM 초기화', '게임 초기화'].includes(signal.text)
        ) {
          this.phase = signal.text
          this.observe()
        }
        this.host.log(run, signal.text)
        break
      case 'Ready': {
        if (this.state !== 'Starting' || signal.frame < 1) return
        this.state = 'Running'
        this.frame = signal.frame
        this.observe()
        const ms = performance.now() - run.started
        this.host.log(run, `실행 중 · 첫 화면 ${ms.toFixed(1)} ms`, 'ready', ms)
        break
      }
      case 'Heartbeat':
        if (this.state !== 'Running' || signal.frame <= this.frame) return
        this.frame = signal.frame
        this.observe()
        break
      case 'Play':
      case 'Silence':
        try {
          this.host.audio(signal)
        } catch (error) {
          this.host.log(run, String(error), 'error')
        }
        return
    }
    this.host.render()
  }

  observe() {
    this.progress = performance.now()
  }
  stalled(hidden: boolean, now = performance.now()) {
    return !hidden && (this.state === 'Running' || this.state === 'Starting') && now - this.progress >= 2000
  }

  private post(control: Control) {
    if (!this.worker || !this.current) return
    const { runId, revision } = this.current
    this.worker.postMessage({ runId, revision, seq: ++this.seq, ...control })
  }
  input(key: Key, down: boolean) {
    if (this.state !== 'Running' || down === this.held.has(key)) return
    if (down) this.held.add(key)
    else this.held.delete(key)
    this.post({ type: 'Input', key, down })
  }
  blur() {
    for (const key of this.held) this.input(key, false)
  }
  private fail(raw: string) {
    if (!this.current || this.state === 'Stopping') return
    this.state = 'Failed'
    this.host.log(this.current, raw, 'error')
    this.host.render()
    this.cleanup()
  }
  stop() {
    this.pending = undefined
    this.cleanup()
  }
  private cleanup() {
    if (!this.current || this.state === 'Stopping') return
    this.stopTime = performance.now()
    this.state = 'Stopping'
    this.held.clear()
    this.host.release()
    this.host.render()
    if (!this.worker) return this.finish(false)
    this.timer = setTimeout(() => this.finish(true), Math.max(0, 500 - (performance.now() - this.stopTime)))
    try {
      this.post({ type: 'Stop' })
    } catch {
      this.finish(true)
    }
  }
  private finish(forced: boolean) {
    clearTimeout(this.timer)
    if (this.worker) {
      this.worker.onmessage = this.worker.onerror = this.worker.onmessageerror = null
      this.worker.terminate()
      this.worker = undefined
    }
    const run = this.current!
    this.current = undefined
    this.state = 'Idle'
    const ms = performance.now() - this.stopTime
    this.host.log(run, `${forced ? '강제 종료' : '정지 완료'} · ${ms.toFixed(1)} ms`, 'stop', ms)
    const next = this.pending
    this.pending = undefined
    if (next) void this.start(next)
    else this.host.render()
  }
}
