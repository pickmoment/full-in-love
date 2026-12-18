import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { unzipSync, zipSync } from 'fflate'
import { coin, hashes, manifestPath, json, music, text, wave } from '../fixtures/m5-story.mjs'

const dir = process.env.M5_RESULTS ?? 'test-output/m5-story-firefox'
const executable = process.argv[2] ?? 'love'
const archive = readFileSync(join(dir, 'walk.love'))
const files = unzipSync(archive)
const projectZip = unzipSync(readFileSync(join(dir, 'walk.zip')))
const { checks, runs } = JSON.parse(readFileSync(join(dir, 'story.json'), 'utf8'))
const { speed, bpm } = checks.backup
const expected = { speed, x: speed === 180 ? 190 : 220, music: bpm === 60 ? 96000 : 48000 }
assert.ok([180, 240].includes(speed))
assert.ok([60, 120].includes(bpm))
assert.deepEqual(hashes(files), hashes(projectZip))
assert.deepEqual(hashes(files), runs[0].hashes)
const backup = unzipSync(readFileSync(join(dir, 'walk.backup.zip')))
for (const { path, owner } of json(backup[manifestPath]).files)
  if (owner !== 'source') assert.deepEqual(files[path], backup[path], path)
assert.equal(wave(files[music]).frames, expected.music)
assert.equal(wave(files[coin]).frames, 5760)

const temporary = mkdtempSync(join(tmpdir(), 'full-in-love-m5-story-'))
const expectProbe = readFileSync(new URL('../fixtures/m5-story.lua', import.meta.url), 'utf8')
const probe = {
  ...files,
  'main.lua': Buffer.from(
    `${text(files['main.lua'])}\nlocal expectedMusic, expectedX = ${expected.music}, ${expected.x}\n${expectProbe}`,
  ),
}
const report = { expected, hashes: hashes(files), launches: [] }

function unpack(name, entries) {
  const folder = join(temporary, name)
  for (const [path, bytes] of Object.entries(entries)) {
    const file = join(folder, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  return folder
}

async function launch(label, path, probeRun = false) {
  const child = spawn(executable, [path], { stdio: ['ignore', 'pipe', 'pipe'] })
  let out = '',
    err = ''
  child.stdout.on('data', (bytes) => {
    out += bytes
  })
  child.stderr.on('data', (bytes) => {
    err += bytes
  })
  const stop = setTimeout(() => child.kill('SIGTERM'), probeRun ? 7000 : 2200)
  const kill = setTimeout(() => child.kill('SIGKILL'), 9000)
  const exit = await new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code, signal) => resolve({ code, signal }))
  }).finally(() => {
    clearTimeout(stop)
    clearTimeout(kill)
  })
  report.launches.push({ label, ...exit, out, err })
  console.log(label, out, err)
  assert.match(out, new RegExp('속도 ' + speed))
  assert.match(out, /출력/)
  assert.doesNotMatch(out + err, /Error:|stack traceback:|재생 시작 실패/)
  if (probeRun) {
    assert.equal(exit.code, 0)
    assert.match(out, /M5 desktop verified\s+11\s+5\s+0/)
    assert.equal([...out.matchAll(/M5 star/g)].length, 3)
    assert.deepEqual(
      [...out.matchAll(/M5 frame\s+[\d.]+\s+([ABCD])/g)].map((m) => m[1]),
      ['A', 'C', 'B', 'D', 'A'],
    )
  }
}

try {
  const love = join(temporary, 'original.love')
  const probeLove = join(temporary, 'probe.love')
  writeFileSync(love, archive)
  writeFileSync(probeLove, zipSync(probe))
  await launch('original unpacked ZIP', unpack('original', projectZip))
  await launch('original .love', love)
  await launch('instrumented unpacked ZIP', unpack('probe', probe), true)
  await launch('instrumented .love', probeLove, true)
} finally {
  writeFileSync(join(dir, 'desktop.json'), JSON.stringify(report, null, 2) + '\n')
  rmSync(temporary, { recursive: true, force: true })
}
