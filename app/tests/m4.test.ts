import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { unzipSync, zipSync } from 'fflate'
import { game } from '../src/build/game.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { putArt, strip } from '../src/project/art.ts'
import { effectGroupFor, newEffect, putEffect, readEffect, type Music } from '../src/project/effects.ts'
import { buildGroup, built, generateAsset, publish, retryGroup } from '../src/project/generation.ts'
import { metaPath, type Manifest } from '../src/project/manifest.ts'
import { change, decode, encode, file, project, sha, type Bytes, type Project } from '../src/project/model.ts'
import { renderPCM } from '../src/project/pcm.ts'
import { raster } from '../src/project/png.ts'
import { read, write } from '../src/storage/database.ts'
import { Session } from '../src/storage/session.ts'

const empty = () => project('effects', [file('main.lua', encode('return 7'))])
const hash = (data: Bytes) => createHash('sha256').update(data).digest('hex')
const source = (p: Project, path: string) =>
  p.files.find((f) => f.path === effectGroupFor(p, path)?.sourcePaths[0])!

function wav(bytes: Bytes, rate: number, frames: number) {
  // Read the RIFF file independently from the production WAV writer and sample calculations.
  const b = Buffer.from(bytes)
  assert.equal(b.toString('ascii', 0, 4), 'RIFF')
  assert.equal(b.readUInt32LE(4), b.length - 8)
  assert.equal(b.toString('ascii', 8, 16), 'WAVEfmt ')
  assert.equal(b.readUInt32LE(16), 16)
  assert.equal(b.readUInt16LE(20), 1)
  assert.equal(b.readUInt16LE(22), 1)
  assert.equal(b.readUInt32LE(24), rate)
  assert.equal(b.readUInt32LE(28), rate * 2)
  assert.equal(b.readUInt16LE(32), 2)
  assert.equal(b.readUInt16LE(34), 16)
  assert.equal(b.toString('ascii', 36, 40), 'data')
  assert.equal(b.readUInt32LE(40), frames * 2)
  assert.equal(b.length, 44 + frames * 2)
  return Int16Array.from({ length: frames }, (_, i) => b.readInt16LE(44 + 2 * i))
}

test('M4-02~05 Spark PNG/Lua and three independent PCM WAV vectors', async () => {
  const spark = newEffect('spark', 'assets/spark.png')
  const cases = [
    ['coin', 8640, 'b500aa0a1cc46ad0c20d89a51efe00baf30048ad6c56a4b4774de3f559007138'],
    ['jump', 12000, 'd89f3ec3cc495c96d68095dcaaca7c3e32bae48272d6c2cbea577bb362ff9d0e'],
    ['click', 2880, '4307307ddfe1a87befcf6e162e7674a4efa3a9346c8c1da113c05c798e17bac5'],
  ] as const
  let pending = putEffect(empty(), spark)
  for (const [preset] of cases)
    pending = putEffect(pending, newEffect('sfx', 'assets/' + preset + '.wav', preset))
  const files = await game(pending)
  assert.equal(hash(files[spark.path]), 'f7d1f02890957736a0c0d777f7a905389b0f7468318e5b6a74c18f1ce3a87fcb')
  const texture = raster(files[spark.path])
  assert.deepEqual([texture.width, texture.height], [3, 3])
  for (let i = 0; i < 9; i++) {
    const channel = [1, 3, 4, 5, 7].includes(i) ? 255 : 0
    assert.deepEqual([...texture.data.slice(i * 4, i * 4 + 4)], Array(4).fill(channel))
  }
  const lua = files['assets/spark.lua']
  assert.equal(hash(lua), 'daacf21d847afc01ed267addc123f61bb9a2cf91e9e96c8ec60b86c922b07e9c')
  assert.match(
    decode(lua),
    /count = 12,[\s\S]*speedPxPerSec = 72,[\s\S]*lifetimeSec = 0.5,[\s\S]*texturePath = "assets\/spark.png"/,
  )
  for (const [preset, frames, expectedHash] of cases) {
    const path = 'assets/' + preset + '.wav'
    assert.equal(hash(files[path]), expectedHash)
    const samples = wav(files[path], 48000, frames)
    const d = readEffect(pending, source(pending, path))
    assert.equal(d.kind, 'sfx')
    assert.deepEqual(samples, renderPCM(d).samples)
    assert.equal(samples[0], 0)
    assert.equal(samples.at(-1), 0)
    assert.ok(samples.some((s) => s > 18000) && samples.some((s) => s < -18000))
  }
  const changed = putEffect(pending, {
    ...spark,
    colorRGBA: [0, 0.5, 0.75, 0.25],
    count: 2,
    speedPxPerSec: 0,
    lifetimeSec: 2,
  })
  const changedFiles = await game(changed)
  assert.match(
    decode(changedFiles['assets/spark.lua']),
    /colorRGBA = \{ 0, 0.5, 0.75, 0.25 \},[\s\S]*count = 2,[\s\S]*speedPxPerSec = 0,[\s\S]*lifetimeSec = 2,/,
  )
})

