import {
  keys,
  metricsCapability,
  type Start,
  type RuntimeFiles,
  type Report,
  type Key,
  type Pointer,
  type SetMetrics,
} from '../protocol.ts'
import { PerformanceWindow } from '../performance.ts'
import compat from './filesystem-compat.lua?raw'
import { watchSaves, type MemFS } from './filesystem.ts'
import { workerAudio } from './audio.ts'

interface Module {
  FS: MemFS & {
    close(stream: { path: string }): void
    unlink(path: string): void
  }
  FS_createPath(parent: string, path: string, read: boolean, write: boolean): void
  FS_createDataFile(parent: string, path: string, bytes: Uint8Array, read: boolean, write: boolean): void
}
// LÖVE reads conf.lua before main.lua. Supply the browser guards during this one
// read, then put the original back before any user code inspects the game files.
function installCompat(mod: Module, original?: Uint8Array) {
  const fs = mod.FS
  const path = '/game/conf.lua'
  // Keep the user's original line numbers in stack traces.
  const prefix = compat.replace(/^--.*$/gm, '').replaceAll('\n', ' ') + ' '
  const bytes = new TextEncoder().encode(prefix + (original ? new TextDecoder().decode(original) : ''))
  mod.FS_createDataFile('/game', 'conf.lua', bytes, true, false)
  const close = fs.close
  fs.close = (stream) => {
    const restore = stream.path === path
    close(stream)
    if (!restore) return
    fs.close = close
    fs.unlink(path)
    if (original) mod.FS_createDataFile('/game', 'conf.lua', original, true, false)
  }
}

declare function Love(options: object): Promise<Module>

