import type { PCM } from '../project/pcm.ts'

export type PreviewStatus = { phase: 'idle' | 'pending' | 'playing'; error?: string }

const activationError = '오디오 재생을 시작할 수 없습니다. 브라우저의 소리 재생 권한을 확인하세요.'

function activationFailure(cause?: unknown) {
  return Error(cause instanceof Error ? `${activationError} ${cause.message}` : activationError)
}

function activate(context: AudioContext, signal: AbortSignal) {
  const resume = context.resume()
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(limit)
      signal.removeEventListener('abort', abort)
    }
    const fail = (cause?: unknown) => {
      cleanup()
      reject(activationFailure(cause))
    }
    const abort = () => {
      cleanup()
      reject(signal.reason)
    }
    const limit = setTimeout(fail, 3000)
    signal.addEventListener('abort', abort, { once: true })
    void resume.then(() => {
      if (context.state !== 'running') {
        fail()
        return
      }
      cleanup()
      resolve()
    }, fail)
  })
}

export class EffectAudio {
  private context?: AudioContext
  private request?: AbortController
  private source?: AudioBufferSourceNode
  private startedAt = 0

  progress() {
    const duration = this.source?.buffer?.duration
    if (!this.context || !duration) return 0
    const elapsed = Math.max(0, this.context.currentTime - this.startedAt)
    const start = this.source?.loopStart ?? 0
    return (elapsed < duration ? elapsed : start + ((elapsed - duration) % (duration - start))) / duration
  }

  private status: (status: PreviewStatus) => void
  private createContext: () => AudioContext

  constructor(status: (status: PreviewStatus) => void, createContext = () => new AudioContext()) {
    this.status = status
    this.createContext = createContext
  }

  async play(load: (signal: AbortSignal) => Promise<PCM>, loop: boolean) {
    this.cancel()
    const request = new AbortController()
    this.request = request
    this.status({ phase: 'pending' })
    try {
      let context: AudioContext
      let resume: Promise<void>
      try {
        context = this.context ??= this.createContext()
        resume = activate(context, request.signal)
      } catch (e) {
        throw activationFailure(e)
      }
      const [, pcm] = await Promise.all([
        resume,
        Promise.resolve().then(() => {
          request.signal.throwIfAborted()
          return load(request.signal)
        }),
      ])
      if (this.request !== request) return
      if (context.state !== 'running') throw activationFailure()
      const buffer = context.createBuffer(1, pcm.samples.length, pcm.sampleRateHz)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = pcm.samples[i] / 32768
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = loop
      if (loop && pcm.introFrames) source.loopStart = pcm.introFrames / pcm.sampleRateHz
      source.connect(context.destination)
      source.onended = () => {
        source.disconnect()
        if (this.source !== source) return
        this.source = undefined
        this.status({ phase: 'idle' })
      }
      try {
        this.startedAt = context.currentTime
        source.start()
      } catch (e) {
        source.disconnect()
        throw e
      }
      this.source = source
      this.request = undefined
      this.status({ phase: 'playing' })
    } catch (e) {
      if (this.request !== request) return
      this.cancel()
      this.status({ phase: 'idle', error: e instanceof Error ? e.message : String(e) })
    }
  }

  private cancel() {
    this.request?.abort()
    this.request = undefined
    const source = this.source
    this.source = undefined
    if (source) {
      source.onended = null
      source.disconnect()
      source.stop()
    }
  }

  stop() {
    this.cancel()
    this.status({ phase: 'idle' })
  }

  close() {
    this.cancel()
    const context = this.context
    this.context = undefined
    if (context && context.state !== 'closed') void context.close().catch(() => {})
  }
}
