import { keys, type Start, type Report, type Key } from '../protocol.ts'
import { workerAudio } from './audio.ts'

interface Module {
  FS_createPath(parent: string, path: string, read: boolean, write: boolean): void
  FS_createDataFile(parent: string, path: string, bytes: Uint8Array, read: boolean, write: boolean): void
}
declare function Love(options: object): Promise<Module>

export function loadLove(start: Start, send: (signal: Report) => void, fail: (error: unknown) => void) {
  const { canvas, files, runtimeURL } = start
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
  importScripts(runtimeURL + 'love.js')
  let frame = 0
  let last = 0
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
    if (!trace.length) return
    const lines = trace.splice(0)
    if (lines.includes('stack traceback:')) {
      failed = true
      fail(lines.join('\n'))
    } else {
      lines.forEach(log)
    }
  }
  function print(value: unknown) {
    const text = String(value)
    if (!trace.length && !/^Error:/.test(text)) return log(text)
    if (!trace.length) queueMicrotask(flushTrace)
    trace.push(text)
    if (trace.length >= 512) flushTrace()
  }
  const saveHome = '/home/' + encodeURIComponent(start.saveScope).replaceAll('.', '%2E')
  print('WASM 초기화')
  Love({
    canvas,
    arguments: ['./game'],
    saveHome,
    INITIAL_MEMORY: 64 * 1024 * 1024,
    print,
    printErr: print,
    onAbort: fail,
    locateFile: (name: string) => runtimeURL + name,
    preRun: [
      (mod: Module) => {
        mod.FS_createPath('/', saveHome + '/love', true, true)
        for (const [path, data] of Object.entries(files)) {
          const index = path.lastIndexOf('/') + 1
          const dir = 'game/' + path.slice(0, index)
          mod.FS_createPath('/', dir, true, true)
          mod.FS_createDataFile('/' + dir, path.slice(index), data, true, false)
        }
        print('게임 초기화')
      },
    ],
    postMainLoop() {
      flushTrace()
      if (failed) return
      frame++
      const now = performance.now()
      if (frame === 1) send({ type: 'Ready', frame, capabilities: ['WebGL', 'OpenAL PCM', 'MEMFS'] })
      else if (now - last >= 250) send({ type: 'Heartbeat', frame, phase: 'draw' })
      else return
      last = now
    },
  }).catch(fail)
  return {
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
    resize(width: number, height: number) {
      win.innerWidth = width
      win.innerHeight = height
      win.dispatchEvent(new Event('resize'))
    },
  }
}