export function loadLove(
  start: Start & { runtime: RuntimeFiles },
  send: (signal: Report) => void,
  fail: (error: unknown) => void,
) {
  const { canvas, files, runtime, frames } = start
  let presenting = false
  if (frames)
    frames.onmessage = () => {
      presenting = false
    }
  // SDL checks for a gamepad API even in keyboard-only projects without conf.lua.
  Object.defineProperty(navigator, 'getGamepads', { value: () => [] })
  // SDL2 registers Emscripten DOM callbacks even for offscreen rendering.
  const audio = workerAudio(send)
  const screen = { width: start.width, height: start.height }
  const win = Object.assign(new EventTarget(), {
    innerWidth: screen.width,
    innerHeight: screen.height,
    devicePixelRatio: 1,
    AudioContext: audio,
    screen,
    URL,
    location: self.location,
    requestAnimationFrame: self.requestAnimationFrame.bind(self),
  })
  const doc = Object.assign(new EventTarget(), {
    querySelector: () => canvas,
    getElementById: () => canvas,
    createElement: () => new OffscreenCanvas(1, 1),
    body: { style: {} },
    documentElement: screen,
    hidden: false,
    visibilityState: 'visible',
    activeElement: canvas,
  })
  Object.assign(canvas, {
    id: 'canvas',
    nodeName: 'CANVAS',
    style: { setProperty() {}, removeProperty() {} },
    getBoundingClientRect: () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      width: canvas.width,
      height: canvas.height,
    }),
  })
  Object.assign(self, { document: doc, window: win, screen, AudioContext: audio, alert: fail })
  send({ type: 'Log', text: 'love.js 로드' })
  const loader = URL.createObjectURL(runtime.loader)
  try {
    importScripts(loader)
  } finally {
    URL.revokeObjectURL(loader)
  }
  let frame = 0,
    width = 0,
    height = 0
  let last = 0
  const metrics = new PerformanceWindow()
  // LÖVE prints a multi-line traceback before entering its own error screen.
  // Deliver the whole synchronous burst before the first subsequent frame.
  const trace: string[] = []
  let failed = false
  let logged = 0
  function log(text: string) {
    // An unbounded print loop must not flood the editor's event queue.
    if (logged++ < 1000) send({ type: 'Log', text })
    else if (logged === 1001) send({ type: 'Log', text: '이 실행의 일반 로그를 1,000줄까지 표시합니다.' })
  }
  function flushTrace() {
    if (!trace.length) return false
    const lines = trace.splice(0)
    if (lines.includes('stack traceback:')) {
      failed = true
      fail(lines.join('\n'))
      return true
    }
    lines.forEach(log)
    return false
  }
  function print(value: unknown) {
    const text = String(value)
    if (!trace.length && !/^Error:/.test(text)) return log(text)
    if (!trace.length) queueMicrotask(flushTrace)
    trace.push(text)
    if (trace.length >= 512) flushTrace()
  }
  const saveHome = '/home/web_user'
  let saves: ReturnType<typeof watchSaves> | undefined
  print('WASM 초기화')
  Love({
    canvas,
    arguments: ['./game', String(start.width), String(start.height), start.integer ? 'integer' : 'fit'],
    saveHome,
    INITIAL_MEMORY: 64 * 1024 * 1024,
    print,
    printErr: print,
    onAbort: fail,
    wasmBinary: runtime.wasm,
    preRun: [
      (mod: Module) => {
        mod.FS_createPath('/', saveHome + '/love', true, true)
        for (const [path, data] of Object.entries(files)) {
          if (path === 'conf.lua') continue
          const index = path.lastIndexOf('/') + 1
          const dir = 'game/' + path.slice(0, index)
          mod.FS_createPath('/', dir, true, true)
          mod.FS_createDataFile('/' + dir, path.slice(index), data, true, false)
        }
        installCompat(mod, files['conf.lua'])
        if (start.saves) saves = watchSaves(mod.FS, saveHome, start.saves, send)
        print('게임 초기화')
      },
    ],
    postMainLoop() {
      saves?.flush()
      flushTrace()
      if (failed) return
      if (width !== canvas.width || height !== canvas.height) {
        width = canvas.width
        height = canvas.height
        send({ type: 'Size', width, height })
      }
      // At most one bitmap in flight, even while the editor is busy.
      if (frames && !presenting && canvas.width && canvas.height) {
        const bitmap = canvas.transferToImageBitmap()
        presenting = true
        frames.postMessage(bitmap, [bitmap])
      }
      frame++
      const now = performance.now()
      if (frame === 1) {
        send({ type: 'Ready', frame, capabilities: ['WebGL', 'OpenAL PCM', 'MEMFS', metricsCapability] })
        last = now
      } else if (now - last >= 250) {
        send({ type: 'Heartbeat', frame, phase: 'draw' })
        last = now
      }
      try {
        const report = metrics.complete(frame, now)
        if (report) send(report)
      } catch {
        // Optional diagnostics must leave the game's loop and watchdog running.
      }
    },
  }).catch(fail)
  return {
    flushTrace,
    saved() {
      saves?.saved()
    },
    flushSaves() {
      saves?.flush(true)
    },
    setMetrics(command: SetMetrics) {
      metrics.setMetrics(command)
    },
    input(key: Key, down: boolean) {
      const [code, keyCode] = keys[key]
      const event = Object.assign(new Event(down ? 'keydown' : 'keyup', { cancelable: true }), {
        code,
        key: key === 'space' ? ' ' : key.length === 1 ? key : code,
        keyCode,
        which: keyCode,
      })
      win.dispatchEvent(event)
      doc.dispatchEvent(event)
      canvas.dispatchEvent(event)
    },
    pointer({ phase, x, y, touch }: Pointer) {
      const end = phase === 'cancel' || phase === 'up'
      const point = { clientX: x, clientY: y, screenX: x, screenY: y, pageX: x, pageY: y, identifier: 1 }
      function dispatch(name: string, fields: object) {
        const event = Object.assign(new Event(name, { cancelable: true }), fields)
        canvas.dispatchEvent(event)
        doc.dispatchEvent(event)
        win.dispatchEvent(event)
      }
      // SDL clamps a mouse release outside the window to its edge. Clear
      // any armed controls via focus loss before sending that release.
      if (phase === 'cancel') win.dispatchEvent(new Event('blur'))
      if (touch) {
        const touches = end ? [] : [point]
        dispatch(end ? 'touchend' : phase === 'down' ? 'touchstart' : 'touchmove', {
          touches,
          targetTouches: touches,
          changedTouches: [point],
        })
      } else {
        // SDL button events use the last motion coordinates.
        dispatch('mousemove', { ...point, button: 0, buttons: phase === 'down' ? 0 : 1 })
        if (phase !== 'move')
          dispatch(end ? 'mouseup' : 'mousedown', { ...point, button: 0, buttons: end ? 0 : 1 })
      }
      if (phase === 'cancel') win.dispatchEvent(new Event('focus'))
    },
    resize(width: number, height: number) {
      win.innerWidth = width
      win.innerHeight = height
      win.dispatchEvent(new Event('resize'))
    },
  }
}
