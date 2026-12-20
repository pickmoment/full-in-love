import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { masterRules } from '../src/course/master/project.ts'
import { reels } from '../src/course/master/reels.ts'
import { catalogLua, makeCatalog, validateCatalog } from '../src/project/catalog.ts'
import { exercise } from '../src/course/exercise.ts'
import { substitute } from '../src/recipes/merge.ts'

const code = readFileSync('templates/master/reels.lua', 'utf8')
function run(rules: string, checks: string) {
  const input = `
package.path="templates/master/?.lua;"..package.path
local function expect(label,actual,wanted)
  assert(actual==wanted,label.." · "..tostring(actual).." / "..tostring(wanted))
end
local ui=setmetatable({},{__index=function() return function() end end})
love={graphics=ui}
package.preload["assets.catalog"]=function()
${catalogLua(makeCatalog('symbols'))}
end
local save=dofile("templates/master/save.lua")
local rules=(function()
${rules}
end)()
${checks}`
  return spawnSync('luajit', ['-'], { input, encoding: 'utf8', timeout: 9000 })
}

test('시작 릴에는 장비별로 표에 있는 심볼 여섯 칸씩을 지정한다', () => {
  const d = makeCatalog('symbols')
  validateCatalog(d)
  const kit = d.reels![0]
  kit[0][1] = 'unknown'
  assert.throws(() => validateCatalog(d), /시작 릴/)
  kit[0].splice(1, 1)
  assert.throws(() => validateCatalog(d), /시작 릴/)
})

