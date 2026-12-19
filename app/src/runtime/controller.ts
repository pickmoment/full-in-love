import type { GameSaves, SaveChanges } from './saves.ts'
import { game } from '../build/game.ts'
import type { Project } from '../project/model.ts'
import type { Link } from './link.ts'
import {
  metricsCapability,
  type Control,
  type Key,
  type PerformanceReport,
  type Run,
  type Signal,
  type Sound,
  type Start,
} from './protocol.ts'
import { validatePerformance } from './performance.ts'

import { initialDisplay, type Display } from './viewport.ts'
export type Request = Run & { display: Display; snapshot: Project; started: number }
export type State = 'Idle' | 'Building' | 'Starting' | 'Running' | 'Failed' | 'Stopping'
export interface Host {
  loadSaves?(projectId: string): Promise<GameSaves | undefined>
  connect(): Link
  mount(display: Display): OffscreenCanvas
  release(): void
  audio(message: Sound): void
  log(run: Request, text: string, kind?: 'error' | 'ready' | 'stop', ms?: number): void
  render(): void
}

export class Controller {
  state: State = 'Idle'
  last?: Request
  current?: Request
  pending?: Request
  display = initialDisplay
  actual?: Display
  private pointerId?: number
  private touch = false
  frame = 0
  phase = ''
  metricsEnabled = true
  metrics?: PerformanceReport
  private metricsEpoch = 0
  private metricsSupport?: 'supported' | 'unsupported' | 'probe-error'
  private hidden = false
  private host: Host
  private serial = 0
  private worker?: Link
  private saves?: GameSaves['commit']
  private stopped?: () => void
  private writing?: Promise<void>
  saveError?: string
  get saving() {
    return !!this.writing
  }
  private seq = 0
  private held = new Set<Key>()
  progress = 0
  private stopTime = 0
  private timer?: ReturnType<typeof setTimeout>

  constructor(host: Host) {
    this.host = host
  }

  get metricsStatus() {
    if (!this.metricsEnabled) return 'disabled'
    if (this.state === 'Building' || this.state === 'Starting') return 'pending'
    if (this.state !== 'Running') return 'idle'
    if (this.metricsSupport === 'unsupported' || this.metricsSupport === 'probe-error')
      return this.metricsSupport
    return this.hidden ? 'hidden' : this.metrics ? 'reported' : 'pending'
  }

  setMetricsEnabled(enabled: boolean) {
    if (enabled === this.metricsEnabled) return
    this.metricsEnabled = enabled
    this.resetMetrics()
    this.host.render()
  }

  setVisibility(hidden: boolean) {
    this.observe()
    if (hidden === this.hidden) return
    this.hidden = hidden
    this.resetMetrics()
    this.host.render()
  }

  private resetMetrics() {
    this.metrics = undefined
    const epoch = ++this.metricsEpoch
    if (this.state !== 'Running' || this.metricsSupport !== 'supported') return
    try {
      this.post({ type: 'SetMetrics', enabled: this.metricsEnabled && !this.hidden, epoch })
    } catch {
      this.metricsSupport = 'probe-error'
    }
  }

  request(snapshot: Project, started = performance.now()) {
    const request = {
      runId: ++this.serial,
      snapshot,
      display: { ...this.display },
      revision: snapshot.revision,
      started,
      projectId: snapshot.projectId,
    }
    if (this.state === 'Idle' || this.state === 'Building') {
      void this.start(request)
    } else {
      this.pending = request
      this.cleanup()
    }
    return request
  }

  private async start(request: Request) {
    this.saveError = undefined
    this.saves = undefined
    this.current = request
    this.actual = undefined
    this.frame = this.seq = 0
    this.state = 'Building'
    this.metricsSupport = undefined
    this.resetMetrics()
    this.host.log(request, '실행본 준비 중')
    this.host.render()
    try {
      const [files, saves] = await Promise.all([
        game(request.snapshot),
        this.host.loadSaves?.(request.projectId).catch((e) => {
          if (this.current === request) this.saveFailed(request, String(e))
          return undefined
        }),
      ])
      if (this.current !== request) return
      this.saves = saves?.commit
      this.state = 'Starting'
      this.phase = 'Worker 시작'
      this.observe()
      const worker = this.host.connect()
      this.worker = worker
      worker.onmessage = (e: MessageEvent<Signal>) => this.receive(e.data)
      worker.onerror = (message) => {
        if (this.worker === worker) this.fail(message)
      }
      const canvas = this.host.mount(request.display)
      const { projectId, runId, revision } = request
      const command: Start = {
        type: 'Start',
        files,
        runId,
        revision,
        canvas,
        ...request.display,
        projectId,
        runtimeURL: '',
        saves: saves?.entries,
      }
      // Structured clone the files. Only transfer ownership of this run's canvas.
      worker.postMessage(command, [canvas])
      this.last = request
      this.host.render()
    } catch (error) {
      if (this.current === request) this.fail(String(error))
    }
  }

