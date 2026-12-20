import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { arena } from '../src/course/master/arena.ts'
import { exercise } from '../src/course/exercise.ts'
import { substitute } from '../src/recipes/merge.ts'
import { luaValue } from '../src/project/kit-utils.ts'

const source = readFileSync('templates/master/arena.lua', 'utf8')
const starter = substitute(
  source,
  arena.lessons.map((l) => {
    const result = exercise(source, { ...l, code: l.initial }, true)
    assert.ok(result.edit)
    return result.edit
  }),
)

function run(code: string, checks: string) {
  const input = `
love={keyboard={isDown=function() return false end},graphics=setmetatable({},{__index=function()return function()end end})}
local ui=setmetatable({},{__index=function()return function()end end})
package.preload["assets.catalog"]=function() return {rows=${luaValue(arena.rows)}} end
local rules=(function()
${code}
end)()
local function expect(l,a,b)
  if type(a)=="number" and type(b)=="number" and math.abs(a-b)<1e-5 then return end
  assert(a==b,l.." "..tostring(a).." ~= "..tostring(b))
end
${checks}`
  return spawnSync('luajit', ['-'], { input, encoding: 'utf8', timeout: 12000 })
}
test('구름밭의 피뢰사 · 단계별로 풀이를 반영하면 다음 과제만 열린다', (t) => {
  let code = starter
  for (const lesson of arena.lessons) {
    const edit = exercise(code, lesson).edit
    assert.ok(edit, lesson.title)
    const result = run(
      code,
      'local ok=pcall(function() ' + lesson.test + ' end) assert(not ok,"이미 통과한 단계")',
    )
    if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
      return t.skip('LuaJIT unavailable')
    assert.equal(result.status, 0, lesson.title + ' ' + result.stderr)
    code = substitute(code, [edit])
  }
  const result = run(
    code,
    arena.lessons.map((l) => 'do ' + l.test + ' end').join('\n') + '\n' + arena.finalTest,
  )
  assert.equal(result.status, 0, result.stderr)
})
test('구름밭의 피뢰사 · 장비 선택, 저장 복원과 두 전장의 보스전', (t) => {
  const result = run(
    source,
    `
local save=dofile("templates/master/save.lua")
for map=1,2 do
 local s=rules.new(1,1000)
 if map==2 then rules.press(s,"tab",nil,nil,ui) end
 rules.draw(s,ui)
 rules.press(s,"return",nil,nil,ui)
 local priority={1,7,4,10,5,14,8,11,6,9,2,3,12,13,21}
 local route=map==1 and {{750,175},{330,175},{330,425},{750,425}} or {{540,175},{750,175},{330,175},{155,175},{155,425},{330,425},{750,425},{930,425},{930,175}}
 local goal=1
 for frame=1,6800 do
   if s.phase=="choice" then
     local pos,rank=1,999
     for i,id in ipairs(s.choices) do
       if id>14 and id<21 then pos=i break end
       for j,v in ipairs(priority) do if v==id and j<rank then rank,pos=j,i end end
     end
     rules.draw(s,ui)
     rules.press(s,tostring(pos),nil,nil,ui)
   end
   if frame%100==0 then
     rules.draw(s,ui)
     s=save.decode(save.encode(s))
   end
   if s.phase=="field" then
     local point=route[goal]
     if math.abs(s.x-point[1])+math.abs(s.y-point[2])<10 then goal=goal%#route+1 point=route[goal] end
     rules.drag(s,point[1]-s.cx,math.max(41,math.min(315,point[2]-s.cy+40)),ui)
   end
   rules.update(s,0.1,ui)
   if s.outcome then break end
 end
 print(map,s.outcome,s.time,s.level,s.links,s.kills,s.hp,table.concat(s.ranks," "),table.concat(s.traits," "))
 expect("승리",s.outcome,"win")
end`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('피뢰사 · 첫 교전, 낙뢰 도중의 저장과 재개, 조각 흡수와 다음 무리', (t) => {
  const result = run(
    source,
    `
local save=dofile("templates/master/save.lua")
local seen={}
function ui.cue(name,step)
  assert(step>=1 and step<=8)
  seen[name]=(seen[name] or 0)+1
end
for seed=1,12 do
  seen={}
  local s=rules.new(seed,0)
  rules.press(s,"return",nil,nil,ui)
  local resumed=false
  for i=1,300 do
    rules.update(s,1/60,ui)
    if i==1 then assert(#s.enemies>=14) end
    if s.surge>0 and s.surge<6 and not resumed then
      assert(s.pull>0 and s.volts==0 and s.peak>=6)
      assert(#s.effects>0)
      local old=s
      rules.draw(s,ui)
      s=save.decode(save.encode(s))
      expect("낙뢰 횟수",s.surge,old.surge)
      expect("연쇄",s.chain,old.chain)
      rules.press(s,"v",nil,nil,ui)
      expect("약한 연출",s.calm,true)
      resumed=true
    end
    if s.phase=="choice" then break end
  end
  assert(resumed and seen.thunder==1 and seen.gem and seen.level and seen.kill)
  assert(s.level>=2 and s.surge==0 and s.peak>=10)
  local count=s.counter
  while s.time<4 do
    if s.phase=="choice" then rules.press(s,"1",nil,nil,ui) end
    rules.update(s,1/60,ui)
  end
  assert(s.counter>=count+8)
  rules.press(s,"pointer",600,330,ui)
  expect("터치로 강한 연출",s.calm,false)
end`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stdout + result.stderr)
})
