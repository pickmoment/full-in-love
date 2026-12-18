import type { Command, Run, Signal } from '../src/runtime/protocol.ts'
const editor = new URL(import.meta.env.VITE_EDITOR_URL || 'http://localhost:4174/').origin
let worker: Worker | undefined
let run: Run | undefined
function bind(event: MessageEvent) {
  if (event.origin !== editor || event.source !== parent || event.data !== 'bind' || event.ports.length !== 1)
    return
  window.removeEventListener('message', bind)
  const port = event.ports[0]
  function fail(raw: string) {
    if (run) port.postMessage({ ...run, type: 'Error', raw })
  }
  function finish(forced: boolean, id: Run) {
    worker?.terminate()
    worker = undefined
    port.postMessage({ ...id, type: 'Stopped', released: true, forced })
    port.close()
  }
  port.onmessage = ({ data }: MessageEvent<Command>) => {
    const { projectId, revision, runId } = data
    const id = { projectId, revision, runId }
    if (run && (projectId !== run.projectId || revision !== run.revision || runId !== run.runId)) return
    try {
      if (data.type === 'Start') {
        if (run) return
        run = id
        worker = new Worker(new URL('../src/runtime/runner.worker.ts', import.meta.url))
        worker.onerror = (e) => {
          e.preventDefault()
          fail(e.message || 'Worker 시작 실패')
        }
        worker.onmessageerror = () => fail('Worker 메시지 오류')
        worker.onmessage = ({ data: s }: MessageEvent<Signal>) => {
          if (s.projectId !== projectId || s.revision !== revision || s.runId !== runId) return
          if (s.type === 'Stopped') finish(!s.released, id)
          else port.postMessage(s)
        }
        data.runtimeURL = new URL('./runtime/', location.href).href
        worker.postMessage(data, [data.canvas])
      } else if (data.type === 'Terminate' || (!worker && data.type === 'Stop')) finish(true, id)
      else worker?.postMessage(data)
    } catch (error) {
      fail(String(error))
    }
  }
}
if (parent !== window && location.origin !== editor) {
  window.addEventListener('message', bind)
  window.addEventListener('pagehide', () => worker?.terminate())
  parent.postMessage('relay-ready', editor)
}
