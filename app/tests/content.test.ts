import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import luaparse from 'luaparse'
import { file, project, encode } from '../src/project/model.ts'
import {
  contentDependencies,
  contentLua,
  makeContent,
  validateContent,
  newWidget,
  widgetSlices,
  type Story,
  type Ui,
  type GameData,
  type Content,
} from '../src/project/content.ts'

const p = project('모험', [file('assets/ko.ttf', encode('font'))])
const presets = {
  ui: ['hud', 'menu', 'inventory'],
  story: ['dialogue', 'cutscene'],
  data: ['character', 'monster', 'item', 'skill', 'quest'],
} as const

test('content presets are plain JSON and generate valid Lua 5.1 modules', () => {
  for (const k of Object.keys(presets) as Content['kind'][]) {
    for (const preset of presets[k]) {
      const doc = makeContent(p, k, preset)
      const restored = JSON.parse(JSON.stringify(doc))
      assert.deepEqual(doc, restored)
      validateContent(restored)
      const lua = contentLua(doc)
      assert.equal(lua, contentLua(makeContent(p, k, preset)))
      assert.equal(luaparse.parse(lua, { luaVersion: '5.1' }).body.at(-1)?.type, 'ReturnStatement')
      assert.deepEqual(contentDependencies(doc), k === 'data' ? [] : ['assets/ko.ttf'])
    }
  }
  const bare = makeContent(project('빈 프로젝트', []), 'story') as Story
  assert.equal(bare.font, '')
  assert.equal(bare.pages[0].speaker, 'Guide')
})

test('character records and nine-slice geometry preserve the corners and a nonempty centre', () => {
  const heroes = makeContent(p, 'data', 'character') as GameData
  assert.equal(heroes.category, 'character')
  assert.equal(heroes.rows[0].id, 'knight')
  const panel = { ...newWidget('panel', 'frame'), image: 'assets/frame.png', border: 4, w: 128, h: 70 }
  const pieces = widgetSlices(panel, 32, 24)
  assert.deepEqual(pieces[0], { x: 0, y: 0, w: 4, h: 4, viewBox: '0 0 4 4' })
  assert.deepEqual(pieces[4], { x: 4, y: 4, w: 120, h: 62, viewBox: '4 4 24 16' })
  assert.deepEqual(pieces[8], { x: 124, y: 66, w: 4, h: 4, viewBox: '28 20 4 4' })
  assert.equal(widgetSlices(panel, 5, 5)[4].viewBox, '2 2 1 1')
  assert.deepEqual(widgetSlices(panel, 2, 2), [])
  assert.deepEqual(widgetSlices({ ...panel, border: 0 }, 32, 24), [])
  for (const border of [-1, 0.5, 180])
    assert.throws(() => validateContent({ kind: 'ui', font: '', widgets: [{ ...panel, border }] }), /테두리/)
})

test('content rejects broken IDs, invalid coordinates and malformed links', () => {
  const hud = makeContent(p, 'ui') as Ui
  const story = makeContent(p, 'story') as Story
  const records = makeContent(p, 'data') as GameData
  assert.throws(() => validateContent({ ...hud, widgets: [] }), /항목/)
  assert.throws(
    () => validateContent({ ...hud, widgets: [newWidget('button', 'offscreen', 611, 0)] }),
    /영역/,
  )
  assert.throws(() => validateContent({ ...hud, widgets: [{ ...hud.widgets[0], max: 0 }] }), /게이지/)
  assert.throws(
    () => validateContent({ ...hud, widgets: [{ ...hud.widgets[0], image: '../asset.png' }] }),
    /경로/,
  )
  assert.throws(() => validateContent({ ...story, pages: [story.pages[0]] }), /선택지/)
  story.pages[1].next = 'missing'
  assert.throws(() => validateContent(story), /장면/)
  records.rows[1].id = records.rows[0].id
  assert.throws(() => validateContent(records), /ID/)
  records.rows[1].id = 'dragon'
  records.rows[1].power = NaN
  assert.throws(() => validateContent(records), /능력치/)
  records.rows[1].power = 50
  records.rows[1].sound = 'assets/not-sound.lua'
  assert.throws(() => validateContent(records), /파일/)
})

