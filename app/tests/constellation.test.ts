import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { constellation } from '../src/course/master/constellation.ts'
import { exercise } from '../src/course/exercise.ts'
import { substitute } from '../src/recipes/merge.ts'
import { catalogLua } from '../src/project/catalog.ts'

const original = readFileSync('templates/master/constellation.lua', 'utf8')
const steps = constellation.lessons
const setup = `
local function expect(label,actual,wanted)
  assert(actual==wanted,label.." · "..tostring(actual).." / "..tostring(wanted))
end
local ui=setmetatable({},{__index=function() return function() end end})
local saved={}
love={graphics=ui,filesystem={
  read=function(name) return saved[name] end,
  write=function(name,value) saved[name]=value return true end
}}
package.preload["assets.catalog"]=function()
${catalogLua({ kind: 'catalog', labels: constellation.labels, rows: constellation.rows })}
end
local save=dofile("templates/master/save.lua")
`

function run(source: string, checks: string) {
  return spawnSync('luajit', ['-'], {
    input: setup + '\nlocal rules=(function()\n' + source + '\nend)()\n' + checks,
    encoding: 'utf8',
    timeout: 6000,
  })
}

test('유리별 관측소 · 모든 실습의 초기 코드와 누적 풀이', (t) => {
  let starter = substitute(
    original,
    steps.map((step) => {
      const edit = exercise(original, { ...step, initial: step.code, code: step.initial }, true).edit
      assert.ok(edit, step.fn)
      return edit
    }),
  )
  let checks = ''
  for (const step of steps) {
    const edit = exercise(starter, step).edit
    assert.ok(edit, step.fn)
    checks += '\ndo\n' + step.test + '\nend\n'
    const before = run(starter, checks)
    if ((before.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
      return t.skip('LuaJIT unavailable')
    assert.notEqual(before.status, 0, step.fn + ' 초기 코드가 이미 통과함')
    starter = substitute(starter, [edit])
    const after = run(starter, checks)
    assert.equal(after.status, 0, step.fn + ' ' + after.stderr)
  }
  const final = run(starter, checks + constellation.finalTest)
  assert.equal(final.status, 0, final.stderr)
})

test('유리별 관측소 · 실제 손패로 아홉 밤 완주와 도감·공방 복원', (t) => {
  const result = run(
    original,
    `
local s=rules.new(47)
local function press(key,x,y)
  rules.press(s,key,x,y,ui)
  rules.update(s,1/60,ui)
  rules.draw(s,ui)
end
press("l") press("right") press("l")
press("h") expect("초기 심화 잠금",s.hard,false)
for night=1,9 do
  press("pointer",166,266)
  expect("밤 시작",s.phase,"play")
  for turn=1,4 do
    if s.phase~="play" or s.outcome then break end
    -- 손패를 고치지 않고 가능한 세 장 중 최고 점수의 한 줄을 고른다.
    local best,combination=-1,nil
    for a=1,#s.hand do
      for b=1,#s.hand do
        for c=1,#s.hand do
          if a~=b and a~=c and b~=c then
            s.pending[1],s.pending[2],s.pending[3]=a,b,c
            local value=rules.preview(s)
            if value>best then best,combination=value,{a,b,c} end
          end
        end
      end
    end
    press("backspace")
    for i,n in ipairs(combination) do
      press(tostring(n))
      press("pointer",40+58*(i-1),68)
    end
    local copy=save.decode(save.encode(s))
    expect("미리보기 복원",rules.preview(copy),best)
    s=copy
    press("space")
    while s.show do rules.update(s,0.1,ui) end
  end
  if night<9 then
    expect("공방 입장 "..night,s.phase,"shop")
    local first=s.offers[1]
    s=save.decode(save.encode(s))
    expect("상품 유지",s.offers[1],first)
    if #s.lenses<3 then press("1") end
    press("return")
  end
end
expect("완주",s.outcome,"win")
s=rules.new(47,rules.total(s))
press("h") expect("심화 해금",s.hard,true)
expect("도감 유지",next(s.seen)~=nil,true)
`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})

test('유리별 관측소 · 배율 실험, 렌즈 순서와 재발동, 연출 도중 복원과 건너뛰기', (t) => {
  const result = run(
    original,
    `
local s=rules.new(47)
local function press(key,x,y)
  rules.press(s,key,x,y,ui)
  rules.update(s,1/60,ui)
  rules.draw(s,ui)
end
local events={}
function ui.cue(key,step)
  if key=="multiply" then table.insert(events,step) end
end
local originalSeed=s.seed
press("pointer",310,329)
expect("18 × 10 × 10 × 3 × 10",rules.preview(s.lab),54000)
press("r") expect("계단 재발동",rules.preview(s.lab),16200)
press("r") expect("초신성부터 적용",rules.preview(s.lab),540)
press("r") press("z") expect("재발동 끄기",rules.preview(s.lab),5400)
press("z") press("space")
for i=1,180 do
  if i==35 then s=save.decode(save.encode(s)) end
  rules.update(s,1/60,ui) rules.draw(s,ui)
end
expect("연출 완료",s.lab.show,nil)
expect("배율 순서",table.concat(events,","),"3,4,5,6")
press("f")
expect("연습 종료",s.lab,nil)
expect("원래 시드",s.seed,originalSeed)
expect("공짜 점수 없음",s.total,0)
press("1")
local function setup()
  for i=1,3 do s.hand[i].color,s.hand[i].n=1,i+1 rules.stage(s,i) end
end
setup()
press("space")
expect("계산 중",s.total,0)
press("1")
s=save.decode(save.encode(s))
press("space")
expect("한 번만 획득",s.score,18)
expect("한 번만 차감",s.left,3)
press("space")
expect("빈칸 무시",s.score,18)
setup()
press("space")
for i=1,120 do rules.update(s,1/60,ui) end
expect("공방",s.phase,"shop")
expect("누적",s.total,36)
local n,after=rules.compare(s,{tag="orbit",power=10})
expect("직전 한 줄",n,18) expect("황금 궤도",after,180)
local rows=require("assets.catalog").rows
s.lenses={rows[1],rows[2],rows[18]}
local current,replaced=rules.compare(s,rows[22])
expect("장착 중",current,132)
expect("첫 렌즈 판매 후",replaced,1080)
expect("미리보기 보존",s.lenses[1].id,"after")
`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})
