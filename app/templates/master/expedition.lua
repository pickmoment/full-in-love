-- 해류를 건너는 정원 · 지도를 건너며 식물을 심고 세 바다의 물길을 엽니다.
local game = {}
local fx=require("ocean_fx")
local rows = require("assets.catalog").rows
local seas = {"안개 만", "산호 절벽", "별의 해구"}
local nodes = {fight="조우", elite="정예", rest="온실", shop="시장", event="표류물", boss="수문장"}
local marks = {fight="전투", elite="위험", rest="정비", shop="교역", event="선택", boss="결전"}
local relics = {
  {"푸른 뿔", "매 전투에 방어 5를 안고 진입"},
  {"금빛 씨", "전투 승리 시 조개 7 추가"},
  {"이끼 상자", "매 턴에 방어 2 획득"},
  {"꽃 산호", "전투 승리 시 체력 4 회복"},
  {"물개 인장", "첫 턴에 행동력 1 추가"},
  {"달 항아리", "항로를 바꾸면 꽃눈 1 추가"},
}
local plants = {
  thorn={"가시", "공격"}, shell={"잎", "방어"}, venom={"독", "중독"},
  wave={"쌍파", "두 번 공격"}, root={"뿌리", "공격 + 약화"}, sap={"수액", "공격 + 흡혈"},
  fan={"부채", "방어 + 뽑기"}, rain={"비", "뽑기"}, bud={"꽃눈", "꽃눈 획득"},
  reef={"산호", "공격 + 방어만큼"}, bloom={"만개", "공격 + 꽃눈×4"}, pearl={"진주", "회복"},
}
local green = {shell=true,fan=true,rain=true,bud=true,pearl=true}
local enemies = {
  {{"바늘치","hit hit shell burst"},{"유리새우","shell hit rot hit"},{"검은 가오리","hit swell burst"},
   {"삼지창게","shell burst rot hit"},{"닻을 문 고래","swell burst hit shell rot burst"}},
  {{"톱날조개","rot hit burst"},{"해파리 떼","hit drain shell"},{"은빛 뱀장어","swell burst hit"},
   {"검붉은 문어","rot drain burst shell"},{"뒤집힌 산호섬","shell rot burst shell drain hit"}},
  {{"송곳 오징어","hit rot drain"},{"먹물 고둥","shell burst rot"},{"바위 상어","swell hit burst"},
   {"용암거북","shell drain swell burst"},{"검은 샘의 심장","rot swell burst drain hit shell"}},
}

-- 난수의 현재 위치도 저장해 이어하기에서 같은 덱과 보상이 나옵니다.
local function roll(s,n)
  s.seed = (s.seed * 48271) % 2147483647
  return s.seed % n + 1
end

local function shuffle(s,pile)
  for i=#pile,2,-1 do
    local j=roll(s,i)
    pile[i],pile[j]=pile[j],pile[i]
  end
  return pile
end

local function card(row)
  local tag = plants[row.tag] and row.tag or "thorn"
  return {name=row.name,tag=tag,power=row.power,cost=row.cost,weight=row.weight,level=0}
end

local function starter(tag,name,power)
  for _,row in ipairs(rows) do if row.tag==tag then return card(row) end end
  return card({name=name,tag=tag,cost=1,power=power,weight=1})
end

local function heal(s,n)
  s.hp=math.min(s.maxHp,s.hp+n)
end

-- 수업 1~4 · 항로와 카드 묶음
function game.chart(sea)
  local stops={{"fight","fight"},{"event","fight"},{"elite","shop"},{"rest","event"},{"boss","boss"}}
  if sea==2 then stops[2],stops[3]={"shop","elite"},{"fight","event"} end
  if sea==3 then stops[2],stops[3]={"elite","fight"},{"event","shop"} end
  return stops
end

-- 기본 지도의 만남은 유지하고, 항해마다 중간 세 구간의 위아래 배치를 바꿉니다.
function game.layout(s)
  local chart=game.chart(s.sea)
  for i=2,4 do
    local pair=chart[i]
    if roll(s,2)==2 then pair[1],pair[2]=pair[2],pair[1] end
  end
  return chart
end

