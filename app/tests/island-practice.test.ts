import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  islandProject,
  islandStatus,
  islandSteps,
  islandTest,
  islandTitle,
} from '../src/course/island-practice.ts'
import { built, putArt, readArt } from '../src/project/art.ts'
import { kitFor, putKit, readKit, type KitData } from '../src/project/kit.ts'
import { decode, type Project } from '../src/project/model.ts'
import { paintWorld } from '../src/project/world.ts'

const start = () => islandProject(async (path) => new Uint8Array(await readFile(path)))
function edit(p: Project, index: number, change: (data: KitData) => void) {
  const doc = readKit(p, kitFor(p, islandSteps[index].path)!)
  change(doc.data)
  return putKit(p, doc)
}

function probe(p: Project) {
  const modules = p.files
    .filter((f) => f.path.startsWith('assets/') && f.path.endsWith('.lua'))
    .map(
      (f) =>
        'package.preload["' +
        f.path.slice(0, -4).replaceAll('/', '.') +
        '"]=function()\n' +
        decode(f.data) +
        '\nend',
    )
  return spawnSync('luajit', ['-'], {
    encoding: 'utf8',
    timeout: 5000,
    input: `
local function noop() end
local function size() return 64,32 end
local function font() return {getWidth=size,getHeight=size,getLineHeight=function() return 1 end,
  getWrap=function(_,s) return 16,{s} end} end
love = {
  graphics=setmetatable({
    newFont=font, getFont=font, getDimensions=size,
    transformPoint=function(x,y) return x,y end,
    newImage=function() return {setFilter=noop,getDimensions=size,getWidth=size,getHeight=size} end
  }, {__index=function() return noop end}),
  audio={newSource=function() return {play=noop,stop=noop,setLooping=noop,setVolume=noop} end},
  math={triangulate=function() return {} end},
  keyboard={isDown=function() return false end},
  filesystem={getInfo=function() return true end}
}
${modules.join('\n')}
${decode(p.files.find((f) => f.path === 'main.lua')!.data)}
local function expect(label, actual, wanted)
  assert(actual == wanted, label .. " " .. tostring(actual) .. " / " .. tostring(wanted))
end
love.load()
${islandTest}
`,
  })
}

test('달빛 섬 · 원본 편집부터 네 번째 보석, 새 판의 징검다리 통과까지 검사한다', async (t) => {
  let p: Project = await start()
  assert.equal(p.name, islandTitle)
  assert.equal(islandSteps.at(-1)?.path, '')
  const tasks: ((p: Project) => Project)[] = [
    (p) =>
      edit(p, 0, (d) => {
        assert.ok(d.kind === 'data')
        d.rows[0].amount = 180
      }),
    (p) =>
      edit(p, 1, (d) => {
        assert.ok(d.kind === 'world')
        Object.assign(d.world.tiles[2], { path: 'assets/autumn.png', column: 1 })
      }),
    (p) =>
      edit(p, 2, (d) => {
        assert.ok(d.kind === 'world')
        d.world = paintWorld(d.world, 'clear', 0, 24, 16)
      }),
    (p) => {
      const d = readArt(p, islandStatus(p, 3).entry!)
      assert.ok(d.kind === 'animation')
      for (const frame of d.frames) frame.hitbox = { x: 3, y: 3, w: 10, h: 10 }
      return putArt(p, d)
    },
    (p) =>
      edit(p, 4, (d) => {
        assert.ok(d.kind === 'world')
        d.world.objects.push({ ...d.world.objects[0], x: 490, y: 390 })
      }),
    (p) =>
      edit(p, 5, (d) => {
        assert.ok(d.kind === 'ui')
        d.widgets[0].max = 4
      }),
    (p) =>
      edit(p, 6, (d) => {
        assert.ok(d.kind === 'story')
        d.pages[0].text = '물길 건너까지 보석 네 개를 찾아주세요.'
        d.pages[1].text = '달빛 축제가 시작돼요!'
      }),
    (p) =>
      edit(p, 7, (d) => {
        assert.ok(d.kind === 'cue')
        d.text = '달빛 +1'
      }),
    (p) =>
      edit(p, 8, (d) => {
        assert.ok(d.kind === 'light')
        d.radius = 160
      }),
  ]
  assert.equal(tasks.length, islandSteps.length - 1)
  for (const [index, task] of tasks.entries()) {
    const step = islandStatus(p, index)
    assert.ok(step.entry)
    assert.equal(step.path, islandSteps[index].path)
    assert.equal(step.ready, false, islandSteps[index].title)
    const pending = task(p)
    assert.equal(islandStatus(pending, index).ready, false)
    p = await built(pending)
    for (let i = 0; i <= index; i++) {
      const result = islandStatus(p, i)
      assert.equal(result.ready, true, result.message)
    }
  }
  const walled = await built(
    edit(p, 4, (d) => {
      assert.ok(d.kind === 'world')
      for (const [x, y] of [
        [23, 19],
        [25, 19],
        [24, 18],
        [24, 20],
      ])
        d.world = paintWorld(d.world, 'block', 0, x, y)
    }),
  )
  assert.match(islandStatus(walled, 4).message, /막힌 길/)
  const result = probe(p)
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})

test('달빛 섬 · 열린 옆 물칸과 한 프레임에만 줄인 판정은 통과시키지 않는다', async () => {
  const p = await start()
  const water = await built(
    edit(p, 2, (d) => {
      assert.ok(d.kind === 'world')
      d.world = paintWorld(d.world, 'clear', 0, 24, 16, { x: 23, y: 16 })
    }),
  )
  assert.equal(islandStatus(water, 2).ready, false)
  const d = readArt(p, islandStatus(p, 3).entry!)
  assert.ok(d.kind === 'animation')
  d.frames[0].hitbox = { x: 3, y: 3, w: 10, h: 10 }
  const frames = await built(putArt(p, d))
  assert.match(islandStatus(frames, 3).message, /모든 프레임/)
  assert.equal(islandStatus({ ...p, assets: [] }, 0).ready, false)
})
