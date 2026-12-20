import ogg from '@audio/encode-ogg'
import type { Bytes } from './model.ts'
import type { PCM } from './pcm-core.ts'

// Ogg uses the non-reflected CRC-32 polynomial with initial value zero.
const table = Uint32Array.from({ length: 256 }, (_, value) => {
  let n = value << 24
  for (let i = 0; i < 8; i++) n = (n << 1) ^ (n < 0 ? 0x04c11db7 : 0)
  return n
})
function checksum(bytes: Uint8Array) {
  let crc = 0
  for (const byte of bytes) crc = (crc << 8) ^ table[(crc >>> 24) ^ byte]
  return crc >>> 0
}

// libogg chooses a random serial. Use the same stream ID on every page of
// a song so restoring its score regenerates a byte-identical game asset.
function finalizePages(data: Bytes, serial: number, frames: number) {
  const view = new DataView(data.buffer)
  let end = false
  for (let pos = 0; pos < data.length;) {
    if (end || pos + 27 > data.length || view.getUint32(pos) !== 0x4f676753) throw Error('OGG 페이지 오류')
    const count = data[pos + 26]
    let next = pos + 27 + count
    for (let i = 0; i < count; i++) next += data[pos + 27 + i]
    if (!Number.isInteger(next) || next > data.length) throw Error('불완전한 OGG 페이지')
    view.setUint32(pos + 14, serial, true)
    view.setUint32(pos + 22, 0, true)
    view.setUint32(pos + 22, checksum(data.subarray(pos, next)), true)
    end = !!(data[pos + 5] & 4)
    if (end && view.getBigUint64(pos + 6, true) !== BigInt(frames)) throw Error('OGG 반복 길이 불일치')
    pos = next
  }
  if (!end) throw Error('OGG 종료 페이지 누락')
}

export async function encodeVorbis({ samples, sampleRateHz }: PCM): Promise<Bytes> {
  const encoder = await ogg({ channels: 1, sampleRate: sampleRateHz, quality: 7 })
  try {
    const chunks: Uint8Array[] = []
    const block = new Float32Array(8192)
    for (let from = 0; from < samples.length; from += block.length) {
      const part = block.subarray(0, Math.min(block.length, samples.length - from))
      for (let i = 0; i < part.length; i++) part[i] = samples[from + i] / 32768
      chunks.push(encoder.encode([part]))
    }
    chunks.push(encoder.flush())
    const output = new Uint8Array(chunks.reduce((sum, c) => sum + c.length, 0))
    let offset = 0
    for (const chunk of chunks) {
      output.set(chunk, offset)
      offset += chunk.length
    }
    finalizePages(
      output,
      checksum(new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength)),
      samples.length,
    )
    return output
  } finally {
    encoder.free()
  }
}
