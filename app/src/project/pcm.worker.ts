import type { AudioEffect } from './effects.ts'
import { renderPCM } from './pcm-core.ts'

const worker = self as DedicatedWorkerGlobalScope
worker.onmessage = (event: MessageEvent<AudioEffect>) => {
  try {
    const pcm = renderPCM(event.data)
    worker.postMessage({ pcm }, [pcm.samples.buffer])
  } catch (error) {
    worker.postMessage({ error: String(error) })
  }
}