test('M4-05 edited preset WAVs retain the new pitch, amplitude and exact length', async () => {
  let p = empty()
  const cases = [
    ['coin', 'square', 1102.5, 0.12, 44100, 5292, 40],
    ['jump', 'sine', 600, 0.28, 48000, 13440, 80],
    ['click', 'triangle', 735, 0.08, 44100, 3528, 60],
  ] as const
  for (const [preset, waveform, pitchHz, durationSec, sampleRateHz] of cases) {
    const d = newEffect('sfx', 'assets/' + preset + '.wav', preset)
    p = putEffect(putEffect(p, d), { ...d, waveform, pitchHz, durationSec, sampleRateHz })
  }
  const files = await game(p)
  for (const [preset, , , , rate, frames, period] of cases) {
    const samples = wav(files['assets/' + preset + '.wav'], rate, frames)
    assert.equal(Math.max(...samples), 21299)
    assert.equal(Math.min(...samples), -21299)
    assert.equal(samples[0], 0)
    assert.equal(samples.at(-1), 0)
    const rising: number[] = []
    for (let i = 600; i < frames - 600; i++) if (samples[i - 1] <= 0 && samples[i] > 0) rising.push(i)
    assert.ok(rising.length > 4)
    assert.ok(rising.slice(1).every((at, i) => Math.abs(at - rising[i] - period) <= 1))
  }
})

test('shaped effects export the audible pitch sweep and retain settings after backup restore', async () => {
  const coin = newEffect('sfx', 'assets/sweep.wav')
  const effect = {
    ...coin,
    pitchHz: 440,
    durationSec: 0.2,
    shape: { endPitchHz: 1760, gainPercent: 32, attackMs: 20, releaseMs: 40, noisePercent: 0 },
  }
  const first = putEffect(empty(), effect)
  const saved = await restore(await backup(first))
  assert.deepEqual(readEffect(saved, source(saved, effect.path)), effect)

  const files = await game(saved)
  const samples = wav(files[effect.path], 48000, 9600)
  assert.deepEqual(samples, renderPCM(effect).samples)
  assert.equal(samples[0], 0)
  assert.equal(samples.at(-1), 0)
  assert.ok(samples.every((sample) => Math.abs(sample) <= 10486))
  const crossings = (start: number, length: number) =>
    samples.slice(start, start + length).filter((value, i) => value > 0 && samples[start + i - 1] <= 0).length
  assert.ok(crossings(6900, 1200) > crossings(1500, 1200) * 1.8)

  const hit = newEffect('sfx', 'assets/hit.wav', 'hit')
  assert.deepEqual(renderPCM(hit).samples, renderPCM(hit).samples)
  assert.notDeepEqual(
    renderPCM(hit).samples,
    renderPCM({ ...hit, shape: { ...hit.shape, noisePercent: 0 } }).samples,
  )
  assert.throws(() => putEffect(first, { ...effect, shape: { gainPercent: 101 } }), /효과음 설정 오류/)
})

