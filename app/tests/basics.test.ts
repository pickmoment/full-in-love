import 'fake-indexeddb/auto'
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { flight, sectionsOf } from '../src/course/foundation.ts'
import { basics } from '../src/course/basics.ts'
import { basicsPractice } from '../src/course/basics-practice.ts'
import { courseInfo } from '../src/course/rain-lessons.ts'
import { parse, substitute } from '../src/recipes/merge.ts'
import { template } from '../src/project/model.ts'
import { backup, restore } from '../src/archive/backup.ts'
import { read, write } from '../src/storage/database.ts'
import { game } from '../src/build/game.ts'

const initial = readFileSync('templates/basics/main.lua', 'utf8')

test('six beginner chapters grow a single Lua project and keep earlier edits', () => {
  assert.equal(sectionsOf(flight).length, 6)
  let source = initial + '\n-- 내 우주선\n'
  assert.ok(basicsPractice(source, 0).ready)
  for (let i = 1; i < basics.length; i++) {
    const { ready, edit } = basicsPractice(source, i)
    assert.ok(!ready && edit, basics[i].title)
    source = substitute(source, [edit])
    assert.ok(basicsPractice(source, i).ready, basics[i].title)
    assert.equal(basicsPractice(source, i).edit, undefined)
    if (i === 1) source = source.replace('"달빛호"', "'나만의 배'")
    assert.match(source, /나만의 배/)
    assert.match(source, /-- 내 우주선/)
    parse(source)
  }
  assert.ok(basicsPractice(source.replace('"달까지 "', "'달까지 '"), 10).ready)
  assert.ok(basicsPractice(source.replace('0.04, 0.16, 0.30', '0.1, 0.1, 0.7'), 9).ready)
  assert.equal(basicsPractice(source.replace('0.04, 0.16, 0.30', '1, 255, 0'), 9).ready, false)
  assert.match(
    basicsPractice(
      source.replace(
        '  space.setup()\n  love.graphics.setBackgroundColor(0.04, 0.16, 0.30)',
        '  love.graphics.setBackgroundColor(0.04, 0.16, 0.30)\n  space.setup()',
      ),
      9,
    ).tip!,
    /뒤로/,
  )
})

test('click coordinates cannot hide the ship position in the launch or replay lesson', () => {
  const launch =
    initial + '\n' + basics[8].code!.replace('mousepressed()', 'mousepressed(x, y, button, istouch, presses)')
  const replay = launch.replace(
    '  if speed',
    '  -- 내 메모\n  if x >= 520 then\n    x = 120\n  end\n  if speed',
  )
  for (const [source, index] of [
    [launch, 8],
    [launch, 11],
    [replay, 11],
  ] as const) {
    const plan = basicsPractice(source, index)
    assert.equal(plan.ready, false)
    assert.match(plan.error!, /클릭 위치/)
    assert.ok(plan.edit)
    const fixed = substitute(source, [plan.edit])
    assert.ok(basicsPractice(fixed, index).ready)
    assert.match(fixed, /mousepressed\(mx, y, button, istouch, presses\)/)
    if (source === replay) assert.equal(fixed, source.replace('mousepressed(x,', 'mousepressed(mx,'))
    if (index === 11) assert.equal(fixed.match(/x = 120/g)?.length, 1)
  }
  const custom = replay.replace('  -- 내 메모', '  print(x, y)')
  assert.equal(basicsPractice(custom, 11).edit, undefined)
  assert.equal(basicsPractice(custom, 11).ready, false)
  const local = replay.replace('mousepressed(x,', 'mousepressed(mx,').replace('-- 내 메모', 'local x = mx')
  assert.match(basicsPractice(local, 11).error!, /local x/)
})

test('basic edits ignore comments and decline ambiguous or customized replacements', () => {
  assert.equal(basicsPractice(initial + '-- x = x + 40', 2).ready, false)
  assert.equal(basicsPractice(initial + 'local name = "두 번째"', 1).edit, undefined)
  assert.equal(basicsPractice(initial + 'speed = boost(speed) + 5', 4).edit, undefined)
  assert.equal(
    basicsPractice(initial + 'if speed >= 120 then\n -- 보관\n flying=true end', 8).edit,
    undefined,
  )
  assert.equal(basicsPractice(initial + 'function love.load() end', 6).edit, undefined)
  assert.ok(basicsPractice(initial + 'if', 3).error)
})

test('basics progress persists, restores into a new project and cannot mix with other courses', async () => {
  mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync(path)))
  try {
    const project = await template('basics')
    assert.equal(courseInfo(project)?.completed, 0)
    const p = { ...project, basicsCourse: 7 }
    const head = await write(p)
    assert.equal(courseInfo(head)?.completed, 7)
    const copy = await restore(await backup((await read(p.projectId)).project))
    assert.notEqual(copy.projectId, p.projectId)
    assert.equal(copy.basicsCourse, 7)
    const files = await game(copy)
    assert.deepEqual(Object.keys(files).sort(), [
      'assets/ko.ttf',
      'conf.lua',
      'licenses/NotoSansKR.txt',
      'main.lua',
      'space.lua',
    ])
    for (const conflict of [
      { basicsCourse: -1 },
      { starCourse: 0 },
      { rainCourse: 1 },
      { advancedCourse: { id: 'magic' as const, completed: 0 } },
    ])
      await assert.rejects(restore(await backup({ ...p, ...conflict })), /진도/)
  } finally {
    mock.restoreAll()
  }
})
