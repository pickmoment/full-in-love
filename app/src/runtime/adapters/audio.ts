import type { Sound } from '../protocol.ts'

// The compat port decodes WAV samples into Web Audio buffers in OpenAL.
// Preserve OpenAL scheduling for queued PCM buffers on the editor audio clock.
export function workerAudio(send: (message: Sound) => void) {
  let nextId = 0
  class Node {
    gain = { value: 1 }
    output?: Node
    connect(output: Node) {
      this.output = output
    }
    disconnect() {
      this.output = undefined
    }
    setPosition() {}
    setOrientation() {}
    volume(): number {
      return this.gain.value * (this.output?.volume() ?? 1)
    }
  }
  class Buffer {
    data: Float32Array[]
    duration: number
    sampleRate: number
    constructor(channels: number, length: number, rate: number) {
      this.data = Array.from({ length: channels }, () => new Float32Array(length))
      this.duration = length / rate
      this.sampleRate = rate
    }
    getChannelData(index: number) {
      return this.data[index]
    }
  }
  class Source extends Node {
    id = ++nextId
    buffer!: Buffer
    loop = false
    playbackRate = { value: 1 }
    loopStart?: number
    loopEnd?: number
    start(when: number, offset: number) {
      send({
        type: 'Play',
        id: this.id,
        channels: this.buffer.data,
        rate: this.buffer.sampleRate,
        loop: this.loop,
        offset,
        gain: this.volume(),
        startsAt: performance.timeOrigin + when * 1000,
        playbackRate: this.playbackRate.value,
        loopStart: this.loopStart,
        loopEnd: this.loopEnd,
      })
    }
    stop() {
      send({ type: 'Silence', id: this.id })
    }
  }
  return class {
    listener = new Node()
    destination = new Node()
    state = 'running'
    sampleRate = 44100
    get currentTime() {
      return performance.now() / 1000
    }
    createBuffer(channels: number, length: number, rate: number) {
      return new Buffer(channels, length, rate)
    }
    createGain() {
      return new Node()
    }
    createPanner() {
      return new Node()
    }
    createBufferSource() {
      return new Source()
    }
    close() {}
  }
}

// Keep the user-activated context. Each run has its own disconnectable output.
export class Output {
  private context?: AudioContext
  private bus?: GainNode
  private clock?: { wall: number; audio: number }
  private sources = new Map<number, AudioBufferSourceNode>()

  async unlock() {
    this.context ??= new AudioContext()
    await this.context.resume()
  }

  receive(message: Sound) {
    const ctx = this.context
    if (!ctx) return
    if (message.type === 'Silence') {
      this.sources.get(message.id)?.stop()
      return
    }
    if (!this.bus) {
      this.bus = ctx.createGain()
      this.bus.connect(ctx.destination)
    }
    const { channels, rate, id, playbackRate } = message
    this.clock ??= { wall: performance.timeOrigin + performance.now(), audio: ctx.currentTime + 0.06 }
    const scheduled = this.clock.audio + (message.startsAt - this.clock.wall) / 1000
    const lateBy = Math.max(0, ctx.currentTime - scheduled)
    const elapsed = message.offset + lateBy * playbackRate
    const duration = channels[0].length / rate
    if (!message.loop && elapsed >= duration) return
    const loopStart = message.loopStart ?? 0
    const loopEnd = message.loopEnd || duration
    const offset =
      message.loop && elapsed >= loopEnd
        ? loopStart + ((elapsed - loopStart) % (loopEnd - loopStart))
        : elapsed
    const buffer = ctx.createBuffer(channels.length, channels[0].length, rate)
    channels.forEach((data, i) => buffer.getChannelData(i).set(data))
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = message.loop
    source.loopStart = loopStart
    source.loopEnd = loopEnd
    source.playbackRate.value = playbackRate
    const gain = ctx.createGain()
    gain.gain.value = message.gain
    source.connect(gain).connect(this.bus)
    source.onended = () => {
      gain.disconnect()
      if (this.sources.get(id) === source) this.sources.delete(id)
    }
    source.start(Math.max(scheduled, ctx.currentTime), offset)
    this.sources.set(id, source)
  }

  close() {
    this.release()
    void this.context?.close()
    this.context = undefined
  }

  release() {
    this.bus?.disconnect()
    this.bus = undefined
    this.clock = undefined
    for (const source of this.sources.values()) source.stop()
    this.sources.clear()
  }
}