test('M4-08 absolute sample boundaries, preserved phase and full-measure gain', async () => {
  const song = newEffect('music', 'assets/loop.wav')
  const music: Music = {
    ...song,
    loopStartBeat: 1,
    loopEndBeat: 3,
    notes: [
      { midiNote: 69, startBeat: 0.75, lengthBeats: 0.5 },
      { midiNote: 72, startBeat: 2.75, lengthBeats: 0.5 },
    ],
  }
  const play = async (d: Music, length: number) => {
    const result = (await game(putEffect(empty(), d)))[d.path]
    return { result, samples: wav(result, d.sampleRateHz, length) }
  }
  const loop = await play(music, 48000)
  assert.equal(hash(loop.result), '8d4116c99f96e58805c0e74c32040b9afa66922b6e64e423960090422ca1e104')
  assert.ok(loop.samples.slice(0, 6000).some(Boolean))
  assert.ok(loop.samples.slice(6000, 42000).every((s) => s === 0))
  assert.ok(loop.samples.slice(42000, 48000).some(Boolean))
  assert.equal(loop.samples[42000], 0)
  assert.equal(loop.samples[5999], 0)
  assert.notEqual(loop.samples[47999], 0)
  assert.equal(loop.samples[7], Math.round(32767 * 0.55 * Math.sin((2 * Math.PI * 440 * 6007) / 48000)))

  const poly = {
    ...music,
    notes: [
      { midiNote: 60, startBeat: 0, lengthBeats: 0.25 },
      { midiNote: 63, startBeat: 0, lengthBeats: 0.25 },
      ...music.notes,
    ],
  }
  const quietLoop = await play(poly, 48000)
  const full = await play({ ...poly, loopStartBeat: 0, loopEndBeat: 4 }, 96000)
  assert.deepEqual(quietLoop.samples, full.samples.slice(24000, 72000))
  assert.equal(
    quietLoop.samples[7],
    Math.round(((32767 * 0.55) / 2) * Math.sin((2 * Math.PI * 440 * 6007) / 48000)),
  )
  for (const [sampleRateHz, bpm, loopStartBeat, loopEndBeat, length] of [
    [48000, 120, 1, 3, 48000],
    [48000, 60, 1, 3, 96000],
    [44100, 137, 2, 4, 38627],
  ] as const) {
    const notes = loopEndBeat < 4 ? [{ midiNote: 60, startBeat: 3, lengthBeats: 0.5 }] : []
    const { samples } = await play({ ...song, sampleRateHz, bpm, loopStartBeat, loopEndBeat, notes }, length)
    assert.ok(samples.every((s) => s === 0))
  }
})

test('M4-02,12 no-op, ordered notes, value validation and sibling module reservations', async () => {
  const spark = newEffect('spark', 'assets/spark.png')
  const music = newEffect('music', 'assets/music.wav')
  const p = empty()
  for (const path of [
    'assets/spark.png',
    'assets/spark.lua',
    'assets/spark/init.lua',
    'assets/SPARK/INIT.LUA',
  ]) {
    const occupied = change(p, null, { path, data: encode('') })
    assert.throws(() => putEffect(occupied, spark), /충돌/)
    assert.throws(() => change(putEffect(p, spark), null, { path, data: encode('') }), /충돌/)
  }
  const packageFile = 'assets/spark/init.lua'
  const reserved = {
    ...p,
    packages: [
      {
        name: 'locked',
        version: '1',
        url: 'https://example.org',
        files: { [packageFile]: 'hash' },
        license: packageFile,
        dependencies: [],
      },
    ],
  }
  assert.throws(() => putEffect(reserved, spark), /Lua 모듈 경로 충돌/)
  assert.throws(() => putEffect(p, { ...spark, count: 2.5 }), /반짝임 설정/)
  assert.throws(() => putEffect(p, { ...spark, speedPxPerSec: 641 }), /반짝임 설정/)
  assert.throws(() => putEffect(p, { ...spark, colorRGBA: [0, 0, Infinity, 0] }), /반짝임 설정/)
  assert.throws(() => putEffect(p, { ...music, bpm: 39 }), /음악 설정/)
  assert.throws(() => putEffect(p, { ...music, loopStartBeat: 2, loopEndBeat: 2 }), /음악 설정/)
  assert.throws(
    () => putEffect(p, { ...music, notes: [{ midiNote: 128, startBeat: 0, lengthBeats: 1 }] }),
    /음표 범위/,
  )
  assert.throws(
    () => putEffect(p, { ...music, notes: [{ midiNote: 64, startBeat: 3.5, lengthBeats: 0.75 }] }),
    /음표 범위/,
  )
  const notes = [
    { midiNote: 65, startBeat: 0.5, lengthBeats: 1 },
    { midiNote: 64, startBeat: 0.5, lengthBeats: 1 },
  ]
  assert.throws(
    () => putEffect(p, { ...music, notes: [...notes, { midiNote: 65, startBeat: 1, lengthBeats: 1 }] }),
    /겹칩니다/,
  )
  const d = { ...music, notes }
  const first = putEffect(p, d)
  assert.equal(first.revision, p.revision + 1)
  assert.equal(first.pathsVersion, p.pathsVersion + 1)
  assert.equal(putEffect(first, { ...d, notes: [...notes].reverse() }), first)
  const saved = readEffect(first, source(first, d.path))
  assert.deepEqual(saved, { ...d, notes: [...notes].reverse() })
  const next = putEffect(first, { ...d, bpm: 137 })
  assert.equal(next.revision, first.revision + 1)
  assert.equal(next.pathsVersion, first.pathsVersion)
  assert.deepEqual(next.assets[0].outputIds, first.assets[0].outputIds)
})

