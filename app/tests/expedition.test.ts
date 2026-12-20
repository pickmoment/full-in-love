import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { expedition } from '../src/course/master/expedition.ts'
import { exercise } from '../src/course/exercise.ts'
import { substitute } from '../src/recipes/merge.ts'
import { luaValue } from '../src/project/kit-utils.ts'

const source = readFileSync('templates/master/expedition.lua', 'utf8')
const inputs = expedition.lessons.map((step) => {
  const edit = exercise(source, { ...step, initial: step.code, code: step.initial }).edit
  assert.ok(edit, step.fn)
  return edit
})
const starter = substitute(source, inputs)
const harness = `
package.path="templates/master/?.lua;"..package.path
package.preload["assets.catalog"]=function() return {rows=${luaValue(expedition.rows)}} end
local save=dofile("templates/master/save.lua")
local function noop() end
love={graphics=setmetatable({}, {__index=function() return noop end})}
local ui={cue=noop,impact=noop,reward=noop,box=noop,text=noop,sprite=noop,prop=noop}
local function expect(label,a,b) assert(a==b,label..": "..tostring(a).." ~= "..tostring(b)) end
`

function check(lua: string, t: { skip: (s: string) => void }) {
  const result = spawnSync('luajit', ['-'], { encoding: 'utf8', input: harness + lua, timeout: 10000 })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr + '\n' + result.stdout)
}

test('해류를 건너는 정원 · 연습판부터 한 과제씩 적용하고 누적 검사', (t) => {
  let code = starter
  const scripts: string[] = []
  for (let i = 0; i <= expedition.lessons.length; i++) {
    const current = expedition.lessons[i]
    scripts.push(`do
      local rules=(function()
      ${code}
      end)()
      local s=rules.new(42)
      rules.draw(s,ui)
      rules.press(s,"1",nil,nil,ui)
      rules.draw(s,ui)
      rules.press(s,"e",nil,nil,ui)
      ${expedition.lessons
        .slice(0, i)
        .map((step) => 'do ' + step.test + ' end')
        .join('\n')}
      ${current ? 'assert(not pcall(function() ' + current.test + ' end), "' + current.fn + '")' : expedition.finalTest}
    end`)
    if (!current) break
    const edit = exercise(code, current).edit
    assert.ok(edit, current.fn)
    code = substitute(code, [edit])
  }
  check(scripts.join('\n'), t)
})

test('해류를 건너는 정원 · 직접 입력으로 세 해역 완주, 항해 도중 재개 및 빈 에셋 처리', (t) => {
  check(
    `
 local rules=dofile("templates/master/expedition.lua")
 local visits={}
 local victories,losses=0,0
 for seed=1,12 do
   local s=rules.new(seed)
   local actions=0
   local function press(key)
     rules.press(s,tostring(key),nil,nil,ui)
     actions=actions+1
     assert(actions<600,"terminating run")
     rules.update(s,0.1,ui)
     if not s.outcome then rules.draw(s,ui) end
   end
   while not s.outcome do
     visits[s.phase]=true
     if s.phase=="map" then
       press(seed%2==1 and 1 or 2)
     elseif s.phase=="fight" then
       if actions%3==0 then s=save.decode(save.encode(s)) end
       assert(#s.hand+#s.pile+#s.discard==#s.deck)
       local first
       for i,c in ipairs(s.hand) do
         if s.plays<12 and rules.price(c,s.tide)<=s.mana and (not first or c.tag=="thorn") then first=i end
       end
       press(first or "e")
     elseif s.phase=="reward" then
       local pick=1
       for i,c in ipairs(s.stock) do
         if c.tag=="root" or c.tag=="wave" or c.tag=="sap" then pick=i break end
       end
       press(seed%3==0 and 4 or pick)
     elseif s.phase=="shop" then press(4)
     elseif s.phase=="event" then press(2)
     elseif s.phase=="rest" then press(1)
     else error(s.phase) end
   end
   if s.outcome=="win" then victories=victories+1 assert(#s.history==15) else losses=losses+1 end
 end
 for _,phase in ipairs({"map","fight","event","shop","rest","reward"}) do assert(visits[phase], phase) end
 assert(victories>0 and losses>0,"세 해역 완주와 패배")
 package.loaded["assets.catalog"]={rows={}}
 local empty=dofile("templates/master/expedition.lua")
 local e=empty.new(33)
 empty.press(e,"1",nil,nil,ui)
 e.foe.poison=e.foe.hp
 empty.press(e,"e",nil,nil,ui)
 expect("빈 표",#e.stock,0)
 empty.press(e,"4",nil,nil,ui)
 expect("생략",e.phase,"map")
 `,
    t,
  )
})