test('ordered, unique image and audio dependencies survive quotes, line breaks and UTF-8', () => {
  const story = makeContent(p, 'story') as Story
  story.pages[0].text = '“어서 와요!” "안녕"\n\\끝'
  story.pages[0].portrait = 'assets/마을.png'
  story.pages[0].sound = 'assets/voice.ogg'
  story.pages[1].background = 'assets/마을.png'
  assert.deepEqual(contentDependencies(story), ['assets/ko.ttf', 'assets/마을.png', 'assets/voice.ogg'])
  const source = contentLua(story)
  assert.ok(source.includes('\\010'))
  assert.doesNotThrow(() => luaparse.parse(source, { luaVersion: '5.1' }))
})

test('generated modules run hit tests, value clamps, branches, timed cues and asset calls in LuaJIT', (t) => {
  const hud = makeContent(p, 'ui') as Ui
  hud.widgets.push(
    { ...newWidget('button', 'back', 40, 100), image: 'assets/back.png', border: 4 },
    newWidget('icon', 'front', 40, 100),
  )
  const records = makeContent(p, 'data') as GameData
  records.rows[0].image = 'assets/slime.png'
  records.rows[0].sound = 'assets/hit.wav'
  const dialogue = makeContent(p, 'story') as Story
  dialogue.pages[0].portrait = 'assets/slime.png'
  dialogue.pages[0].background = 'assets/forest.png'
  dialogue.pages[0].sound = 'assets/hit.wav'
  dialogue.pages[0].duration = 0.2
  const results = spawnSync('luajit', ['-'], {
    encoding: 'utf8',
    input: `
local taps, draws, depth = 0, 0, 0
local function noop() end
local font = {
  getWidth=function(_,s) return #s*8 end, getHeight=function() return 16 end,
  getLineHeight=function() return 1 end, getWrap=function(_,s) return #s*8,{s} end
}
love = {
  graphics={
    newFont=function() return font end,
    newQuad=function(x,y,w,h,sw,sh) assert(x+w<=sw and y+h<=sh and w>0 and h>0) return {x,y,w,h} end,
    newImage=function(path) return { setFilter=noop, getWidth=function() return 10 end, getHeight=function() return 20 end} end,
    draw=function() draws=draws+1 end, rectangle=noop, setColor=noop, setFont=noop,
    push=function() depth=depth+1 end,pop=function() depth=depth-1 end,print=noop,printf=noop
  },
  audio={newSource=function(path,kind) assert(kind=="static") return {stop=noop,play=function() taps=taps+1 end} end}
}
local hud=(function() ${contentLua(hud)} end)()
hud:load()
assert(hud:hit(40,100)=="front")
assert(hud:hit(96,110)=="back")
assert(hud:hit(216,110)==nil)
assert(hud:setValue("health",500) and hud.byId.health.value==100)
assert(hud:setValue("health",-1) and hud.byId.health.value==0)
hud:draw()
assert(draws==9 and hud.byId.back.parts[5].scaleX==84 and hud.byId.back.parts[9].x==172)
draws=0
local records=(function() ${contentLua(records)} end)()
records:load()
assert(records:get('slime').power==2 and not records:get('none'))
records:draw('slime',32,16)
records:play('slime')
assert(draws==1 and taps==1)
local story=(function() ${contentLua(dialogue)} end)()
story:load()
story:update(1)
story:draw()
assert(story.current.id=="start" and taps==2 and draws==3)
story:advance(4)
assert(story.current.id=="start")
story:advance(2)
assert(story.current.id=="home")
story:advance()
assert(story.current==nil)
story:start("forest")
assert(story.current.id=="forest")
local cut=(function() ${contentLua(makeContent(p, 'story', 'cutscene'))} end)()
cut:load()
cut:update(2.5)
assert(cut.current.id=="dawn")
cut:draw()
cut:update(3)
assert(cut.current==nil and depth==0)
`,
  })
  if ((results.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT is not installed')
  assert.equal(results.status, 0, results.stderr)
})
