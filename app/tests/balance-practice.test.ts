import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  balanceProject,
  balanceStatus,
  balanceSteps,
  balanceTest,
  balanceTitle,
} from '../src/course/balance-practice.ts'
import { built } from '../src/project/generation.ts'
import { kitFor, putKit, readKit } from '../src/project/kit.ts'
import { decode, type Project } from '../src/project/model.ts'
import type { Catalog } from '../src/project/catalog.ts'

const path = 'assets/catalog.lua'
const edit = (p: Project, change: (d: Catalog) => void) => {
  const doc = readKit(p, kitFor(p, path)!)
  assert.ok(doc.data.kind === 'catalog')
  change(doc.data)
  return putKit(p, doc)
}

function probe(p: Project) {
  const source = (file: string) => decode(p.files.find((f) => f.path === file)!.data)
  return spawnSync('luajit', ['-'], {
    input: `
package.path="templates/master/?.lua;"..package.path
love={graphics={}}
package.preload["assets.catalog"]=function()
${source(path)}
end
local rules=(function()
${source('rules.lua')}
end)()
local function expect(label,actual,wanted)
  assert(actual==wanted,label.." · "..tostring(actual).." / "..tostring(wanted))
end
${balanceTest}
`,
    encoding: 'utf8',
    timeout: 5000,
  })
}

test('인장 공방 · 규칙 표 편집, 장비별 릴 배치와 두 전투의 발동 결과를 검사한다', async (t) => {
  const initial = await balanceProject(async (name) => new Uint8Array(readFileSync(name)))
  assert.equal(initial.name, balanceTitle)
  assert.equal(initial.masterCourse, undefined)
  assert.equal(balanceSteps.at(-1)?.path, '')
  assert.equal(balanceStatus({ ...initial, assets: [] }, 0).ready, false)
  const tasks: ((d: Catalog) => void)[] = [
    (d) => Object.assign(d.rows[0], { power: 7, cost: 5 }),
    (d) => d.rows.push({ ...d.rows[0], id: 'tide', name: '파도창', power: 9, cost: 7 }),
    (d) => {
      d.rows.at(-1)!.weight = 3
    },
    (d) =>
      d.reels![0].forEach((reel, i) => {
        reel[0] = ['charge', 'blade', 'tide', 'echo'][i]
      }),
    (d) => {
      d.reels![0][2][1] = 'tide'
    },
    (d) =>
      d.reels![1].forEach((reel, i) => {
        reel[0] = ['ward', 'echo', 'smash', 'heal'][i]
      }),
  ]
  assert.equal(tasks.length, balanceSteps.length - 1)
  let p = initial
  for (const [index, change] of tasks.entries()) {
    const status = balanceStatus(p, index)
    assert.equal(status.ready, false, balanceSteps[index].title)
    assert.equal(status.entry?.path, kitFor(p, path)?.sourcePaths[0])
    assert.equal(status.path, balanceSteps[index].path)
    const pending = edit(p, change)
    assert.equal(balanceStatus(pending, index).ready, false)
    p = await built(pending)
    for (let i = 0; i <= index; i++) assert.ok(balanceStatus(p, i).ready, balanceStatus(p, i).message)
  }
  const extra = await built(
    edit(p, (d) => {
      d.reels![0][2][3] = 'tide'
    }),
  )
  assert.equal(balanceStatus(extra, 4).ready, false)
  const wrong = await built(
    edit(p, (d) => {
      d.rows.find((r) => r.id === 'tide')!.tag = 'heal'
    }),
  )
  assert.equal(balanceStatus(wrong, 1).ready, false)
  const result = probe(p)
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
  const bad = probe(wrong)
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /연결 횟수/)
})
