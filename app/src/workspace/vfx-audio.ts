import { tones, type Layer } from '../project/vfx.ts'
import type { Project } from '../project/model.ts'
function tone(ctx: AudioContext, l: Layer) {
  const n = Math.floor(22050 * l.life),
    buffer = ctx.createBuffer(1, n, 22050),
    samples = buffer.getChannelData(0)
  const sine = (hz: number, t: number) => Math.sin(2 * Math.PI * hz * t)
  for (let i = 0; i < n; i++) {
    const t = i / 22050,
      u = i / n,
      noise = (2 * ((i * 7919 + i * i * 17) % 65521)) / 65521 - 1
    const v =
      l.sound === 'ping'
        ? 0.64 * sine(880, t) + 0.26 * sine(1320, t)
        : l.sound === 'slash'
          ? noise * Math.sin(Math.PI * u)
          : l.sound === 'hit'
            ? 0.5 * noise + 0.48 * sine(240 - 110 * u, t)
            : 0.42 * noise + 0.56 * sine(103 - 47 * u, t)
    samples[i] = v * (1 - u) ** 2 * Math.min(1, t * 400)
  }
  return buffer
}
export class CuePlayer {
  private ctx?: AudioContext
  private sources: AudioBufferSourceNode[] = []
  private generation = 0
  stop() {
    this.generation++
    for (const s of this.sources) s.stop()
    this.sources = []
  }
  dispose() {
    this.stop()
    void this.ctx?.close()
    this.ctx = undefined
  }
  async play(p: Project, layers: Layer[], time: number, rate: number) {
    this.stop()
    const token = this.generation
    const audible = layers.filter((l) => l.shape === 'sound' && l.strength && time < l.start + l.life)
    if (!audible.length) return
    const ctx = (this.ctx ??= new AudioContext())
    const start = ctx.currentTime
    await ctx.resume()
    await Promise.all(
      audible.map(async (l) => {
        const file = p.files.find((f) => f.path === l.sound)
        const buffer = Object.hasOwn(tones, l.sound)
          ? tone(ctx, l)
          : file
            ? await ctx.decodeAudioData(file.data.slice().buffer)
            : undefined
        if (!buffer || token !== this.generation) return
        const offset = Math.max(0, time - l.start + (ctx.currentTime - start) * rate)
        if (offset >= Math.min(buffer.duration, l.life)) return
        const s = ctx.createBufferSource(),
          gain = ctx.createGain()
        s.buffer = buffer
        s.playbackRate.value = rate
        gain.gain.value = l.strength
        s.connect(gain)
        gain.connect(ctx.destination)
        this.sources.push(s)
        s.start(Math.max(ctx.currentTime, start + (l.start - time) / rate), offset, l.life - offset)
      }),
    )
  }
}
