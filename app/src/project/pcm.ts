import { loadBank } from './instrument-samples.ts'
import type { AudioEffect } from './effects.ts'
import { renderPCM, type PCM } from './pcm-core.ts'

export { encodeWav, renderPCM, type PCM } from './pcm-core.ts'

export type PCMResponse = { pcm: PCM } | { error: string }

export async function requestPCM(
  audio: AudioEffect,
  signal?: AbortSignal,
  includeVoices = false,
): Promise<PCM> {
  signal?.throwIfAborted()
  const bank = audio.kind === 'music' && import.meta.env?.SSR === false ? await loadBank(audio) : undefined
  signal?.throwIfAborted()
  if (typeof Worker === 'undefined') return renderPCM(audio, includeVoices, bank)
  return new Promise<PCM>((resolve, reject) => {
    const worker = new Worker(new URL('./pcm.worker.ts', import.meta.url), { type: 'module' })
    function finish() {
      worker.terminate()
      signal?.removeEventListener('abort', abort)
    }
    function abort() {
      finish()
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', abort, { once: true })
    worker.onmessage = (event: MessageEvent<PCMResponse>) => {
      finish()
      if ('pcm' in event.data) resolve(event.data.pcm)
      else reject(Error(event.data.error))
    }
    worker.onerror = (event) => {
      finish()
      reject(Error(event.message || 'PCM 합성 작업을 시작할 수 없습니다.'))
    }
    worker.onmessageerror = () => {
      finish()
      reject(Error('PCM 합성 결과를 읽을 수 없습니다.'))
    }
    try {
      worker.postMessage({ ...audio, includeVoices, bank })
    } catch (error) {
      finish()
      reject(error)
    }
  })
}
