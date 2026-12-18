import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { restore } from '../../src/archive/backup.ts'
import { json, manifestPath } from './m5-story.mjs'

const output = process.env.M5_RESULTS ?? 'test-output/m5-history'
const inputs = [
  ['M1', 'results/2026-12-18-chrome/walk'],
  ['M2', 'results/2026-12-18-m5-local/history-inputs/walk-m2'],
  ['M3', 'results/2026-12-18-m3-chrome/walk'],
  ['M4', 'results/2026-12-18-m4-local/walk'],
]
const report = []
mkdirSync(output, { recursive: true })

try {
  for (const [milestone, path] of inputs) {
    const historical = readFileSync(path + '.backup.zip')
    const { target } = json(unzipSync(historical)[manifestPath])
    assert.equal(target.loveVersion, '11.4')
    await assert.rejects(restore(historical), /LÖVE 11\.5 대상의 편집용 백업/)
    report.push({ milestone, path, target, rejected: true })
    console.log('PASS reject 11.4 backup', milestone, path)
  }
} catch (error) {
  report.push({ error: error.stack })
  throw error
} finally {
  writeFileSync(join(output, 'history.json'), JSON.stringify(report, null, 2) + '\n')
}
