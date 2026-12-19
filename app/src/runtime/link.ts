import type { Command, RuntimeFiles, Signal, Start } from './protocol.ts'
import { runtimeHashes, sha } from '../project/model.ts'

// Fetch from the editor's own origin. The sandbox never needs network access.
let cached: Promise<RuntimeFiles> | undefined
function loadRuntime() {
  if (cached) return cached
  const signal = AbortSignal.timeout(30000)
  async function read(name: keyof typeof runtimeHashes) {
    const hash = runtimeHashes[name]
    const response = await fetch('./runner/runtime/' + name + '?v=' + hash, { mode: 'same-origin', signal })
    if (!response.ok) throw Error(name + ' · HTTP ' + response.status)
    const bytes = await response.arrayBuffer()
    if ((await sha(new Uint8Array(bytes))) !== hash) throw Error(name + ' · 파일 해시 불일치')
    return bytes
  }
  cached = Promise.all([read('love.js'), read('love.wasm')])
    .then(([js, wasm]) => ({ loader: new Blob([js], { type: 'text/javascript' }), wasm }))
    .catch((error) => {
      cached = undefined
      throw error
    })
  return cached
}

export interface Link {
  postMessage(command: Command): void
  onmessage: ((event: MessageEvent<Signal>) => void) | null
  onerror: ((message: string) => void) | null
  terminate(): void
}
export function connect({ headless = false } = {}): Link {
  const url = new URL('./runner/', document.baseURI)
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.className = 'relay'
  frame.sandbox.add('allow-scripts')
  const { port1, port2 } = new MessageChannel()
  let display: MessagePort | undefined
  const timeout = setTimeout(() => link.onerror?.('실행기 연결 시간 초과'), 5000)
  function ready(event: MessageEvent) {
    if (
      event.source !== frame.contentWindow ||
      event.origin !== 'null' ||
      event.data !== 'relay-ready' ||
      event.ports.length !== 1
    )
      return
    window.removeEventListener('message', ready)
    clearTimeout(timeout)
    // Reply only over the port created by this sandbox. Never broadcast game files.
    event.ports[0].postMessage('bind', [port2])
    event.ports[0].close()
  }
  let cancelled = false
  async function start(command: Start) {
    const runtime = await loadRuntime()
    if (cancelled) return
    // Keep the cached WASM here. Each relay transfers its own copy to the Worker.
    if (headless) return port1.postMessage({ ...command, runtime }, [command.canvas])
    // A DOM-backed OffscreenCanvas cannot safely cross the sandbox's process
    // boundary. Keep the display here and transfer completed frames instead.
    const view = command.canvas
    const renderer = view.getContext('bitmaprenderer')
    if (!renderer) throw Error('게임 화면을 준비하지 못했습니다.')
    const frames = new MessageChannel()
    display = frames.port1
    display.onmessage = ({ data }: MessageEvent<ImageBitmap>) => {
      try {
        if (view.width !== data.width) view.width = data.width
        if (view.height !== data.height) view.height = data.height
        renderer.transferFromImageBitmap(data)
        frames.port1.postMessage('presented')
      } catch (error) {
        data.close()
        link.onerror?.('게임 화면 표시 실패 · ' + error)
      }
    }
    const canvas = new OffscreenCanvas(command.width, command.height)
    port1.postMessage({ ...command, runtime, canvas, frames: frames.port2 }, [canvas, frames.port2])
  }
  const link: Link = {
    onmessage: null,
    onerror: null,
    postMessage(command) {
      if (command.type === 'Stop' || command.type === 'Terminate') cancelled = true
      if (command.type !== 'Start') return port1.postMessage(command)
      void start(command).catch((error) => {
        if (!cancelled) link.onerror?.('실행기 준비 실패 · ' + error)
      })
    },
    terminate() {
      cancelled = true
      clearTimeout(timeout)
      window.removeEventListener('message', ready)
      display?.close()
      port1.close()
      frame.remove()
    },
  }
  port1.onmessage = (e) => link.onmessage?.(e)
  port1.onmessageerror = () => link.onerror?.('실행기 메시지 오류')
  window.addEventListener('message', ready)
  frame.src = url.href
  document.body.append(frame)
  return link
}