  private receive(signal: Signal) {
    const run = this.current
    if (
      !run ||
      signal.projectId !== run.projectId ||
      signal.runId !== run.runId ||
      signal.revision !== run.revision
    )
      return
    // A final delta may arrive between Stop and Stopped.
    if (signal.type === 'Save' || signal.type === 'SaveError') {
      if (this.saves && !this.saveError) {
        if (signal.type === 'SaveError') this.saveFailed(run, signal.message)
        else this.save(run, this.saves, signal.changes)
      }
      return
    }
    if (this.state === 'Stopping') {
      if (signal.type === 'Stopped') this.finish(!!signal.forced, signal.released)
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
      case 'Size':
        if (this.actual?.width === signal.width && this.actual.height === signal.height) return
        this.actual = { width: signal.width, height: signal.height, integer: run.display.integer }
        if (this.state === 'Running') this.resetMetrics()
        break
      case 'Ready': {
        if (this.state !== 'Starting' || signal.frame < 1) return
        this.state = 'Running'
        this.frame = signal.frame
        this.observe()
        this.metricsSupport = signal.capabilities?.includes(metricsCapability) ? 'supported' : 'unsupported'
        this.resetMetrics()
        const ms = performance.now() - run.started
        this.host.log(run, `실행 중 · 첫 화면 ${ms.toFixed(1)} ms`, 'ready', ms)
        break
      }
      case 'Heartbeat':
        if (this.state !== 'Running' || signal.frame <= this.frame) return
        this.frame = signal.frame
        this.observe()
        break
      case 'Performance': {
        if (
          this.state !== 'Running' ||
          this.metricsSupport !== 'supported' ||
          !this.metricsEnabled ||
          this.hidden ||
          signal.epoch !== this.metricsEpoch ||
          signal.lastFrame <= (this.metrics?.lastFrame ?? 0)
        )
          return
        const report = validatePerformance(signal)
        if (!report) return
        this.metrics = report
        break
      }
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

  private saveFailed(run: Request, message: string) {
    this.saveError = '게임 기록을 저장할 수 없어요. 이번 실행의 변경은 임시로만 유지돼요. ' + message
    this.host.log(run, this.saveError)
    this.host.render()
  }

  private save(run: Request, commit: GameSaves['commit'], changes: SaveChanges) {
    const write = (this.writing ?? Promise.resolve()).then(async () => {
      if (this.saveError) return
      try {
        await commit(changes)
        if (this.current === run && this.state !== 'Stopping') this.post({ type: 'Saved' })
      } catch (e) {
        this.saveFailed(run, String(e))
      }
    })
    this.writing = write
    this.host.render()
    void write.then(() => {
      if (this.writing === write) {
        this.writing = undefined
        this.host.render()
      }
    })
  }

  observe() {
    this.progress = performance.now()
  }
  stalled(hidden: boolean, now = performance.now()) {
    return !hidden && (this.state === 'Running' || this.state === 'Starting') && now - this.progress >= 2000
  }

  private post(control: Control) {
    if (!this.worker || !this.current) return
    const { projectId, runId, revision } = this.current
    this.worker.postMessage({ projectId, runId, revision, seq: ++this.seq, ...control })
  }
  input(key: Key, down: boolean) {
    if (this.state !== 'Running' || down === this.held.has(key)) return
    if (down) this.held.add(key)
    else this.held.delete(key)
    this.post({ type: 'Input', key, down })
  }
  pointer(id: number, phase: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, touch = false) {
    if (this.state !== 'Running' || !this.actual) return
    if (phase === 'down') {
      if (this.pointerId !== undefined || x < 0 || y < 0 || x >= this.actual.width || y >= this.actual.height)
        return
      this.pointerId = id
      this.touch = touch
    }
    if (this.pointerId !== id) return
    if (phase === 'up' || phase === 'cancel') this.pointerId = undefined
    this.post({ type: 'Pointer', phase, x, y, touch: this.touch })
    return true
  }
  blur() {
    if (this.pointerId !== undefined) this.pointer(this.pointerId, 'cancel', -1, -1)
    for (const key of this.held) this.input(key, false)
  }
  private fail(raw: string) {
    if (!this.current || this.state === 'Stopping') return
    this.state = 'Failed'
    this.resetMetrics()
    this.host.log(this.current, raw, 'error')
    this.host.render()
    this.cleanup()
  }
  stop() {
    this.pending = undefined
    this.cleanup()
  }
  async stopAndWait() {
    this.stop()
    if (!this.current) return
    await new Promise<void>((resolve) => {
      const previous = this.stopped
      this.stopped = () => {
        previous?.()
        resolve()
      }
    })
  }
  private cleanup() {
    if (!this.current || this.state === 'Stopping') return
    this.blur()
    this.stopTime = performance.now()
    this.state = 'Stopping'
    this.resetMetrics()
    this.held.clear()
    this.pointerId = undefined
    this.host.release()
    this.host.render()
    if (!this.worker) return this.finish(false)
    this.timer = setTimeout(() => this.force(), Math.max(0, 500 - (performance.now() - this.stopTime)))
    try {
      this.post({ type: 'Stop' })
    } catch {
      this.force()
    }
  }
  private force() {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.finish(true, false), 500)
    try {
      this.post({ type: 'Terminate' })
    } catch {
      this.finish(true, false)
    }
  }
  private finish(forced: boolean, confirmed = true) {
    clearTimeout(this.timer)
    if (this.worker) {
      this.worker.onmessage = this.worker.onerror = null
      this.worker.terminate()
      this.worker = undefined
    }
    if (this.writing) {
      // Release the worker immediately, but a restart must read the committed generation.
      void this.writing.then(() => this.finish(forced, confirmed))
      return
    }
    this.saves = undefined
    const run = this.current!
    this.current = undefined
    this.state = 'Idle'
    const ms = performance.now() - this.stopTime
    this.host.log(
      run,
      `${!confirmed ? '종료 미확인' : forced ? '강제 종료' : '정지 완료'} · ${ms.toFixed(1)} ms`,
      'stop',
      ms,
    )
    this.stopped?.()
    this.stopped = undefined
    const next = this.pending
    this.pending = undefined
    if (next && confirmed) void this.start(next)
    else this.host.render()
  }
}
