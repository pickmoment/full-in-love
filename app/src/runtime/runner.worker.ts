import { loadLove } from './adapters/love.ts'
import { failure, type RunnerCommand, type Report, type Run } from './protocol.ts'

const worker = self as unknown as DedicatedWorkerGlobalScope
let run: Run | undefined
let adapter: ReturnType<typeof loadLove> | undefined
let seq = 0
function send(message: Report) {
  worker.postMessage({ ...run, ...message })
}
function fail(error: unknown) {
  send(failure(error instanceof Error ? (error.stack ?? error.message) : String(error)))
}
function runtimeFailure(event: Event, error: unknown) {
  if (run) event.preventDefault()
  // LÖVE prints the Lua traceback before its error screen can throw a port error.
  if (!adapter?.flushTrace()) fail(error)
}
worker.onunhandledrejection = (event) => runtimeFailure(event, event.reason)
worker.addEventListener('error', (event) => runtimeFailure(event, event.error ?? event.message))
worker.onmessage = ({ data }: MessageEvent<RunnerCommand>) => {
  try {
    if (data.type === 'Start') {
      if (run) return
      run = { projectId: data.projectId, runId: data.runId, revision: data.revision }
      adapter = loadLove(data, send, fail)
      return
    }
    if (
      data.projectId !== run?.projectId ||
      data.runId !== run.runId ||
      data.revision !== run.revision ||
      data.seq <= seq
    )
      return
    seq = data.seq
    switch (data.type) {
      case 'SetMetrics':
        adapter?.setMetrics(data)
        break
      case 'Input':
        adapter?.input(data.key, data.down)
        break
      case 'Pointer':
        adapter?.pointer(data)
        break
      case 'Resize':
        adapter?.resize(data.width, data.height)
        break
      case 'Saved':
        adapter?.saved()
        break
      case 'Stop':
        adapter?.flushSaves()
        send({ type: 'Stopped', released: true })
        worker.close()
    }
  } catch (error) {
    fail(error)
  }
}