test('심해 우체국 · 모든 단계의 초기 실패와 예시 통과, 최종 검사', (t) => {
  let source = masterRules('reels', code)
  let checks = ''
  for (const step of reels.lessons) {
    checks += '\ndo\n' + step.test + '\nend\n'
    const before = run(source, checks)
    if ((before.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
      return t.skip('LuaJIT unavailable')
    assert.equal(before.status, 1, step.fn + ' initial')
    const edit = exercise(source, step).edit
    assert.ok(edit)
    source = substitute(source, [edit])
    const after = run(source, checks)
    assert.equal(after.status, 0, step.fn + after.stderr)
  }
  const final = run(source, reels.finalTest)
  assert.equal(final.status, 0, final.stderr)
})

// 게임에서 표시한 피해량만 비교하는 조종사. RNG나 다음 상품은 미리 보지 않는다.
const pilot = `
local function press(s,key)
  rules.press(s,key,nil,nil,ui)
  if key=="space" then rules.update(s,1.5,ui) end
end
local function score(s)
  local p=rules.preview(s)
  if p.lethal then return 999+p.hp end
  return p.dealt-p.taken+0.5*p.recover
end
local function arrange(s,checkResume)
  for k=1,2 do
    if rules.preview(s).lethal then return end
    for i,r in ipairs(s.reels) do
      local tag=r[s.pos[i]].tag
      if not s.lock[i] and (tag=="blade" or tag=="wild" or tag=="pierce") then press(s,tostring(i)) end
    end
    local copy=checkResume and save.decode(save.encode(s))
    press(s,"r")
    if copy then
      press(copy,"r")
      expect("이어하기 난수",s.seed,copy.seed)
      for i=1,4 do expect("같은 회전",s.pos[i],copy.pos[i]) end
    end
  end
  while s.shifts>0 and not rules.preview(s).lethal do
    local best,col,dir=score(s)
    for i,r in ipairs(s.reels) do
      if i~=s.seal then
        local old=s.pos[i]
        for d=-1,1,2 do
          s.pos[i]=rules.wrap(old+d,#r)
          local n=score(s)
          if n>best then best,col,dir=n,i,d end
        end
        s.pos[i]=old
      end
    end
    if not col then break end
    if s.lock[col] then press(s,tostring(col)) end
    while s.selected~=col do press(s,"right") end
    press(s,dir==1 and "down" or "up")
  end
end
local function refit(s)
  if s.hp<=s.maxHp-15 then press(s,"h") end
  if s.gold>=10 and s.artifact then press(s,"a") end
  for k,row in ipairs(s.stock) do
    if row.tag=="blade" or row.tag=="pierce" or row.tag=="drain" or row.tag=="wild" then
      local col=1
      while col<4 and s.reels[col][1].id~=row.id do col=col+1 end
      for j=1,col-1 do press(s,"right") end
      press(s,tostring(k))
      break
    end
  end
end
`

test('심해 우체국 · 실제 릴에서 장비 3종의 9층 완주와 고정·부두·이어하기', (t) => {
  const result = run(
    code,
    pilot +
      `
for kit=1,3 do
  local wins=0
  for seed=1,20 do
    local s=rules.new(seed)
    rules.draw(s,ui)
    rules.press(s,"pointer",100+(kit-1)*198,150,ui)
    expect("장비 선택",s.kit,kit)
    press(s,"i") rules.draw(s,ui) press(s,"i")
    for turn=1,120 do
      rules.update(s,0.5,ui)
      if s.outcome then break end
      rules.draw(s,ui)
      if s.phase=="shop" then
        s=save.decode(save.encode(s))
        refit(s)
        press(s,"return")
      else
        arrange(s,true)
        local before=save.encode(s)
        local p=rules.preview(s)
        expect("예고 중 상태 보존",save.encode(s),before)
        press(s,"space")
        expect("실제 체력",s.hp,p.hp)
        expect("실제 장갑",s.armor,p.armor)
        expect("실제 봉인",s.seal,p.seal)
      end
    end
    assert(s.outcome,"턴 종료")
    if s.outcome=="win" then wins=wins+1 end
  end
  print(kit,wins)
  assert(wins>=1,"완주할 수 없는 장비 "..kit)
end
`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('심해 우체국 · 3·6·9층 대응, 독침과 마무리, 유물과 인장 연계', (t) => {
  const result = run(
    code,
    `
local function state(depth)
  local s=rules.new(585)
  rules.equip(s,1)
  s.floor,s.enemy,s.maximum=depth,999,999
  s.pos={1,3,4,5}
  return s
end
local c=state(3)
c.pos={1,3,4,1}
expect("장갑 예고",rules.preview(c).armor,22)
c.pos={1,1,1,3}
expect("잠수종 균열",rules.preview(c).armor,0)
rules.resolve(c,ui)
expect("장갑 취소",c.armor,0)
local band=state(6)
band.pos={1,1,1,1}
local hit=rules.preview(band).hit
band.pos[4]=3
expect("갑판으로 합주 차단",rules.preview(band).hit,hit-9)
local mail=state(9)
mail.pos={1,3,4,1}
local p=rules.preview(mail)
expect("봉인 예고",p.seal,2)
mail.pos={1,1,1,4}
expect("봉인 해제",rules.preview(mail).seal,0)
expect("추가타 차단",rules.preview(mail).hit,p.hit-10)
local s=state(2)
s.pos={1,1,1,1}
p=rules.preview(s)
expect("중독 포함",p.taken,8)
expect("독 2",p.poison,2)
s.enemy=1
expect("마무리",rules.preview(s).taken,0)
s.enemy=100
local r=s.reels[2][1]
rules.replace(s,2,1,r)
p=rules.preview(s)
expect("융합 단계",s.reels[2][1].level,1)
expect("융합의 연결 관통",p.pierce,2)
expect("배수",p.line[2].mult,2)
expect("위력",p.line[2].power,24)
expect("원본 보존",r.power,6)
s.relic[1]=true
s.pos[4]=3
p=rules.preview(s)
expect("석회 외투와 고래 종",p.resonance,3)
expect("방어와 유물",p.guard,10)
expect("연결과 공명",p.pierce,5)
`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})

test('심해 우체국 · 위험 항로 3종, 보상과 재추첨, 모든 유물 획득 후 부두', (t) => {
  const result = run(
    code,
    `
for hazard=1,3 do
  local s=rules.new(202)
  rules.equip(s,1)
  s.enemy,s.pos=1,{1,1,1,1}
  for i=1,6 do s.relic[i]=true end
  rules.resolve(s,ui)
  expect("품절 유물",s.artifact,nil)
  local gold=s.gold
  rules.shop(s,"a",ui)
  expect("재구매 방지",s.gold,gold)
  s.hazard=hazard
  local route=rules.route(s)
  rules.shop(s,"v",ui)
  rules.shop(s,"r",ui)
  expect("항로 보존",rules.route(s),route)
  assert(s.risk)
  local safe=save.decode(save.encode(s))
  rules.shop(safe,"v",ui)
  rules.shop(safe,"return",ui)
  rules.shop(s,"return",ui)
  if hazard==1 then expect("난류",s.enemy,math.ceil(safe.enemy*1.25))
  elseif hazard==2 then expect("기뢰",rules.preview(s).hit,rules.preview(safe).hit+4)
  else expect("암초",s.armor,20) end
  for _,state in ipairs({s,safe}) do
    state.enemy,state.pos=1,{1,1,1,1}
    rules.resolve(state,ui)
    assert(not state.risk and state.phase=="shop")
  end
  expect("추가 보상",s.gold-safe.gold,12)
  expect("희귀 인장",rules.rarity(s.stock[1]),"희귀")
  assert(s.stock[1].id~=s.stock[2].id and s.stock[2].id~=s.stock[3].id and s.stock[1].id~=s.stock[3].id)
end
`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})

test('심해 우체국 · 같은 시드에서 릴을 조정하고 부두를 이용하면 완주 확률이 높아져요', (t) => {
  const result = run(
    code,
    pilot +
      `
for kit=1,3 do
  local wins={0,0}
  for i=1,60 do
    for mode=1,2 do
      local s=rules.new(12347*i%1000000+1)
      press(s,tostring(kit))
      for turn=1,150 do
        if s.outcome then break end
        if s.phase=="shop" then
          if mode==2 then refit(s) end
          press(s,"return")
        else
          if mode==2 then arrange(s,false) end
          press(s,"space")
        end
      end
      assert(s.outcome,"항해 종료")
      if s.outcome=="win" then wins[mode]=wins[mode]+1 end
    end
  end
  print(kit,wins[1],wins[2])
  assert(wins[1]<wins[2],"조정과 부두의 효과")
end
`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('심해 우체국 · 연습과 도감은 실제 잠수 기록을 바꾸지 않고 빈 여백은 발동하지 않아요', (t) => {
  const result = run(
    code,
    `
local s=rules.new(3417)
local function tap(x,y)
  rules.press(s,"pointer",x,y,ui)
  rules.draw(s,ui)
end
tap(113,157)
rules.update(s,1,ui)
local seed,hp,pos=s.seed,s.hp,table.concat(s.pos,",")
tap(542,356)
tap(316,172)
assert(not s.cascade and not next(s.lock))
tap(292,319)
for i=1,3 do
  expect("도감",s.guide,i)
  tap(578,319)
end
tap(298,325)
assert(s.demo.lesson==1)
tap(85,160)
tap(75,324)
assert(s.demo.lesson==3 and s.demo.lock[1] and s.demo.spins==1)
tap(400,116)
local p=rules.preview(s.demo)
expect("종지기 네 칸",p.attack,69)
expect("연결",p.links,3)
tap(500,325)
rules.update(s,.31,ui)
assert(s.demo.cascade.count==3)
s=save.decode(save.encode(s))
rules.update(s,.65,ui)
assert(s.demo.lesson==5 and s.demo.selected==2)
tap(107,150)
expect("융합",s.demo.reels[2][1].power,12)
tap(326,290)
tap(571,20)
assert(not s.demo and not s.guide and s.seed==seed and s.hp==hp and s.turn==1 and table.concat(s.pos,",")==pos)
s.enemy=1
s.pos={1,1,1,1}
tap(516,320)
rules.update(s,.25,ui)
local copy=save.decode(save.encode(s))
rules.update(copy,1,ui)
tap(516,320)
expect("건너뛰기",s.phase,"shop")
assert(s.gold==copy.gold and s.seed==copy.seed and s.links==copy.links and s.cleared==1)
tap(481,354)
assert(s.phase=="shop")
tap(178,322)
assert(s.risk)
tap(512,324)
assert(s.floor==2 and s.risk and s.phase=="fight")
`,
  )
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stdout + result.stderr)
})
