import type { Music } from './effects.ts'
import type { Bytes } from './model.ts'
import { requestPCM, type PCM } from './pcm.ts'

export async function requestVorbis(song: Music): Promise<Bytes> {
  return compressPCM(await requestPCM(song))
}
export async function compressPCM(pcm: PCM): Promise<Bytes> {
  // Node builds and backup tests run outside Vite. Keep the codec out of the editor thread.
  if (import.meta.env?.SSR !== false) {
    const { encodeVorbis } = await import('./ogg-encoder.ts')
    return encodeVorbis(pcm)
  }
  const worker = new Worker(new URL('./ogg.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<Bytes>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<Bytes | string>) => {
        if (typeof event.data === 'string') reject(Error(event.data))
        else resolve(event.data)
      }
      worker.onerror = (e) => reject(Error(e.message || 'OGG 인코더를 시작할 수 없습니다.'))
      worker.onmessageerror = () => reject(Error('OGG 출력 결과를 읽을 수 없습니다.'))
      worker.postMessage(pcm, [pcm.samples.buffer])
    })
  } finally {
    worker.terminate()
  }
}