-- 표시하는 적과 실제 조우가 일치하도록 지도를 볼 때는 난수를 소비하지 않습니다.
function game.route(s,lane)
  local index=(s.seed+lane-1)%3+1
  return enemies[s.sea][index][1],lane==1 and "첫 턴 방어 +5" or "승리 조개 +7",index
end

function game.cross(s,lane)
  local switched=s.lane~=lane
  s.lane=lane
  if switched then s.buds=math.min(6,s.buds+(s.relics[6] and 2 or 1)) end
  return switched
end

function game.drawOne(s)
  if #s.hand>=6 then return false end
  if #s.pile==0 then
    s.pile=shuffle(s,s.discard)
    s.discard={}
  end
  if #s.pile==0 then return false end
  table.insert(s.hand,table.remove(s.pile))
  return true
end

function game.energy(s)
  local n=3
  if s.turn==1 and s.relics[5] then n=n+1 end
  if s.buds>=3 then s.buds=s.buds-3 n=n+1 end
  return n
end

-- 수업 5~10 · 피해, 조류와 상태 효과
function game.price(c,tide)
  local same=(green[c.tag] and "leaf" or "thorn")==tide
  return math.max(0,c.cost-(same and 1 or 0))
end

function game.absorb(unit,n)
  local blocked=math.min(unit.guard,n)
  unit.guard=unit.guard-blocked
  local lost=math.min(unit.hp,n-blocked)
  unit.hp=unit.hp-lost
  return lost
end