test('해류를 건너는 정원 · 같은 항해의 두 첫 조우와 보상이 다르고 지도를 봐도 난수는 보존돼요', (t) => {
  check(
    `
 local rules=dofile("templates/master/expedition.lua")
 local paths={}
 for seed=1,64 do
   local a,b=rules.new(seed),rules.new(seed)
   local first,second=rules.route(a,1),rules.route(a,2)
   assert(first~=second)
   expect("미리보기 난수",a.seed,b.seed)
   local path=""
   for i=2,4 do
     expect("지도 재현",a.chart[i][1],b.chart[i][1])
     path=path..a.chart[i][1]
   end
   paths[path]=true
   rules.press(a,"1",nil,nil,ui)
   rules.press(b,"2",nil,nil,ui)
   expect("위쪽 조우",a.foe.name,first)
   expect("아래쪽 조우",b.foe.name,second)
   expect("위쪽 방어",a.guard,5)
   expect("아래쪽 방어",b.guard,0)
   expect("물길 변경",b.buds,1)
   for _,s in ipairs({a,b}) do
     s.foe.poison=s.foe.hp
     rules.press(s,"e",nil,nil,ui)
   end
   expect("아래쪽 추가 보상",b.gold-a.gold,7)
 end
 assert(next(paths,next(paths)),"시드별 항로 변화")
 `,
    t,
  )
})

test('해류를 건너는 정원 · 중독, 약화, 방어, 부식과 흡혈을 반영한 예상 피해가 실제 턴과 같아요', (t) => {
  check(
    `
 local rules=dofile("templates/master/expedition.lua")
 for _,action in ipairs({"hit","burst","rot","drain","shell","swell"}) do
   for _,guard in ipairs({0,5,40}) do
     for _,hp in ipairs({1,7,58}) do
       for _,rot in ipairs({0,2}) do
         local s=rules.new(17)
         rules.press(s,"1",nil,nil,ui)
         local f=s.foe
         s.guard,s.rot,s.hp=guard,rot,hp
         f.pattern,f.poison,f.hp,f.weak={action},3,20,1
         local original=s.seed
         local p=rules.preview(s)
         expect("미리보기 난수",s.seed,original)
         expect("미리보기 체력",s.hp,hp)
         expect("미리보기 중독",f.poison,3)
         local direct=math.min(hp,math.max(0,p.hit-guard))
         expect("부식",p.rot,(action=="rot" or rot>0) and math.min(hp-direct,2) or 0)
         expect("흡혈",p.drain,action=="drain" and direct or 0)
         rules.press(s,"e",nil,nil,ui)
         expect("예상 손실 "..action,hp-s.hp,p.lost)
         expect("적 체력",f.hp,20-p.poison+p.drain)
       end
     end
   end
 end
 local s=rules.new(17)
 rules.press(s,"2",nil,nil,ui)
 s.hp,s.rot,s.foe.poison=1,2,s.foe.hp
 local p=rules.preview(s)
 assert(p.lethal and p.lost==0 and p.hit==0 and p.rot==0)
 rules.press(s,"e",nil,nil,ui)
 expect("중독으로 끝난 턴",s.hp,1)
 expect("보상",s.phase,"reward")
 `,
    t,
  )
})

test('해류를 건너는 정원 · 수문장 3종의 강타와 갑각을 카드 조합으로 막아요', (t) => {
  check(
    `
 local rules=dofile("templates/master/expedition.lua")
 local function boss(sea,turn)
   local s=rules.new(9)
   s.sea,s.chart,s.step=sea,rules.chart(sea),5
   rules.press(s,"1",nil,nil,ui)
   s.turn=turn
   assert(rules.preview(s).warning)
   return s
 end
 local whale=boss(1,2)
 local hit=rules.preview(whale).hit
 rules.resolve(whale,{tag="shell",power=8})
 expect("닻 차단",rules.preview(whale).hit,hit-8)
 local coral=boss(2,1)
 expect("단단한 산호",rules.preview(coral).value,19)
 rules.resolve(coral,{tag="root",power=5})
 expect("약화 균열",rules.preview(coral).value,4)
 rules.resolve(coral,{tag="venom",power=5})
 expect("약화와 중독",coral.foe.poison,8)
 coral.foe.weak=0
 expect("중독 균열",rules.preview(coral).value,4)
 expect("중독과 뿌리",rules.strike(coral,{tag="root",power=5}),9)
 rules.press(coral,"e",nil,nil,ui)
 expect("실제 갑각",coral.foe.guard,4)
 local heart=boss(3,3)
 local burst=rules.preview(heart).hit
 rules.resolve(heart,{tag="wave",power=7})
 rules.resolve(heart,{tag="venom",power=3})
 expect("17 피해",rules.preview(heart).hit,burst)
 rules.resolve(heart,{tag="venom",power=1})
 expect("18 피해",rules.preview(heart).hit,burst-12)
 local p=rules.preview(heart)
 local hp=heart.hp
 rules.press(heart,"e",nil,nil,ui)
 expect("실제 폭발",hp-heart.hp,p.lost)
 expect("다음 턴 기준",heart.turnHp,heart.foe.hp)
 `,
    t,
  )
})

