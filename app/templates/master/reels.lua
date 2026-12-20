-- 심해 우체국 · 네 개의 원통에서 중앙에 닿은 인장을 왼쪽부터 읽습니다.
local game = {}
local symbols = require("assets.catalog")
local catalog = symbols.rows
local floor, min, max = math.floor, math.min, math.max
local enemies = {
  {"산호 게","strike shell bite"}, {"유리 해파리","poison strike strike"}, {"청동 잠수종","shell bite strike"},
  {"갑판 파수꾼","seal strike bite"}, {"먹물 오징어","poison seal strike"}, {"난파선 악단","strike shell bite poison"},
  {"열수 가오리","seal bite poison"}, {"나선 수호자","shell strike bite"}, {"해구의 우편선","seal poison bite shell"}
}
local actions={strike="공격",shell="장갑",bite="강타",poison="독침",seal="봉인"}
local relics={
  {"석회 외투","매 턴 방어 +3"},{"쌍둥이 축","재회전 +1"},{"고래 종","연결마다 공격 +3"},
  {"해초 붕대","승리 시 체력 +8"},{"해류 지도","미세 조정 +1"},{"납 봉인","독 피해를 입지 않음"}
}
local colors={
  blade={.69,.28,.26},ward={.15,.40,.66},heal={.10,.47,.36},echo={.51,.30,.66},
  poison={.30,.50,.21},coin={.60,.43,.13},charge={.15,.47,.53},pierce={.65,.26,.45},
  frost={.17,.45,.57},wild={.46,.32,.56},smash={.69,.28,.26},drain={.48,.27,.43}
}
local sheet, glyphs = nil, {}
local effects={
  {"blade","작살","일반 공격"},{"ward","갑판","이번 턴 방어"},{"heal","붕대","최대 체력까지 회복"},
  {"echo","메아리","앞 인장의 종류 복사"},{"poison","독니","적에게 매 턴 독 피해"},{"coin","동전","부두에서 쓸 화폐"},
  {"charge","축전","다음 인장의 위력 증가"},{"pierce","송곳","장갑을 무시하는 공격"},{"frost","서리","다음 반격 약화"},
  {"wild","만능","양쪽과 연결되는 공격"},{"smash","방패타","방어의 절반을 더해 공격"},{"drain","흡수","공격하고 1/3 회복"}
}
function game.load()
  local g=love.graphics
  sheet=g.newImage("assets/insignia.png")
  local w,h=sheet:getDimensions()
  for i,data in ipairs(effects) do
    local col,row=(i-1)%4,floor((i-1)/4)
    glyphs[data[1]]=g.newQuad(col*w/4,row*h/3,w/4,h/3,w,h)
  end
end
local function icon(tag,x,y,size)
  if not sheet then return end
  local g=love.graphics
  local w,h=sheet:getDimensions()
  g.setColor(1,1,1)
  g.draw(sheet,glyphs[tag] or glyphs.blade,x,y,0,size*4/w,size*3/h)
end
local function rng(s,n)
  s.seed=s.seed*16807%2147483647
  return 1+floor(s.seed*n/2147483647)
end

function game.wrap(i,n)
  return (i-1)%n+1
end

function game.pick(rows,ticket)
  local total=0
  for _,r in ipairs(rows) do total=total+r.weight end
  if total==0 then return 1 end
  ticket=ticket%total
  for i,r in ipairs(rows) do
    if ticket<r.weight then return i end
    ticket=ticket-r.weight
  end
end

