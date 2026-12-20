import type { Bank } from './instrument-samples.ts'
import type { AudioEffect } from './effects.ts'
import { renderPCM } from './pcm-core.ts'

const worker = self as DedicatedWorkerGlobalScope
worker.onmessage = (event: MessageEvent<AudioEffect & { includeVoices?: boolean; bank?: Bank }>) => {
  try {
    const { includeVoices, bank, ...audio } = event.data
    const pcm = renderPCM(audio, includeVoices, bank)
    worker.postMessage({ pcm }, [pcm.samples.buffer, ...(pcm.voiceSamples ?? []).map((s) => s.buffer)])
  } catch (error) {
    worker.postMessage({ error: String(error) })
  }
}
