import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { backup, restore, zip } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { assetLinks } from '../src/project/asset-links.ts'
import { catalogLua, columns, makeCatalog, validateCatalog } from '../src/project/catalog.ts'
import { built } from '../src/project/generation.ts'
import { kitFor, makeKit, putKit, readKit, readKitSource } from '../src/project/kit.ts'
import { change, decode, encode, file, project } from '../src/project/model.ts'
import { proposeKitUsage } from '../src/recipes/kit-usage.ts'
import { parse } from '../src/recipes/merge.ts'

const path = 'assets/encounters.lua'
const newProject = () =>
  project('규칙 표 연습', [
    file('main.lua', encode('local catalog = 7\nfunction love.load() print(catalog) end\n')),
  ])

test('규칙 표 · 프리셋, 허용 범위 양 끝과 잘못된 행을 구분한다', () => {
  for (const preset of [undefined, 'cards', 'waves']) {
    const d = makeCatalog(preset)
    assert.deepEqual(makeKit(newProject(), 'catalog', path, preset).data, d)
    validateCatalog(d)
    parse(catalogLua(d))
  }
  const d = makeCatalog()
  const row = {
    ...d.rows[0],
    id: '_wave-1',
    name: '이'.repeat(60),
    tag: '분'.repeat(60),
    power: 0,
    cost: 9999,
    weight: 0,
  }
  const full = Array.from({ length: 512 }, (_, i) => ({ ...row, id: row.id + '_' + i }))
  validateCatalog({ ...d, rows: full })
  for (const rows of [
    [],
    [row, row],
    [...full, row],
    ...['', '123', '띄어 쓰기', 'a'.repeat(65)].map((id) => [{ ...row, id }]),
    [{ ...row, name: row.name + 'x' }],
    [{ ...row, tag: row.tag + 'x' }],
  ]) {
    assert.throws(() => validateCatalog({ ...d, rows }))
  }
  for (const key of columns)
    for (const value of [-1, 0.1, 10000, NaN, Infinity, '0']) {
      assert.throws(() => validateCatalog({ ...d, rows: [{ ...row, [key]: value }] }), /정수/)
    }
  for (const label of ['', '  ', '가'.repeat(25)])
    assert.throws(() => validateCatalog({ ...d, labels: [label, '비용', '가중치'] }), /이름/)
})

test('규칙 표 · Lua로 사용은 기존 변수와 코드를 지키며 편집용 백업과 .love에 변경 사항을 반영한다', async () => {
  const base = newProject()
  const doc = makeKit(base, 'catalog', path, 'waves')
  assert.ok(doc.data.kind === 'catalog')
  const original = await built(putKit(base, doc))
  const proposal = proposeKitUsage(original, base.files[0], doc)
  assert.ok(proposal.after, proposal.reason)
  assert.match(proposal.after, /local catalog_ = require\("assets.encounters"\)/)
  assert.match(proposal.after, /print\(catalog\)/)
  assert.match(proposal.after, /catalog_:load\(\)/)
  assert.doesNotMatch(proposal.after, /:draw\(|:pick\(/)
  assert.match(proposal.copy, /catalog_:get\(catalog_.rows\[1\].id\)/)
  assert.match(proposal.copy, /catalog_:pick\(0\)/)
  const linked = change(original, base.files[0].id, { path: 'main.lua', data: encode(proposal.after) })
  assert.ok(assetLinks(linked).links.some((l) => l.from === 'main.lua' && l.target === path))
  const again = proposeKitUsage(
    linked,
    linked.files.find((f) => f.path === 'main.lua')!,
    doc,
  )
  assert.equal(again.after, undefined)
  assert.match(again.reason!, /이미 연결/)
  doc.data.labels[0] = '시작 시각(초)'
  doc.data.rows[1].name = '별빛 "소나기"\n다음 물결'
  doc.data.rows[1].weight = 0
  const pending = putKit(linked, doc)
  const restored = await restore(await backup(pending))
  const asset = kitFor(restored, path)!
  assert.equal(asset.status, 'ready')
  assert.deepEqual(readKit(restored, asset), doc)
  const output = unzipSync(zip(await game(restored)))
  assert.deepEqual(Object.keys(output).sort(), [path, 'main.lua'])
  assert.equal(decode(output['main.lua']), proposal.after)
  assert.equal(decode(output[path]), catalogLua(doc.data))
  parse(decode(output[path]))
  assert.deepEqual(await game(pending), await game(restored))
  const invalid = structuredClone(doc)
  assert.ok(invalid.data.kind === 'catalog')
  invalid.data.rows[0].weight = -1
  const source = asset.sourcePaths[0]
  assert.throws(
    () => readKitSource(asset, { [source]: encode(JSON.stringify({ schemaVersion: 1, ...invalid })) }),
    /정수/,
  )
})

test('규칙 표 · 내보낸 Lua 모듈은 분류별 가중치 경계와 빈 조합을 처리한다', async (t) => {
  const base = newProject()
  const kit = makeKit(base, 'catalog', path)
  assert.ok(kit.data.kind === 'catalog')
  const d = kit.data
  d.rows = [
    { id: 'star', name: '별빛 "가루"\n두 번째 줄', tag: 'light', power: 10, cost: 3, weight: 2 },
    { id: 'fog', name: '안개', tag: 'cloud', power: 1, cost: 0, weight: 1 },
    { id: 'zero', name: '잠김', tag: 'hidden', power: 0, cost: 0, weight: 0 },
    { id: 'moon', name: '달빛', tag: 'light', power: 8, cost: 5, weight: 3 },
  ]
  const files = unzipSync(zip(await game(putKit(base, kit))))
  const probe = spawnSync('luajit', ['-'], {
    input: `
local c=(function()
${decode(files[path])}
end)()
assert(c:get("star").name==[=[별빛 "가루"
두 번째 줄]=])
assert(c:get("moon").power==8 and not c:get("missing"))
for i,id in ipairs({"star","star","fog","moon","moon","moon","star"}) do
  assert(c:pick(i-1).id==id)
end
assert(c:pick(1.9,"light").id=="star")
assert(c:pick(2,"light").id=="moon")
assert(c:pick(5,"light").id=="star")
assert(c:pick(-1).id=="moon")
assert(c:pick(0,"hidden")==nil and c:pick(0,"missing")==nil)
for _,row in ipairs(c.rows) do row.weight=0 end
assert(c:pick(0)==nil)
c.rows[1].id="renamed" c:load()
assert(not c:get("star") and c:get("renamed")==c.rows[1])
`,
    encoding: 'utf8',
    timeout: 5000,
  })
  if ((probe.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(probe.status, 0, probe.stderr)
})
