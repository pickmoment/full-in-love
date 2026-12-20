import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { constellation } from '../src/course/master/constellation.ts'
import { catalogLua } from '../src/project/catalog.ts'

const setup = `
local guide=dofile("templates/master/guide.lua")
local save=dofile("templates/master/save.lua")
package.loaded.guide=guide
package.preload["assets.catalog"]=function()
${catalogLua({ kind: 'catalog', labels: constellation.labels, rows: constellation.rows })}
end
local text,board,lights
local ui={
  text=function(value,x,y,w,align,size)
    assert(x>=0 and y>=0 and x+w<=640 and y+size<=360)
    text[#text+1]=tostring(value)
  end,
  box=function(x,y,w,h) assert(x>=0 and y>=0 and x+w<=640 and y+h<=360) end,
  reward=function() end
}
love={graphics={}}
local game=dofile("templates/master/constellation.lua")
local s={phase="shop",seed=321,money=47,score=153,clock=.4,lenses={{id="binary"}},hand={{n=4,color=3}}}
local function draw()
  text,board,lights={},nil,nil
  guide.draw(s,ui,game,function() end,function(b,api,clear) board,lights=b,clear end)
  return table.concat(text," ")
end
local function press(key,x,y)
  guide.press(s,key,x,y,ui,game)
  if s.guide then return draw() end
end
local function tap(x,y) return press("pointer",x,y) end
local function checkGame()
  assert(not s.guide and s.phase=="shop" and s.seed==321 and s.money==47 and s.score==153)
  assert(s.lenses[1].id=="binary" and s.hand[1].n==4)
end
guide.open(s)
draw()
`
const scenarios = {
  '세 장의 한 줄, 십자와 렌즈의 점수가 게임 규칙과 일치한다': `
local function score(expected,order)
  board.turn,board.left,board.lenses=0,4,order or {}
  local actual,clear=game.preview(board)
  assert(actual==expected,actual.." / "..expected)
  for i=1,9 do assert(clear[i]==lights[i]) end
end
assert(press("space"):find("먼저"))
press("right")
assert(press("return"):find("이번에는"))
assert(s.guide.count==0)
press("return")
s=save.decode(save.encode(s))
assert(s.guide.count==1 and s.guide.cursor==5)
press("return")
assert(press("return"):find("18점"))
score(18)
press("space")
assert(press("return"):find("43점"))
score(43)
local add={tag="add",power=4}
local twice={tag="mono",power=2}
assert(press("space"):find("44점"))
score(44,{add,twice})
assert(press("space"):find("먼저 R"))
assert(press("r"):find("=  40점"))
score(40,{twice,add})
assert(press("r"):find("=  44점"))
s=save.decode(save.encode(s))
assert(press("space"):find("의뢰"))
press("space")
checkGame()
`,
  '터치만으로 연습을 마치고 실전의 덱과 점수를 유지한다': `
assert(tap(360,263):find("금색 테두리"))
assert(tap(105,72):find("이번에는"))
for i=1,3 do
  tap(43+65*(i-1),250)
  tap(47+58*(i-1),130)
end
assert(s.guide.count==3)
tap(520,294)
assert(s.guide.page==2)
tap(105,130)
tap(520,294)
assert(s.guide.page==3)
tap(250,321)
assert(s.guide.reverse)
tap(490,321)
assert(s.guide.page==4)
tap(490,321)
checkGame()
`,
  '미완성 수업에서도 이전 단계와 닫기, 재시작이 동작한다': `
game={}
tap(520,294)
assert(s.guide.count==1)
tap(520,242)
assert(s.guide.count==0)
press("return") press("return") press("return") press("space")
assert(s.guide.page==2)
press("backspace")
assert(s.guide.page==1)
press("g")
checkGame()
guide.open(s)
assert(s.guide.page==1)
tap(566,20)
checkGame()
`,
}
for (const [name, scenario] of Object.entries(scenarios)) {
  test('유리별 관측소 연습 · ' + name, (t) => {
    const result = spawnSync('luajit', ['-'], { input: setup + scenario, encoding: 'utf8' })
    if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
      return t.skip('LuaJIT unavailable')
    assert.equal(result.status, 0, result.stderr)
  })
}