function game.spin(s,first)
  if not first and s.spins<=0 then return false end
  local moved=false
  for i,reel in ipairs(s.reels) do
    if first or (not s.lock[i] and i~=s.seal) then
      s.pos[i]=rng(s,#reel)
      moved=true
    end
  end
  if moved and not first then s.spins=s.spins-1 end
  return moved
end

function game.nudge(s,i,dir)
  if s.shifts<=0 or s.lock[i] or i==s.seal then return false end
  s.pos[i]=game.wrap(s.pos[i]+dir,#s.reels[i])
  s.shifts=s.shifts-1
  return true
end

function game.chain(prev,tag,streak)
  if prev and (prev==tag or prev=="wild" or tag=="wild") then
    return min(4,streak+1)
  end
  return 1
end

function game.apply(a,tag,power)
  if tag=="ward" then a.guard=a.guard+power
  elseif tag=="heal" then a.heal=a.heal+power
  elseif tag=="poison" then a.venom=a.venom+power
  elseif tag=="coin" then a.gold=a.gold+power
  elseif tag=="charge" then a.charge=a.charge+power
  elseif tag=="frost" then a.slow=a.slow+power
  elseif tag=="pierce" then a.pierce=a.pierce+power
  elseif tag=="smash" then a.attack=a.attack+power+floor(a.guard/2)
  elseif tag=="drain" then a.attack=a.attack+power a.heal=a.heal+floor(power/3)
  else a.attack=a.attack+power end
end

function game.read(line,bell)
  local a={attack=0,guard=0,heal=0,venom=0,gold=0,charge=0,slow=0,pierce=0,links=0}
  local prev,streak=nil,0
  a.line={}
  for i,r in ipairs(line) do
    local tag=r.tag=="echo" and (prev or "blade") or r.tag
    streak=game.chain(prev,tag,streak)
    local power=r.power*streak
    if tag~="charge" then power=power+a.charge a.charge=0 end
    if streak>1 then
      a.links=a.links+1
      if bell then a.attack=a.attack+3 end
    end
    local pierce=streak>1 and 2*(r.level or 0) or 0
    a.pierce=a.pierce+pierce
    a.line[i]={tag=tag,power=power,mult=streak,pierce=pierce}
    game.apply(a,tag,power)
    prev=tag
  end
  return a
end

function game.intent(floorNo,turn)
  local list={}
  for tag in enemies[floorNo][2]:gmatch("%a+") do list[#list+1]=tag end
  local tag=list[game.wrap(turn,#list)]
  local hit=4+floorNo+floor((turn-1)/3)
  if tag=="bite" then hit=hit+5 elseif tag=="shell" then hit=0 end
  return tag,hit
end

function game.damage(attack,guard,pierce)
  return max(0,attack-guard)+pierce
end

function game.settle(s,a)
  s.gold=s.gold+a.gold
  s.hp=min(s.maxHp,s.hp+a.heal)
  s.venom=s.venom+a.venom
  local dealt=game.damage(a.attack,s.armor,a.pierce)+s.venom
  s.venom=max(0,s.venom-1)
  s.enemy=max(0,s.enemy-dealt)
  return dealt
end

function game.retaliate(s,a)
  local tag,hit=game.intent(s.floor,s.turn)
  s.armor=tag=="shell" and 5+s.floor or 0
  s.seal=tag=="seal" and game.wrap(s.turn+s.floor,4) or 0
  if tag=="poison" and not s.relic[6] then s.toxin=s.toxin+2 end
  local guard=a.guard+a.slow+(s.relic[1] and 3 or 0)
  local taken=game.damage(hit+(a.bonus or 0),guard,s.toxin)
  s.hp=max(0,s.hp-taken)
  s.toxin=max(0,s.toxin-1)
  return taken
end

function game.price(base,floorNo)
  return base+floor((floorNo-1)/3)*2
end

function game.buy(s,price)
  if price<0 or s.gold<price then return false end
  s.gold=s.gold-price
  return true
end

function game.replace(s,i,j,row)
  local old=s.reels[i][j]
  local power,level=row.power,0
  if old.id==row.id then power,level=power+old.power,(old.level or 0)+1 end
  s.reels[i][j]={id=row.id,tag=row.tag,name=row.name,power=power,level=level,weight=row.weight}
end

function game.total(s)
  return s.cleared*150+s.links*12+s.gold+max(0,s.hp)+(s.outcome=="win" and 450 or 0)
end

local function at(s,i,offset)
  local r=s.reels[i]
  return r[game.wrap(s.pos[i]+offset,#r)]
end
game.at=at

function game.rarity(row)
  local weight=row.weight or 12
  return weight<=4 and "희귀" or weight<=7 and "고급" or "일반"
end

-- 항로는 승리 시 한 번 정합니다. 상품을 새로 뽑아도 다음 사건은 바뀌지 않습니다.
local hazards={"난류 · 적 체력 +25%","기뢰 · 적 타격 +4","암초 · 시작 장갑 20"}
function game.route(s)
  return hazards[s.hazard or 1]
end

local function victoryHeal(s) return 4+(s.relic[4] and 8 or 0) end
local function victoryGold(s) return (s.floor%3==0 and 12 or 5)+(s.risk and 12 or 0) end

-- 미리보기와 실제 발동이 정산 함수를 함께 씁니다. 전투 수치만 복제해 난수와 릴을 보존합니다.
local function preview(s)
  local line={}
  for i=1,4 do line[i]=at(s,i,0) end
  local a=game.read(line,s.relic[3])
  if not a.line then
    -- 아직 읽기 과제를 끝내지 않은 연습판도 네 칸을 표시합니다.
    a.line={}
    for i,r in ipairs(line) do a.line[i]={tag=r.tag,power=r.power,mult=1} end
  end
  a.resonance=s.relic[1] and s.relic[3] and a.guard>0 and a.links>0 and 3 or 0
  a.pierce=a.pierce+a.resonance
  local nextTurn={hp=s.hp,maxHp=s.maxHp,gold=s.gold,enemy=s.enemy,armor=s.armor,venom=s.venom,
    floor=s.floor,turn=s.turn,toxin=s.toxin,relic=s.relic,seal=0}
  local action,hit=game.intent(s.floor,s.turn)
  local bonus=hit>0 and (floor((s.floor-1)/3)*3+(s.risk and s.hazard==2 and 4 or 0)) or 0
  local cracked,cancelled=false,false
  if s.floor==3 and action=="shell" then
    cracked=a.links>=2
    a.warning=cracked and "연결 성공 · 장갑 파괴" or "연결 2회로 장갑 22 파괴"
  elseif s.floor==6 and (action=="bite" or action=="strike") then
    local ready=a.guard+a.slow+(s.relic[1] and 3 or 0)>=7
    if not ready then bonus=bonus+9 end
    a.warning=ready and "합주 차단 · 추가타 없음" or "방어+둔화 7로 추가타 9 차단"
  elseif s.floor==9 and action=="seal" then
    cancelled=a.links>=2
    if not cancelled then bonus=bonus+10 end
    a.warning=cancelled and "연결 성공 · 봉인과 추가타 차단" or "연결 2회로 봉인·추가타 10 차단"
  elseif s.risk then a.warning=game.route(s) end
  a.action,a.hit,a.bonus=action,hit+bonus,bonus
  game.settle(nextTurn,a)
  a.recover=nextTurn.hp-s.hp
  a.dealt=s.enemy-nextTurn.enemy
  a.lethal=nextTurn.enemy==0
  a.taken,a.poison=0,0
  if a.lethal then
    nextTurn.armor=0
    nextTurn.hp=min(nextTurn.maxHp,nextTurn.hp+victoryHeal(s))
  else
    a.poison=s.toxin+(action=="poison" and not s.relic[6] and 2 or 0)
    local before=nextTurn.hp
    game.retaliate(nextTurn,a)
    a.taken=before-nextTurn.hp
    if s.floor==3 and action=="shell" then nextTurn.armor=cracked and 0 or 22 end
    if cancelled then nextTurn.seal=0 end
  end
  a.hp,a.armor,a.seal=nextTurn.hp,nextTurn.armor,nextTurn.seal
  a.guard=a.guard+(s.relic[1] and 3 or 0)
  return a,nextTurn
end
game.preview=preview

local function prepare(s)
  s.lock={}
  s.spins=2+(s.relic[2] and 1 or 0)
  s.shifts=1+(s.relic[5] and 1 or 0)
  game.spin(s,true)
  s.time=s.time or 0
end
local durability={34,42,84,70,80,125,100,115,260}
local function fight(s)
  s.phase,s.turn,s.seal,s.armor,s.venom,s.toxin="fight",1,0,0,0,0
  s.maximum=durability[s.floor]
  if s.risk and s.hazard==1 then s.maximum=math.ceil(s.maximum*1.25) end
  if s.risk and s.hazard==3 then s.armor=20 end
  s.enemy=s.maximum
  s.note=s.risk and game.route(s) or "가운데 네 칸을 왼쪽부터 읽어요. 같은 종류를 이으면 위력이 커져요."
  prepare(s)
end
function game.new(seed)
  local s={seed=seed,phase="kit",reels={{},{},{},{}},pos={1,1,1,1},relic={},floor=1,cleared=0,
    hp=68,maxHp=68,gold=6,links=0,selected=1,slot=1,time=0,turn=1,risk=false}
  return s
end
local function equip(s,kit)
  s.kit=kit
  for i,reel in ipairs(s.reels) do
    for j,id in ipairs(symbols.reels[kit][i]) do reel[j]=symbols:get(id) end
  end
  if kit==2 then s.relic[1]=true elseif kit==3 then s.relic[5]=true else s.relic[3]=true end
  fight(s)
end
game.equip=equip

local function stock(s,rare)
  s.stock={}
  local pool,special={},{}
  for _,row in ipairs(catalog) do
    if row.weight>0 then
      pool[#pool+1]=row
      if game.rarity(row)=="희귀" then special[#special+1]=row end
    end
  end
  -- 빈 가중치 표는 수업의 pick 규칙에 맞게 첫 번째 인장을 사용합니다.
  if #pool==0 then pool[1]=catalog[1] end
  for i=1,min(3,#pool) do
    local items=i==1 and rare and #special>0 and special or pool
    local row=items[game.pick(items,rng(s,1000000)-1)]
    s.stock[i]=row
    for j,entry in ipairs(pool) do
      if entry==row then table.remove(pool,j) break end
    end
  end
end
local function reward(s)
  s.cleared=s.floor
  s.gold=s.gold+victoryGold(s)
  if s.floor==9 then s.outcome="win" s.ending="아홉 층 돌파 · 우편선의 편지를 되찾았어요" return end
  local risky=s.risk
  s.phase,s.slot,s.selected="shop",1,1
  s.note=risky and "위험 항로 돌파 · 추가 12전과 희귀 인장 도착" or "릴과 칸을 고르세요. 같은 인장은 융합해요."
  s.risk=false
  s.hazard=rng(s,#hazards)
  local bag={}
  for i=1,#relics do if not s.relic[i] then bag[#bag+1]=i end end
  s.artifact=#bag>0 and bag[rng(s,#bag)] or nil
  stock(s,risky)
end
function game.resolve(s,ui)
  if s.phase~="fight" or s.outcome then return end
  local a,n=preview(s)
  s.links=s.links+a.links
  s.hp,s.gold,s.enemy,s.venom=n.hp,n.gold,n.enemy,n.venom
  s.armor,s.seal,s.toxin=n.armor,n.seal,n.toxin
  if a.lethal then reward(s) return a end
  s.note="공격 "..a.dealt.."   ·   받은 피해 "..a.taken.."   ·   획득 "..a.gold.."전   ·   연결 "..a.links
  if s.hp<=0 then s.outcome="lose" s.ending=s.floor.."층에서 귀환 · "..s.links.."회 연결" return a end
  s.turn=s.turn+1
  prepare(s)
  return a
end

local function shop(s,key,ui)
  if key=="left" or key=="right" then s.selected=game.wrap(s.selected+(key=="left" and -1 or 1),4)
  elseif key=="up" or key=="down" then s.slot=game.wrap(s.slot+(key=="up" and -1 or 1),6)
  elseif key=="return" then s.floor=s.floor+1 fight(s)
  elseif key=="v" then
    s.hazard=s.hazard or 1
    s.risk=not s.risk
    s.note=s.risk and game.route(s).." · 승리 시 +12전" or "일반 항로를 선택했어요."
  elseif key=="r" and game.buy(s,2) then stock(s) s.note="새 인장이 도착했어요."
  elseif key=="h" and s.hp<s.maxHp and game.buy(s,5) then
    local heal=min(s.maxHp-s.hp,15)
    s.hp=s.hp+heal s.note="수리 완료 · 체력 +"..heal
  elseif key=="a" and s.artifact and not s.relic[s.artifact] and game.buy(s,10) then
    s.relic[s.artifact]=true s.note=relics[s.artifact][2] s.artifact=nil
  elseif tonumber(key) and s.stock[tonumber(key)] then
    local i=tonumber(key)
    local row=s.stock[i]
    if not game.buy(s,game.price(row.cost,s.floor)) then s.note="잔액이 부족해요." return false end
    game.replace(s,s.selected,s.slot,row)
    local installed=s.reels[s.selected][s.slot]
    s.stock[i]=false
    if (installed.level or 0)>0 then
      local more=s.selected==1 and "첫 릴은 배수 없이 발동" or "앞 칸과 연결 시 관통 +"..(2*installed.level)
      s.note=row.name.." 융합 · 위력 "..installed.power.." · "..more
    else s.note=s.selected.."번 릴 · "..s.slot.."번 칸에 "..row.name.." 설치" end
  else s.note="잔액이나 사용 조건을 확인하세요." return false end
  return true
end
game.shop=shop

-- 조작과 순차 발동은 전투 계산과 분리해 같은 상태를 예측하고 실행합니다.
require("post_play")(game,enemies,actions,relics,colors,effects,icon)
return game
