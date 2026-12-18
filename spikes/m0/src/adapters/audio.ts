import type { Sound } from '../protocol.ts'

// The compat port decodes WAV samples into Web Audio buffers in OpenAL.
// Proxy only static mono/stereo sources used by M0. No spatial processing.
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
    start(_when: number, offset: number) {
      send({
        type: 'Play',
        id: this.id,
        channels: this.buffer.data,
        rate: this.buffer.sampleRate,
        loop: this.loop,
        offset,
        gain: this.volume(),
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
  private sources = new Map<number, AudioBufferSourceNode>()

  unlock() {
    this.context ??= new AudioContext()
    return this.context.resume()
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
    const { channels, rate, id } = message
    const buffer = ctx.createBuffer(channels.length, channels[0].length, rate)
    channels.forEach((data, i) => buffer.getChannelData(i).set(data))
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = message.loop
    const gain = ctx.createGain()
    gain.gain.value = message.gain
    source.connect(gain).connect(this.bus)
    source.onended = () => {
      gain.disconnect()
      if (this.sources.get(id) === source) this.sources.delete(id)
    }
    this.sources.set(id, source)
    source.start(0, message.offset)
  }

  release() {
    this.bus?.disconnect()
    this.bus = undefined
    for (const source of this.sources.values()) source.stop()
    this.sources.clear()
  }
}
