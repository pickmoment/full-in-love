import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { arch, platform, release, tmpdir } from 'node:os'
import { join } from 'node:path'
import { restore, zip } from '../../src/archive/backup.ts'
import { game } from '../../src/build/game.ts'
import { target } from '../../src/project/model.ts'
import {
  cases,
  hashFiles,
  inspectEditorOutputs,
  negativeCatalogTrials,
  negativeRecipeTrials,
  recipeCase,
  sha256,
  withCatalogFiles,
} from '../fixtures/m5-recipes.mjs'

const beganAt = new Date()
const executable = process.argv[2] ?? 'love'
const out = process.env.M5_RESULTS ?? 'test-output/m5-recipes-desktop'
const sourcePath = process.env.M5_RECIPE_SOURCE
assert.ok(sourcePath, 'Set M5_RECIPE_SOURCE to recipe-source.backup.zip from the M5 browser recipe test.')
mkdirSync(out, { recursive: true })
const temp = mkdtempSync(join(tmpdir(), 'full-in-love-m5-recipes-'))
const report = {
  executable,
  sourcePath,
  platform: [platform(), release(), arch()],
  node: process.version,
  beganAt: beganAt.toISOString(),
  trials: [],
}
let current, archive

async function launch(path, marker) {
  const child = spawn(executable, [path], { stdio: ['ignore', 'pipe', 'pipe'] })
  let stdout = '',
    stderr = '',
    timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    child.kill('SIGTERM')
  }, 12000)
  child.stdout.on('data', (buf) => {
    stdout += buf
    if (stdout.includes(marker) || /Error:|stack traceback:/.test(stdout)) child.kill('SIGTERM')
  })
  child.stderr.on('data', (buf) => {
    stderr += buf
  })
  const exit = await new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code, signal) => resolve({ code, signal }))
  }).finally(() => clearTimeout(timer))
  return { ...exit, timedOut, stdout: stdout.trimEnd(), stderr: stderr.trimEnd() }
}

try {
  current = 'LÖVE version'
  report.version = execFileSync(executable, ['--version'], { encoding: 'utf8' }).trim()
  assert.equal(report.version.match(/^LOVE (\d+\.\d+)\b/i)?.[1], target.loveVersion)
  current = 'editor source'
  const original = readFileSync(sourcePath)
  const source = await restore(new Uint8Array(original))
  const before = structuredClone(source)
  const files = await game(source)
  const sourceHashes = hashFiles(files)
  report.source = {
    projectId: source.projectId,
    revision: source.revision,
    archiveSha256: sha256(original),
    hashes: sourceHashes,
    ...inspectEditorOutputs(source, files),
  }
  current = 'negative catalog'
  report.catalogFailures = await negativeCatalogTrials()
  await withCatalogFiles(async () => {
    current = 'negative bindings'
    report.bindingFailures = await negativeRecipeTrials(source, sourceHashes)
    for (const spec of cases()) {
      current = spec.name
      const path = join(temp, spec.name + '.love')
      const trial = await recipeCase(spec, source, sourceHashes)
      const { instrumented, files, settings, bindings, locked, hashes, uninstrumentedLuaSha256, marker } =
        trial
      archive = zip(files)
      writeFileSync(path, archive)
      const execution = await launch(path, marker)
      report.trials.push({
        name: spec.name,
        projectId: instrumented.projectId,
        revision: instrumented.revision,
        settings,
        bindings,
        locked,
        hashes,
        uninstrumentedLuaSha256,
        archiveSha256: sha256(archive),
        ...execution,
      })
      assert.equal(execution.timedOut, false, execution.stdout + execution.stderr)
      assert.doesNotMatch(execution.stdout + execution.stderr, /Error:|stack traceback:/)
      assert.ok(execution.stdout.includes(marker), execution.stdout + execution.stderr)
      console.log('PASS', spec.name)
      archive = undefined
    }
  })
  assert.deepEqual(source, before)
} catch (error) {
  report.failure = { check: current, error: String(error) }
  if (archive) writeFileSync(join(out, 'failure.love'), archive)
  throw error
} finally {
  report.elapsedMs = Date.now() - beganAt.getTime()
  writeFileSync(join(out, 'desktop.json'), JSON.stringify(report, null, 2) + '\n')
  rmSync(temp, { recursive: true, force: true })
}