test('M4-12 atomic group failures, stale requests, retry, cancellation and fixed game snapshots', async () => {
  const spark = newEffect('spark', 'assets/spark.png')
  const pending = putEffect(empty(), spark)
  const group = pending.assets[0]
  const bad = await buildGroup(pending, group, async (a, sources) => {
    const output = await generateAsset(a, sources)
    delete output['assets/spark.lua']
    return output
  })
  const failed = publish(pending, group, bad)
  assert.equal(failed.assets[0].status, 'failed')
  assert.ok(!failed.files.some((f) => group.outputPaths.includes(f.path)))
  await assert.rejects(game(failed), /assets\/spark.lua/)
  const latest = putEffect(failed, { ...spark, count: 3 })
  assert.equal(publish(latest, group, bad), latest)
  assert.ok(retryGroup(failed, failed.assets[0]).assets[0] !== failed.assets[0])
  const independent = new AbortController()
  const cancelled = game(latest, independent.signal)
  const gameAtThree = game(latest)
  independent.abort()
  await assert.rejects(cancelled, { name: 'AbortError' })
  const newer = putEffect(latest, { ...spark, count: 7 })
  const ready = await built(newer)
  assert.deepEqual(ready.assets[0].outputIds, group.outputIds)
  assert.match(decode((await gameAtThree)['assets/spark.lua']), /count = 3,/)
  assert.match(decode((await game(ready))['assets/spark.lua']), /count = 7,/)
  const stale = {
    ...failed,
    files: [...failed.files, ...ready.files.filter((f) => f.owner === 'generated')],
  }
  const entries = unzipSync(await backup(stale))
  assert.ok(group.outputPaths.every((path) => !(path in entries)))
  assert.equal(readEffect(failed, source(failed, spark.path)).kind, 'spark')
})

test('M4-12 restore pending and corrupt outputs, verify source values and hashes, keep older format', async () => {
  const d = newEffect('spark', 'assets/spark.png')
  const coin = newEffect('sfx', 'assets/coin.wav')
  const old = await built(putArt(empty(), strip('pixel', 'assets/old.png')))
  assert.deepEqual(await game(await restore(await backup(old))), await game(old))
  const pending = putEffect(putEffect(old, d), coin)
  const ready = await built(pending)
  const files = await game(ready)
  for (const p of [pending, ready]) {
    const archive = unzipSync(await backup(p))
    delete archive[d.path]
    archive['assets/spark.lua'] = encode('damaged')
    archive[coin.path] = new Uint8Array([1, 2])
    const packed = () => new Uint8Array(zipSync(archive))
    const restored = await restore(packed())
    assert.notEqual(restored.projectId, p.projectId)
    assert.deepEqual(
      restored.assets.map((a) => a.outputIds),
      p.assets.map((a) => a.outputIds),
    )
    assert.deepEqual(await game(restored), files)
    const src = source(p, d.path).path
    const saved = archive[src]
    delete archive[src]
    await assert.rejects(restore(packed()), /spark\.json/)
    archive[src] = encode('damaged')
    await assert.rejects(restore(packed()), /spark\.json/)
    const metadata: Manifest = JSON.parse(decode(archive[metaPath] as Bytes))
    for (const settings of [
      { ...JSON.parse(decode(saved as Bytes)), schemaVersion: 2 },
      { ...JSON.parse(decode(saved as Bytes)), count: 0 },
    ]) {
      archive[src] = encode(JSON.stringify(settings))
      const contentHash = await sha(archive[src] as Bytes)
      metadata.files.find((f) => f.path === src)!.hash = contentHash
      metadata.assets.find((a) => a.sourcePaths[0] === src)!.sourceHashes[src] = contentHash
      archive[metaPath] = encode(JSON.stringify(metadata))
      await assert.rejects(restore(packed()), /spark\.json.*(버전|설정)/)
    }
  }
})

