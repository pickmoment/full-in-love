local field=require("field")
local hud=require("hud")
local game={levels=6,goal="온실마다 세 물결을 막고 초록색 핵을 지키세요.",
  controls="← → 자리 · 1~3 종류 · Space 설치/강화 · Enter 시작/배속"}

local kits={
  {name="연사",cost=8,range=85,power=3,gain=2,interval=0.32,color={0.51,0.97,0.57}},
  {name="냉각",cost=9,range=93,power=2,gain=2,interval=0.68,color={0.35,0.84,1}},
  {name="포격",cost=12,range=104,power=7,gain=5,interval=1.18,radius=48,color={1,0.65,0.29}},
}
local prices={6,10}
local function makeTower(s,slot)
  local p=s.map.slots[slot]
  local t={kind=s.kind,x=p[1],y=p[2],rank=1,cool=0,flash=0,strong=false}
  for k,v in pairs(kits[s.kind]) do t[k]=v end
  t.spent=t.cost
  return t
end
local function refund(t) return math.floor(t.spent*0.7) end

local types={
  N={name="일반",speed=64,health=1,shield=0,bounty=1,leak=1},
  R={name="돌진",speed=103,health=0.65,shield=0,bounty=1,leak=1},
  S={name="방패",speed=52,health=1.3,shield=1,bounty=2,leak=2},
  B={name="여왕",speed=44,health=6,shield=1,bounty=5,leak=6},
}
local function crawler(kind,path,hp)
  local spec=types[kind]
  local health,shield=math.ceil(hp*spec.health),hp*spec.shield
  return {kind=kind,path=path,x=path[1][1],y=path[1][2],left=path.length,
          speed=spec.speed,slow=0,factor=kind=="B" and 0.74 or 0.42,
          hp=health,maxHp=health,shield=shield,maxShield=shield,
          bounty=spec.bounty,leak=spec.leak}
end

function game.wave(level,index)
  return {order="N",count=1,gap=1,hp=6}
end

function game.place(s,slot)
  return false
end

function game.target(enemies,tower)
  return nil
end

function game.upgrade(s,slot)
  return false
end

function game.spawn(wave,number,paths)
  return crawler("N",paths[1],wave.hp)
end

function game.advance(e,dt)
  e.left=math.max(0,e.left-e.speed*dt)
  e.x,e.y=field.at(e.path,e.path.length-e.left)
end

function game.damage(e,power)
  e.hp=e.hp-power
end

function game.blast(enemies,target,t)
  game.damage(target,t.power)
end

function game.fire(t,enemies,dt)
  local e=game.target(enemies,t)
  if e then game.blast(enemies,e,t) end
end

function game.resolve(s,ui)
  for i=#s.enemies,1,-1 do
    local e=s.enemies[i]
    if e.hp<=0 or e.left<=0 then
      if e.hp>0 then s.lives=s.lives-1 end
      table.remove(s.enemies,i)
    end
  end
end

function game.sell(s,slot)
  return false
end

function game.outcome(s)
  if s.lives<=0 then return "lose" end
  if s.sent==s.wave.count and #s.enemies==0 then return "win" end
end

function game.new(level)
  return {level=level,map=field.maps[level],wave=game.wave(level,1),index=1,
    selected=2,kind=1,towers={},enemies={},money=20,lives=6,sent=0,destroyed=0,
    clock=0,started=false,speed=1,noticeTime=0}
end

local function notice(s,message)
  s.notice,s.noticeTime=message,1.5
end

function game.press(s,key,x,y,ui)
  if x then
    key=hud.hit(s,x,y)
    if not key then
      for i,p in ipairs(s.map.slots) do
        if (x-p[1])^2+(y-p[2])^2<=24^2 then s.selected,s.noticeTime=i,0 end
      end
    end
  end
  if key=="left" or key=="right" then
    s.selected=(s.selected-1+(key=="left" and -1 or 1))%#s.map.slots+1
    s.noticeTime=0
  end
  if key=="1" or key=="2" or key=="3" then
    s.kind,s.noticeTime=tonumber(key),0
    if s.towers[s.selected] then
      for i=1,#s.map.slots do if not s.towers[i] then s.selected=i break end end
    end
  end
  local slot=s.selected
  local t,p=s.towers[slot],s.map.slots[slot]
  if key=="return" then
    if s.started then s.speed=3-s.speed
    else s.started,s.noticeTime=true,0 end
  elseif key=="space" then
    if (t and game.upgrade(s,slot)) or (not t and game.place(s,slot)) then
      ui.impact(p[1],p[2])
      s.noticeTime=0
    elseif t and not prices[t.rank] then notice(s,"최고 단계")
    elseif t and s.money>=prices[t.rank] then notice(s,"강화 실습 전")
    else
      local cost=t and prices[t.rank] or kits[s.kind].cost
      notice(s,"자원 "..(cost-s.money).." 부족")
    end
  elseif key=="f" and t then t.strong=not t.strong
  elseif key=="x" and t then
    if game.sell(s,slot) then notice(s,"판매 +"..refund(t))
    else notice(s,"판매 실습 전") end
  end
end

local function tick(s,dt,ui)
  local w=s.wave
  s.clock=s.clock-dt
  if s.sent<w.count and s.clock<=0 then
    s.enemies[#s.enemies+1]=game.spawn(w,s.sent+1,s.map.paths)
    s.sent,s.clock=s.sent+1,s.clock+w.gap
  end
  for i=1,#s.map.slots do
    local t=s.towers[i]
    if t then game.fire(t,s.enemies,dt) end
  end
  for _,e in ipairs(s.enemies) do game.advance(e,dt) end
  game.resolve(s,ui)
  local result=game.outcome(s)
  if result=="prepare" then
    s.started,s.clock,s.sent=false,0,0
    s.index,s.money=s.index+1,s.money+4
    s.wave=game.wave(s.level,s.index)
    for _,t in pairs(s.towers) do t.cool,t.flash=0,0 end
    notice(s,"방어 성공  +4")
  else s.outcome=result end
end

function game.update(s,dt,ui)
  s.noticeTime=math.max(0,s.noticeTime-dt)
  for i=1,s.speed do
    if not s.started or s.outcome then break end
    tick(s,dt,ui)
  end
end

game.titleScreen=hud.titleScreen
game.header=hud.header
function game.draw(s,ui)
  local t=s.towers[s.selected]
  local kit=t or kits[s.kind]
  field.draw(s,ui,kit)
  hud.sidebar(s,kit,types,prices,refund)
end

function game.buttons(ui,s)
  hud.toolbar(s,kits,prices)
end
function game.summary(s)
  return s.map.name.."  ·  물결 "..s.index.."/3  ·  처치 "..s.destroyed.."  ·  방어 "..math.max(0,s.lives)
end
return game
