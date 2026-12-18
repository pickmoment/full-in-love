import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { arch, release, tmpdir } from 'node:os'
import { join } from 'node:path'
import { zipSync } from 'fflate'
import { game } from '../../src/build/game.ts'
import { putArt, readStrip, sourceFiles } from '../../src/project/art.ts'
import { change, decode, encode, file, project } from '../../src/project/model.ts'
import { blank, png, raster } from '../../src/project/png.ts'
import { recipes } from '../../src/recipes/catalog.ts'
import { story } from '../../src/project/story.ts'

const executable = process.argv[2] ?? 'love'
const output = process.env.M5_RESULTS ?? 'test-output/m5-performance-desktop'
const dir = mkdtempSync(join(tmpdir(), 'm5-reuse-'))
mkdirSync(output, { recursive: true })
const sha = (data) => createHash('sha256').update(data).digest('hex')
const hashes = (files) =>
  Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((p) => [p, sha(files[p])]),
  )
const script = readFileSync('tests/fixtures/m5-reuse.lua', 'utf8')
const result = {
  executable,
  version: spawnSync(executable, ['--version'], { encoding: 'utf8' }).stdout?.trim(),
  arch: arch(),
  kernel: release(),
  node: process.version,
  seed: 4205,
  fit: '640×360 logical and 640×360 output, Fit',
  visibility: 'normal desktop window; no external visibility changes exercised',
  step: '0.0625s synthetic input step per real draw callback after startup',
  expects: '1 image and 4 quads during initialization; no additional allocations across draws/re-entry',
  cases: [],
}
const save = () => writeFileSync(join(output, 'desktop.json'), JSON.stringify(result, null, 2) + '\n')
const luaArray = (values) => '{' + values.map((value) => JSON.stringify(value)).join(',') + '}'

function parts(bytes) {
  const image = raster(bytes)
  return Array.from({ length: 4 }, (_, i) => {
    const cell = blank()
    for (let row = 0; row < 32; row++) {
      const from = (row * 128 + i * 32) * 4
      cell.data.set(image.data.subarray(from, from + 128), row * 128)
    }
    return sha(cell.data)
  })
}

function fixtureForRecipe() {
  const recipe = recipes.find(({ id }) => id === 'R05')
  const files = {
    ...recipe.files,
    ...Object.fromEntries(recipe.assets.map(({ path, file }) => [path, file])),
  }
  const entries = Object.entries(files).map(([path, descriptor]) => {
    const bytes = new Uint8Array(readFileSync(join('catalog', descriptor.source)))
    assert.equal(bytes.byteLength, descriptor.size)
    assert.equal(sha(bytes), descriptor.sha256)
    return file(path, bytes)
  })
  return project('R05 base', entries)
}

try {
  assert.match(result.version, /\b11\.5\b/)
  const baseline = await story(async (path) => new Uint8Array(readFileSync(path)))
  const group = baseline.assets.find((asset) => asset.outputPaths.includes('assets/hero_walk.png'))
  const strip = readStrip(group, sourceFiles(baseline, group))
  const main = baseline.files.find((item) => item.path === 'main.lua')
  const original = await game(baseline)
  const originalHashes = hashes(original)
  const [a, b, c, d] = strip.frames
  const modified = raster(c.bytes)
  modified.data.set([255, 112, 153, 128], 0)
  const editedMain = change(baseline, main.id, {
    path: main.path,
    data: encode(decode(main.data).replace('player.speed = 120', 'player.speed = 240')),
  })
  const edited = { ...strip, fps: 4, frames: [a, { ...c, bytes: png(modified) }, b, d] }
  const transparent = { ...edited, frames: [...edited.frames.slice(0, 3), { ...d, bytes: png(blank()) }] }
  const variants = [
    { label: 'story-default', p: baseline, strip, ids: ['A', 'B', 'C', 'D'], speed: 120 },
    {
      label: 'story-edited',
      p: putArt(editedMain, edited),
      strip: edited,
      ids: ['A', 'C', 'B', 'D'],
      speed: 240,
    },
    {
      label: 'story-transparent-last',
      p: putArt(editedMain, transparent),
      strip: transparent,
      ids: ['A', 'C', 'B', 'empty'],
      speed: 240,
    },
    { label: 'R05-default', p: fixtureForRecipe(), ids: ['1', '2', '3', '4'] },
  ]
  for (const { label, p, strip, ids, speed } of variants) {
    const trial = await game(p)
    const pristineHashes = hashes(trial)
    const path = strip?.path ?? 'assets/walk.png'
    const fps = strip?.fps ?? 4
    const rgba = strip ? strip.frames.map(({ bytes }) => sha(raster(bytes).data)) : parts(trial[path])
    assert.deepEqual(parts(trial[path]), rgba)
    const deposit = `\nlocal m5Probe = { story = ${!!strip}, path = ${JSON.stringify(path)}, fps = ${fps}, speed = ${speed ?? 0}, ids = ${luaArray(ids)}, rgba = ${luaArray(rgba)} }\n`
    const probe = { ...trial, 'main.lua': encode(decode(trial['main.lua']) + deposit + script) }
    assert.deepEqual(hashes(probe), { ...pristineHashes, 'main.lua': sha(probe['main.lua']) })
    const archive = join(dir, label + '.love')
    const bytes = zipSync(probe, { mtime: new Date(2000, 0, 1) })
    writeFileSync(archive, bytes)
    const runs = []
    result.cases.push({
      label,
      projectId: p.projectId,
      revision: p.revision,
      speed,
      fps,
      ids,
      sourceFrameIds: strip?.frames.map(({ id }) => id),
      rgba,
      pivot: strip ? [16, 32] : [0, 0],
      pristineHashes,
      packageLock: p.packages,
      probeMain: sha(probe['main.lua']),
      probeArchive: sha(bytes),
      runs,
    })
    for (let run = 1; run <= 2; run++) {
      const exec = spawnSync(executable, [archive, '640', '360', 'fit'], { encoding: 'utf8', timeout: 18000 })
      const log = exec.stdout ?? ''
      const lines = log
        .split(/\r?\n/)
        .filter((line) => line.startsWith('M5\t'))
        .map((line) => line.split('\t').slice(1))
      runs.push({
        run,
        exit: exec.status,
        signal: exec.signal,
        error: exec.error?.message,
        stderr: exec.stderr,
        log,
        lines,
      })
      save()
      assert.equal(exec.status, 0, log + exec.stderr)
      assert.doesNotMatch(log + exec.stderr, /Error:|stack traceback:/)
      assert.equal(lines[0]?.[0], 'initialized')
      assert.equal(lines.at(-1)?.[0], 'done')
      assert.ok(lines.every((row) => row[3] === '1' && row[4] === '4'))
      if (strip) {
        assert.deepEqual(
          lines.filter(([phase]) => phase === 'visit').map((row) => row[1]),
          ['forest', 'meadow', 'forest', 'meadow', 'forest', 'meadow'],
        )
      } else {
        assert.deepEqual(
          lines.filter(([phase]) => phase === 'loop').map((row) => Number(row[2])),
          [1, 2, 3, 4, 1, 2, 3, 4, 1],
        )
      }
      console.log('PASS', label, 'run', run, lines.at(-1))
    }
    assert.deepEqual(hashes(await game(p)), pristineHashes)
  }
  assert.deepEqual(hashes(await game(baseline)), originalHashes)
  result.passed = true
} catch (error) {
  result.failure = error.stack
  throw error
} finally {
  save()
}
