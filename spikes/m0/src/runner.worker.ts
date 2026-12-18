import { loadLove } from './adapters/love.ts'
import { failure, type Command, type Report, type Run } from './protocol.ts'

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
worker.onunhandledrejection = (event) => fail(event.reason)
worker.addEventListener('error', (event) => fail(event.error ?? event.message))
worker.onmessage = ({ data }: MessageEvent<Command>) => {
  try {
    if (data.type === 'Start') {
      if (run) return
      run = { runId: data.runId, revision: data.revision }
      adapter = loadLove(data, send, fail)
      return
    }
    if (data.runId !== run?.runId || data.revision !== run.revision || data.seq <= seq) return
    seq = data.seq
    switch (data.type) {
      case 'Input':
        adapter?.input(data.key, data.down)
        break
      case 'Resize':
        adapter?.resize(data.width, data.height)
        break
      case 'Stop':
        send({ type: 'Stopped', released: true })
        worker.close()
    }
  } catch (error) {
    fail(error)
  }
}
