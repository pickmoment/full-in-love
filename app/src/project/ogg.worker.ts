import type { PCM } from './pcm-core.ts'
import { encodeVorbis } from './ogg-encoder.ts'

const worker = self as DedicatedWorkerGlobalScope
worker.onmessage = async (event: MessageEvent<PCM>) => {
  try {
    const bytes = await encodeVorbis(event.data)
    worker.postMessage(bytes, [bytes.buffer])
  } catch (e) {
    worker.postMessage(String(e))
  }
}