function game.forecast(foe,turn)
  local action=foe.pattern[(turn-1)%#foe.pattern+1]
  local hit=foe.strength
  if action=="burst" then hit=hit+5 end
  if action=="shell" or action=="swell" then hit=0 end
  if foe.weak>0 then hit=math.floor(hit*0.6) end
  return action,hit
end

function game.poison(foe)
  foe.hp=math.max(0,foe.hp-foe.poison)
  foe.poison=math.max(0,foe.poison-1)
end

function game.strike(s,c)
  local n=c.power
  if c.tag=="reef" then n=n+s.guard end
  if c.tag=="bloom" then n=n+4*s.buds s.buds=0 end
  if c.tag=="root" and (s.foe.poison or 0)>0 then n=n+4 end
  local lost=game.absorb(s.foe,n)
  if c.tag=="wave" then lost=lost+game.absorb(s.foe,n) end
  if c.tag=="sap" then heal(s,math.ceil(lost/2)) end
  if c.tag=="root" then s.foe.weak=2 end
  return lost
end

function game.resolve(s,c)
  local tag,n=c.tag,c.power
  if tag=="shell" or tag=="fan" then
    s.guard=s.guard+n
    if tag=="fan" then game.drawOne(s) end
  elseif tag=="venom" then s.foe.poison=s.foe.poison+n+((s.foe.weak or 0)>0 and 3 or 0)
  elseif tag=="pearl" then heal(s,n)
  elseif tag=="bud" then s.buds=math.min(6,s.buds+n)
  elseif tag=="rain" then
    for i=1,math.min(6,n) do if not game.drawOne(s) then break end end
  else game.strike(s,c) end
end

-- 수업 11~15 · 보상과 다음 항해
function game.pick(pool,ticket)
  for i,c in ipairs(pool) do
    ticket=ticket-c.weight
    if ticket<=0 then return i end
  end
  return nil
end

function game.improve(c)
  if c.level>=2 then return false end
  c.level=c.level+1
  c.power=c.power+((c.tag=="rain" or c.tag=="bud") and 1 or 3)
  return true
end

function game.pay(s,price)
  if price<0 or s.gold<price then return false end
  s.gold=s.gold-price
  return true
end

function game.advance(s)
  if s.step==5 then
    if s.sea==3 then s.outcome="win" return end
    s.sea,s.step=s.sea+1,1
    s.chart=game.layout and game.layout(s) or game.chart(s.sea)
    heal(s,12)
  else s.step=s.step+1 end
  s.phase="map"
end

function game.total(s)
  return s.wins*100+s.elites*60+s.gold+math.max(0,s.hp)+(s.outcome=="win" and 500 or 0)
end

local function offers(s)
  local pool,out={},{}
  for _,row in ipairs(rows) do
    if row.weight>0 then pool[#pool+1]=card(row) end
  end
  for k=1,math.min(#pool,3) do
    local sum=0
    for _,c in ipairs(pool) do sum=sum+c.weight end
    local i=game.pick(pool,roll(s,sum))
    if not i then break end
    out[#out+1]=table.remove(pool,i)
  end
  return out
end

local function availableRelic(s)
  local bag={}
  for i=1,#relics do if not s.relics[i] then bag[#bag+1]=i end end
  if #bag>0 then return bag[roll(s,#bag)] end
end

function game.new(seed)
  local s={seed=math.max(1,math.floor(seed or 1)%2147483647),hp=58,maxHp=58,guard=0,gold=22,
    deck={},relics={},lane=1,step=1,sea=1,phase="map",wins=0,elites=0,
    turn=0,buds=0,time=0,flash=0,note="",age=0,history={}}
  s.chart=game.layout(s)
  for i=1,5 do s.deck[#s.deck+1]=starter("thorn","바늘잎",7) end
  for i=1,4 do s.deck[#s.deck+1]=starter("shell","연잎",6) end
  s.deck[#s.deck+1]=starter("bud","새순",2)
  return s
end

local function notice(s,text)
  s.note,s.age=text,2.2
end

function game.combo(s,c)
  local f=s.foe
  if c.tag=="reef" and s.guard>0 then return "방어 +"..s.guard end
  if c.tag=="bloom" and s.buds>0 then return "꽃눈 +"..(4*s.buds) end
  if c.tag=="venom" and f and f.weak>0 then return "중독 +3" end
  if c.tag=="root" and f and f.poison>0 then return "공격 +4" end
end

local function beginTurn(s)
  s.turn=s.turn+1
  s.tide=s.turn%2==1 and "thorn" or "leaf"
  s.mana=game.energy(s)
  s.plays,s.turnHp=0,s.foe.hp
  s.guard=(s.relics[3] and 2 or 0)+(s.turn==1 and s.relics[1] and 5 or 0)
  if s.turn==1 and s.step==1 and s.lane==1 then s.guard=s.guard+5 end
  for i=1,5 do game.drawOne(s) end
end

local function encounter(s,node)
  local elite,boss=node=="elite",node=="boss"
  local _,_,first=game.route(s,s.lane)
  local index=boss and 5 or elite and 4 or s.step==1 and first or roll(s,3)
  local spec=enemies[s.sea][index]
  local hp=(boss and 44 or elite and 32 or 18)+(s.sea-1)*(boss and 15 or 8)+index
  hp=math.floor(hp*(boss and 1.65 or 1.55))
  local damage=4+s.sea*2+(elite and 1 or boss and 2 or 0)
  local foe={name=spec[1],hp=hp,maxHp=hp,strength=math.floor(damage*1.3+(s.sea-1)*1.5),
    guard=0,weak=0,poison=0,pattern={},index=index}
  for act in spec[2]:gmatch("%a+") do table.insert(foe.pattern,act) end
  s.foe,s.phase,s.turn,s.rot=foe,"fight",0,0
  s.pile,s.hand,s.discard={},{},{}
  for _,c in ipairs(s.deck) do s.pile[#s.pile+1]=c end
  shuffle(s,s.pile)
  beginTurn(s)
end

local function sail(s,lane,ui)
  local node=s.chart[s.step][lane]
  fx.trigger(s,ui,node=="boss" and "boss" or "sail",0)
  s.node=node
  local switched=game.cross(s,lane)
  s.history[(s.sea-1)*5+s.step]=lane
  if node=="fight" or node=="elite" or node=="boss" then encounter(s,node)
  elseif node=="shop" then
    s.phase,s.stock,s.item="shop",offers(s),availableRelic(s)
  elseif node=="event" then s.phase,s.event="event",roll(s,3)
  else s.phase="rest" end
  if switched then notice(s,s.relics[6] and "물길 전환 · 꽃눈 +2" or "물길 전환 · 꽃눈 +1") end
end

local function victory(s,ui)
  s.wins=s.wins+1
  if s.node=="elite" then s.elites=s.elites+1 end
  local coins=(s.node=="boss" and 30 or s.node=="elite" and 23 or 14)+(s.relics[2] and 7 or 0)
  if s.step==1 and s.lane==2 then coins=coins+7 end
  s.gold=s.gold+coins
  if s.relics[4] then heal(s,4) end
  fx.trigger(s,ui,"win",coins)
  if s.sea==3 and s.step==5 then game.advance(s) return end
  s.pile,s.discard,s.hand,s.foe=nil,nil,nil,nil
  local item=s.node~="fight" and availableRelic(s)
  if item then s.relics[item]=true end
  s.prize="조개 +"..coins..(item and "  ·  "..relics[item][1].."  "..relics[item][2] or "")
  s.phase,s.stock="reward",offers(s)
  s.age=0
end

local function playCard(s,i,ui)
  local c=s.hand[i]
  if not c then return end
  if s.plays>=12 then notice(s,"이번 턴에 12장을 다 썼어요. 턴을 마치세요.") return end
  local cost=game.price(c,s.tide)
  if s.mana<cost then notice(s,"행동력이 부족해요") return end
  s.mana=s.mana-cost
  s.plays=s.plays+1
  table.remove(s.hand,i)
  local hp,left,buds,count=s.hp,s.foe.hp,s.buds,#s.hand
  local guard,poison=s.guard,s.foe.poison
  game.resolve(s,c)
  -- 이 카드는 효과를 모두 적용한 뒤에야 버린 카드가 됩니다.
  s.discard[#s.discard+1]=c
  s.flash=0.18
  if not green[c.tag] and c.tag~="venom" then
    fx.trigger(s,ui,c.tag=="wave" and "wave" or "strike",left-s.foe.hp)
  end
  if s.foe.poison>poison then fx.trigger(s,ui,"venom",s.foe.poison-poison) end
  if s.guard>guard then fx.trigger(s,ui,"guard",s.guard-guard) end
  if s.hp>hp then fx.trigger(s,ui,"heal",s.hp-hp) end
  if s.buds>buds then fx.trigger(s,ui,"bud",s.buds-buds) end
  if #s.hand>count then fx.trigger(s,ui,"draw",#s.hand-count) end
  if s.foe.hp<=0 then victory(s,ui) end
end

-- 턴 종료 버튼과 실제 처리에서 같은 결과를 씁니다. 미리보기는 상태를 변경하지 않습니다.
function game.preview(s)
  local f=s.foe
  local act,hit=game.forecast(f,s.turn)
  local p={action=act,hit=hit,poison=math.min(f.hp,f.poison),value=hit,rot=0,lost=0,drain=0}
  if p.poison>=f.hp then
    p.lethal,p.hit,p.value=true,0,0
    return p
  end
  if act=="shell" then p.value=7+s.sea*2 end
  if act=="swell" then p.value=3 end
  if s.node=="boss" then
    if s.sea==1 and act=="burst" then
      if s.guard<8 then
        p.hit=p.hit+8
        p.warning="방어 8로 닻 추가타 +8 차단"
      else p.warning="방어 8 달성 · 닻 추가타 차단" end
    elseif s.sea==2 and act=="shell" then
      if f.poison>0 or f.weak>0 then
        p.value,p.warning=4,"산호 균열 · 방어 4로 감소"
      else p.value,p.warning=19,"중독·약화로 방어 19 → 4" end
    elseif s.sea==3 and act=="burst" then
      local dealt=math.max(0,(s.turnHp or f.hp)-f.hp)+p.poison
      if dealt<18 then
        p.hit=p.hit+12
        p.warning="이번 턴 피해 "..dealt.."/18 · 달성 시 강타 -12"
      else p.warning="피해 18 달성 · 심장 폭발 차단" end
    end
  end
  if p.hit>0 then p.value=p.hit end
  local direct=math.min(s.hp,math.max(0,p.hit-s.guard))
  if act=="rot" or s.rot>0 then p.rot=math.min(s.hp-direct,2) end
  if act=="drain" then p.drain=math.min(f.maxHp-f.hp+p.poison,direct) end
  p.lost=direct+p.rot
  return p
end

local function endTurn(s,ui)
  local f=s.foe
  local p=game.preview(s)
  game.poison(f)
  if f.hp==0 then victory(s,ui) return end
  game.absorb(s,p.hit)
  f.guard=0
  if p.action=="drain" then f.hp=f.hp+p.drain end
  if p.action=="swell" then f.strength=f.strength+p.value end
  if p.action=="shell" then f.guard=p.value end
  if p.action=="rot" then s.rot=3 end
  f.weak=math.max(0,f.weak-1)
  if s.rot>0 then s.hp=s.hp-p.rot s.rot=s.rot-1 end
  if s.hp==0 then s.outcome="lose" fx.trigger(s,ui,"loss",p.lost) return end
  if p.lost>0 then fx.trigger(s,ui,"enemy",p.lost)
  elseif p.hit>0 then fx.trigger(s,ui,"block",p.hit) end
  for _,c in ipairs(s.hand) do s.discard[#s.discard+1]=c end
  s.hand={}
  beginTurn(s)
end

local events={
  {"난파선에 핀 흰 장미","가시에 찔리면서도 조개를 건질까요?","체력 5를 내고 조개 24 받기","안전한 길로 돌아가 체력 4 회복"},
  {"반짝이는 종자 은행","기증할 식물을 골라 보세요.","카드 한 장을 골라 영구 제거","꽃눈 2개 받기"},
  {"떠다니는 온천","뜨거운 물이 선체를 감싸요.","최대 체력과 현재 체력 6 증가","체력 15 회복"},
}

local function album(s,mode)
  s.book,s.page=mode,1
end

local function chooseEntry(s,i,ui)
  local index=(s.page-1)*6+i
  local c=s.deck[index]
  if not c or s.book=="view" then return end
  if s.book=="train" then
    if not game.improve(c) then notice(s,"이미 두 번 강화한 카드예요") return end
    fx.trigger(s,ui,"upgrade",c.power)
    notice(s,c.name.." 강화 완료")
  else
    if #s.deck<=5 then notice(s,"최소 다섯 장을 남겨 주세요") return end
    if s.phase=="shop" and not game.pay(s,14) then notice(s,"조개 14개가 필요해요") return end
    table.remove(s.deck,index)
    notice(s,c.name.." 제거 완료")
  end
  s.book=nil
  if s.phase~="shop" then game.advance(s) end
end

local function choose(s,i,ui)
  if s.phase=="map" then
    if i<=2 then sail(s,i,ui) end
  elseif s.phase=="fight" then playCard(s,i,ui)
  elseif s.phase=="reward" then
    if i==4 then game.advance(s)
    elseif s.stock[i] then s.deck[#s.deck+1]=s.stock[i] game.advance(s) end
  elseif s.phase=="rest" then
    if i==1 then heal(s,20) game.advance(s)
    elseif i==2 then album(s,"train") end
  elseif s.phase=="shop" then
    if i==1 and s.stock[1] then
      if not game.pay(s,12) then notice(s,"조개가 부족해요") return end
      s.deck[#s.deck+1]=table.remove(s.stock,1)
    elseif i==2 then album(s,"prune")
    elseif i==3 and s.item then
      if not game.pay(s,32) then notice(s,"조개가 부족해요") return end
      s.relics[s.item]=true
      fx.trigger(s,ui,"upgrade",1)
      notice(s,relics[s.item][1].." 획득")
      s.item=nil
    elseif i==4 then game.advance(s) end
  elseif s.phase=="event" and i<=2 then
    if s.event==1 then
      if i==1 then
        if s.hp<=5 then notice(s,"체력 6 이상일 때만 도전할 수 있어요") return end
        s.hp,s.gold=s.hp-5,s.gold+24
      else heal(s,4) end
    elseif s.event==2 then
      if i==1 then album(s,"prune") return end
      s.buds=math.min(6,s.buds+2)
    elseif i==1 then s.maxHp=s.maxHp+6 heal(s,6)
    else heal(s,15) end
    game.advance(s)
  end
end

-- 입력과 그리기는 같은 항로·손패 좌표를 공유합니다.
require("ocean_view")(game,seas,nodes,marks,green,relics,events,choose,album,chooseEntry,endTurn,notice)
return game