test('M4-12 restore rejects non-string presets and asset IDs shared by art and audio', async () => {
  const pixel = strip('pixel', 'assets/old.png')
  const coin = newEffect('sfx', 'assets/coin.wav')
  const p = await built(putEffect(putArt(empty(), pixel), coin))
  const archive = unzipSync(await backup(p))
  const metadata: Manifest = JSON.parse(decode(archive[metaPath] as Bytes))
  const path = source(p, coin.path).path
  const entry = metadata.files.find((f) => f.path === path)!
  const group = metadata.assets.find((a) => a.sourcePaths[0] === path)!
  const packed = () => new Uint8Array(zipSync({ ...archive, [metaPath]: encode(JSON.stringify(metadata)) }))
  const original = archive[path]
  const originalHash = entry.hash
  const settings = JSON.parse(decode(original as Bytes))
  archive[path] = encode(JSON.stringify({ ...settings, preset: ['coin'] }))
  entry.hash = group.sourceHashes[path] = await sha(archive[path] as Bytes)
  await assert.rejects(restore(packed()), /sfx\.json.*효과음 설정/)

  const shared = path.replace('/' + coin.id + '/', '/' + pixel.id + '/')
  delete archive[path]
  archive[shared] = original
  entry.path = group.sourcePaths[0] = shared
  entry.hash = originalHash
  group.sourceHashes = { [shared]: originalHash }
  await assert.rejects(restore(packed()), /원본 해시 또는 경로 오류.*sfx\.json/)
  metadata.assets.reverse()
  await assert.rejects(restore(packed()), /원본 해시 또는 경로 오류.*pixel\.json/)
})

test('M4-12 earlier pending save, late publication and quota recovery preserve the latest editable source', async () => {
  const d = newEffect('music', 'assets/music.wav')
  const initial = putEffect(empty(), d)
  const committed = await write(initial)
  assert.deepEqual(await game((await read(initial.projectId)).project), await game(initial))
  const seen: string[] = []
  let limit = true
  const session = new Session(initial, committed, async (snapshot, head) => {
    seen.push(snapshot.assets[0].status)
    if (limit) throw new DOMException('full', 'QuotaExceededError')
    return write(snapshot, head)
  })
  try {
    const changed = { ...d, bpm: 60, loopStartBeat: 1, loopEndBeat: 3 }
    session.update(putEffect(initial, changed))
    assert.equal(await session.flush(), false)
    assert.equal(session.error?.name, 'QuotaExceededError')
    const recovered = await restore(await backup(session.project))
    assert.deepEqual(readEffect(recovered, source(recovered, d.path)), changed)
    wav((await game(recovered))[d.path], 48000, 96000)
    limit = false
    assert.equal(await session.flush(), true)
    assert.deepEqual(
      readEffect((await read(initial.projectId)).project, source(session.project, d.path)),
      changed,
    )
    assert.ok(seen.includes('pending'))
  } finally {
    session.dispose()
  }
})

test('M4-12 a publication after an earlier save persists at the same project revision', async () => {
  const d = newEffect('sfx', 'assets/delayed.wav')
  const p = putEffect(empty(), d)
  let release!: () => void
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  const saved: [number, string][] = []
  const session = new Session(p, undefined, async (snapshot, head) => {
    const status = snapshot.assets[0].status
    saved.push([snapshot.revision, status])
    if (status === 'pending') await hold
    return write(snapshot, head)
  })
  try {
    const published = new Promise<void>((resolve) => {
      session.notify = () => {
        if (session.project.assets[0].status === 'ready') resolve()
      }
    })
    session.update(p)
    const finish = session.flush()
    await published
    release()
    assert.equal(await finish, true)
    assert.deepEqual(saved, [
      [p.revision, 'pending'],
      [p.revision, 'ready'],
    ])
    assert.equal(session.dirty, false)
  } finally {
    session.dispose()
  }
})
