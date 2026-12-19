import type { RunnerCommand, Run, Signal } from './protocol.ts'
import Runner from './runner.worker.ts?worker&inline'
let worker: Worker | undefined
let run: Run | undefined
function bind(event: MessageEvent) {
  if (event.data !== 'bind' || event.ports.length !== 1) return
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
  port.onmessage = ({ data }: MessageEvent<RunnerCommand>) => {
    const { projectId, revision, runId } = data
    const id = { projectId, revision, runId }
    if (run && (projectId !== run.projectId || revision !== run.revision || runId !== run.runId)) return
    try {
      if (data.type === 'Start') {
        if (run) return
        run = id
        worker = new Runner()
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
        const transfer: Transferable[] = [data.canvas, data.runtime.wasm]
        if (data.frames) transfer.push(data.frames)
        worker.postMessage(data, transfer)
      } else if (data.type === 'Terminate' || (!worker && data.type === 'Stop')) finish(true, id)
      else worker?.postMessage(data)
    } catch (error) {
      fail(String(error))
    }
  }
}
if (parent !== window && self.origin === 'null') {
  // Only the editor at the serving origin receives this one-use channel.
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = (event) => {
    port1.close()
    bind(event)
  }
  window.addEventListener('pagehide', () => worker?.terminate())
  parent.postMessage('relay-ready', new URL(location.href).origin, [port2])
}