test('해류를 건너는 정원 · 지도 터치 범위와 연습 중 저장, 도움말, 유물 열람을 검증해요', (t) => {
  check(
    `
 local rules=dofile("templates/master/expedition.lua")
 local s=rules.new(31)
 local function input(k,x,y)
   rules.press(s,k,x,y,ui)
   rules.draw(s,ui)
 end
 local function tap(x,y) input("pointer",x,y) end
 for step=1,5 do
   s.step=step
   for k=1,5 do
     if k~=step then
       tap(104+(k-1)*116,138)
       tap(104+(k-1)*116,220)
       assert(s.phase=="map" and s.step==step and not next(s.history))
     end
   end
 end
 s.step=1
 tap(120,224)
 assert(s.phase=="fight" and s.lane==2)
 local seed,hp,foe,hand=s.seed,s.hp,s.foe.hp,#s.hand
 tap(480,19)
 for i=1,4 do
   expect("규칙 페이지",s.help,i)
   input("e")
   tap(538,313)
 end
 tap(241,314)
 assert(s.demo and s.demo.practice==1)
 input("e")
 assert(s.demo.practice==1)
 tap(110,242)
 assert(s.demo.guard==6 and rules.preview(s.demo).lost==1)
 tap(266,242)
 assert(s.demo.foe.hp==14 and s.demo.mana==1)
 s=save.decode(save.encode(s))
 tap(312,242)
 assert(s.demo.buds==3)
 tap(269,242)
 assert(s.demo.mana==0 and s.demo.foe.hp==7)
 tap(550,325)
 assert(s.demo.turn==2 and s.demo.hp==57 and s.demo.mana==4 and s.demo.buds==0)
 tap(114,226)
 assert(s.demo.practice==7 and s.demo.foe.hp==0)
 tap(320,280)
 assert(not s.demo and s.help==1)
 input("h")
 input("d")
 input("r")
 assert(s.book=="relic")
 input("1")
 input("e")
 input("d")
 assert(not s.book and not s.help and s.hp==hp and s.foe.hp==foe and #s.hand==hand and s.seed==seed and s.turn==1)
 for _,result in ipairs({"win","lose"}) do
   s.outcome=result
   rules.result(s,ui,0,100)
 end
 `,
    t,
  )
})

test('해류를 건너는 정원 · 같은 항로에서 카드 보상 선택이 완주에 영향을 줘요', (t) => {
  check(
    `
 local rules=dofile("templates/master/expedition.lua")
 local scores={thorn=40,wave=48,root=44,sap=45,shell=25,reef=20,bloom=22,fan=38,venom=41,pearl=24,bud=23,rain=39}
 local attack={wave=true,thorn=true,root=true,sap=true}
 local function choose(s,policy)
   if s.phase=="fight" then
     local best,rank="e",-1
     for i,c in ipairs(s.hand) do
       local price=rules.price(c,s.tide)
       if price<=s.mana and s.plays<12 then
         local score=scores[c.tag]+c.power+(price==0 and 100 or 0)
         if score>rank then best,rank=i,score end
       end
     end
     return best
   elseif s.phase=="reward" then
     if policy=="first" then return 1 end
     if policy=="attack" then
       for i,c in ipairs(s.stock) do if attack[c.tag] then return i end end
     end
     return 4
   elseif s.phase=="shop" then return 4
   elseif s.phase=="event" then return 2
   else return 1 end -- 위쪽 항로 고정, 온실에서는 회복
 end
 local wins={skip=0,first=0,attack=0}
 for i=1,200 do
   for policy in pairs(wins) do
     local s=rules.new(i*12347)
     for move=1,900 do
       rules.press(s,tostring(choose(s,policy)),nil,nil,ui)
       rules.update(s,.1,ui)
       if s.outcome then break end
     end
     assert(s.outcome,"항해가 끝나지 않음")
     if s.outcome=="win" then wins[policy]=wins[policy]+1 end
   end
 end
 assert(wins.skip<wins.first and wins.first<wins.attack,
   "보상 생략 / 첫 보상 / 공격 우선 완주 수: "..wins.skip.."/"..wins.first.."/"..wins.attack)
 `,
    t,
  )
})
