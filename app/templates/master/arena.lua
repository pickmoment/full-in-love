-- 구름밭의 피뢰사 · 좌표와 시간은 월드 픽셀과 초 단위입니다.
local game = {}
local catalog = require("assets.catalog").rows
local abs, min, max, floor = math.abs, math.min, math.max, math.floor
local sin, cos, pi = math.sin, math.cos, math.pi
local W, H = 1080, 600
local heroes = {"솔 · 바늘", "비 · 회전날", "은 · 소나기"}
local weapons = {"바늘","회전날","소나기","전광","북소리","부메랑"}
local traits = {"구리 실패","자석","물통","가속기","북채","나침반","방한복","약초"}
local boosts = {"공격력 +18%","수집 거리 +32","공격 범위 +16%","발사 간격 -12%","최대 체력 +22","이동 속도 +12%","받는 피해 -2","매초 체력 +0.5"}
local moves = {"관통 발사","근접 방어","잔류 공격","연쇄 번개","주변 충격파","왕복 투척"}
local mods = {"갈래 바늘","삼중 고리","장대비","낙뢰망","천둥 북","쌍날개"}
local maps = {"구름 목장", "갈대 제방"}
local function clamp(n,a,b) return max(a,min(b,n)) end
local function dist(a,b) return (a.x-b.x)^2+(a.y-b.y)^2 end
local function random(s,n)
  s.seed = s.seed * 16807 % 2147483647
  return floor(s.seed*n/2147483647)+1
end
local function message(s,text)
  s.note,s.notice=text,2.4
end
local function at(s,point)
  return point.x-s.cx, point.y-s.cy+40
end

local portraits,foes={},{}
local sheet,frameWidth,frameHeight
function game.load()
  sheet=love.graphics.newImage("assets/foes.png")
  local w,h=sheet:getDimensions()
  frameWidth,frameHeight=w/6,h
  for i,id in ipairs({"drift","swift","heavy","rush","shoot","split"}) do
    foes[id]=love.graphics.newQuad((i-1)*frameWidth,0,frameWidth,h,w,h)
  end
  for i=2,3 do portraits[i]=love.graphics.newImage("assets/hero"..i..".png") end
end
local function portrait(ui,i,x,y,size)
  local image=portraits[i]
  if not image then ui.sprite(x,y,size) return end
  local w,h=image:getDimensions()
  local scale=size/max(w,h)
  love.graphics.setColor(1,1,1)
  love.graphics.draw(image,x,y,0,scale,scale,w/2,h/2)
end

-- 연출은 판의 난수나 저장 파일에 섞지 않고 실제 시간에 맞춰 재생합니다.
local amber={1,.72,.17}
local aqua={.16,.96,1}
local mint={.29,1,.67}
local red={1,.27,.35}
local violet={.78,.49,1}
local visuals=setmetatable({},{__mode="k"})
local function fx(s)
  local f=visuals[s]
  if not f then
    f={events={},clock=0,shake=0,hit=0,stop=0,pulse=0,flash=0,gem=0,pick=0,level=0}
    visuals[s]=f
  end
  return f
end
local function emit(s,kind,p,color,life,size,text)
  local f=fx(s)
  if kind=="word" and p==s then
    for i=#f.events,1,-1 do
      if f.events[i].hero then table.remove(f.events,i) end
    end
  end
  if abs(p.x-s.cx-320)>370 or abs(p.y-s.cy-138)>196 then return end
  local list=f.events
  if #list>=70 then table.remove(list,1) end
  list[#list+1]={x=p.x,y=p.y,t=0,life=life,hero=kind=="word" and p==s,kind=kind,color=color,size=size,text=text,angle=p.x*.17+p.y*.31}
end
local function advance(f,dt)
  f.clock=f.clock+dt
  f.shake=max(0,f.shake-dt*18)
  f.pulse=max(0,f.pulse-dt*4)
  f.flash=max(0,f.flash-dt*2)
  f.gem=max(0,f.gem-dt*4)
  f.level=max(0,f.level-dt*2)
  for i=#f.events,1,-1 do
    local e=f.events[i]
    e.t=e.t+dt
    if e.t>=e.life then table.remove(f.events,i) end
  end
end
local function cue(ui,name,step)
  if ui.cue then ui.cue(name,1+(step-1)%8) end
end

-- 1. 이동과 자동 조준이 같은 방향 계산을 사용합니다.
function game.unit(x,y)
  local d = math.sqrt(x*x+y*y)
  if d == 0 then return 0,0 end
  return x/d,y/d
end

function game.walkable(x,y,walls)
  if x<9 or y<9 or x>W-9 or y>H-9 then return false end
  for _,r in ipairs(walls) do
    if x>r[1]-9 and x<r[1]+r[3]+9 and y>r[2]-9 and y<r[2]+r[4]+9 then return false end
  end
  return true
end

function game.wave(t)
  local n = math.min(8,math.floor(t/60))
  return 0.82-0.075*n,math.min(6,n+2),1+math.floor(n/3)
end

function game.nearest(enemies,p,limit,skip)
  local result,best = nil,limit*limit
  for _,e in ipairs(enemies) do
    local d = dist(e,p)
    if e.hp>0 and d<=best and not (skip and skip[e.id]) then
      best,result = d,e
    end
  end
  return result
end

function game.hurt(s,amount)
  if s.safe>0 then return end
  s.hp=math.max(0,s.hp-math.max(1,amount-2*s.traits[7]))
  s.safe=0.72
end

function game.gain(s,value)
  s.xp=s.xp+value
  while s.xp>=s.need do
    s.xp=s.xp-s.need
    s.level,s.pending=s.level+1,s.pending+1
    s.need=s.need+3
  end
end

function game.available(level,slots,cap)
  return level<cap and (level>0 or slots<3)
end

function game.canMod(s,i)
  return s.ranks[i]==4 and s.traits[i]>0 and not s.mods[i]
end

function game.lineHit(p,a,b)
  local dx,dy=b.x-a.x,b.y-a.y
  local length=dx*dx+dy*dy
  if length==0 then return false end
  local t=((p.x-a.x)*dx+(p.y-a.y)*dy)/length
  if t<0 or t>1 then return false end
  return (p.x-a.x-t*dx)^2+(p.y-a.y-t*dy)^2<=14*14
end

function game.charge(s,id)
  if s.cells<1 or s.line>0 or s.first==id then return false end
  s.cells=s.cells-1
  if s.first then s.second,s.line=id,20 else s.first=id end
  return true
end

function game.hit(e,power,wire)
  if wire then e.shield=0 end
  if e.shield>0 then return end
  e.hp=math.max(0,e.hp-power)
  e.flash=0.08
end

local function strike(s,e,power,wire,color)
  if e.hp<=0 then return end
  local before,shield=e.hp,e.shield
  game.hit(e,power,wire)
  if e.hp>=before then return end
  local f=fx(s)
  f.hit=max(f.hit,power)
  if shield>0 then
    emit(s,"pop",e,aqua,.6,58)
    emit(s,"word",e,aqua,.8,17,"방어막 파괴")
    f.shake=3
  end
  -- 지속 전류와 여러 발이 겹치면 피해 수치를 합쳐 표시합니다.
  e.damage=(e.damage or 0)+power
  if (e.nextText or 0)<=s.time or e.hp<=0 then
    local big=e.damage>=30 or e.radius>=17
    emit(s,"word",e,big and amber or color,.58,big and 19 or 14,tostring(max(1,floor(e.damage+.5))))
    e.nextText,e.damage=s.time+.13,0
    if e.hp>0 then emit(s,"pop",e,color,.18,14) end
  end
end

function game.bossPhase(hp,maximum)
  if hp<=maximum*0.3 then return 3 end
  if hp<=maximum*0.7 then return 2 end
  return 1
end

function game.result(hp,defeated)
  if hp<=0 then return "lose" end
  if defeated then return "win" end
end

function game.total(s)
  local points=s.kills*5+s.links*80+math.floor(s.time)
  if s.outcome=="win" then points=points+500*s.map end
  return points
end

local function camera(s)
  s.cx=clamp(floor(s.x-320),0,W-640)
  s.cy=clamp(floor(s.y-138),0,H-276)
end
function game.new(seed,best)
  local s={seed=1+(seed or 0)%2147483646, best=best or 0,phase="select",hero=1,map=1,
    x=540,y=300,speed=1,time=0,acc=0,counter=0,spawn=0,nextElite=90,level=1,xp=0,need=5,
    hp=100,maxHp=100,safe=0,kills=0,cells=0,links=0,line=0,notice=0,rerolls=3,
    chain=0,chainTime=0,volts=0,surge=0,boltTime=0,pull=0,peak=0,nextPack=0,
    pending=0, bonus=0,ranks={0,0,0,0,0,0},mods={false,false,false,false,false,false},
    cooldown={0,0,0,0,0,0},traits={0,0,0,0,0,0,0,0},enemies={},shots={},hazards={},
    drops={},clouds={},effects={},walls={},towers={{x=330,y=175},{x=750,y=175},{x=750,y=425},{x=330,y=425}}}
  camera(s)
  return s
end

local function start(s)
  s.phase="field"
  s.ranks[s.hero]=1
  if s.hero==2 then s.hp,s.maxHp=130,130 end
  if s.map==2 then
    s.walls={{235,270,225,55},{620,270,225,55},{500,55,80,105},{500,440,80,105}}
  else s.walls={{165,115,70,100},{845,385,70,100}} end
  message(s,"자동 공격  ·  6마리 처치하면 낙뢰가 조각을 끌어당겨요")
end

local function offer(s)
  local list,arms,gear={},{},{}
  for i,n in ipairs(s.ranks) do if n>0 then arms[#arms+1]=i end end
  for i,n in ipairs(s.traits) do if n>0 then gear[#gear+1]=i end end
  for i,n in ipairs(s.ranks) do
    if game.available(n,#arms,4) then list[#list+1]=i end
  end
  for i,n in ipairs(s.traits) do
    if game.available(n,#gear,3) then list[#list+1]=6+i end
  end
  s.choices={}
  if s.bonus>0 then
    for i=1,6 do if game.canMod(s,i) then s.choices[#s.choices+1]=14+i end end
  end
  while #s.choices<3 and #list>0 do
    s.choices[#s.choices+1]=table.remove(list,random(s,#list))
  end
  if #s.choices<3 then s.choices[#s.choices+1]=21 end
  s.phase="choice"
  s.destination=nil
end
local function choose(s,n,ui)
  local i=s.choices[n]
  if not i then return end
  if i<=6 then s.ranks[i]=s.ranks[i]+1
  elseif i<=14 then
    s.traits[i-6]=s.traits[i-6]+1
    if i==11 then s.maxHp,s.hp=s.maxHp+22,s.hp+22 end
  elseif i<=20 then s.mods[i-14]=true
  else s.hp=min(s.hp+30,s.maxHp) end
  if s.bonus>0 then s.bonus=s.bonus-1 else s.pending=s.pending-1 end
  s.phase="field"
  ui.reward(at(s,s))
  emit(s,"pop",s,mint,.52,65)
  emit(s,"word",s,mint,.85,16,i<=6 and weapons[i].." +"..s.ranks[i] or i<=14 and traits[i-6].." +"..s.traits[i-6] or i<=20 and mods[i-14] or "회복")
  if s.bonus+s.pending>0 then offer(s) fx(s).level=1 end
end

function game.press(s,key,x,y,ui)
  if key=="v" or (s.phase=="field" and x and y>=316 and x>=550) then
    s.calm=not s.calm
    return
  end
  if s.phase=="select" then
    local hero=tonumber(key)
    if x then
      if y>=100 and y<=165 and x>=44 and x<596 then hero=1+floor((x-44)/184)
      elseif y>=182 and y<=224 then key="g"
      elseif y>=245 and y<=302 then key="return" end
    end
    if hero and hero>=1 and hero<=3 then
      if s.best>=(hero-1)*150 then s.hero=hero
      else message(s,"최고 "..((hero-1)*150).."점에 해금") end
    elseif key=="g" or key=="tab" then
      if s.best>=400 then s.map=3-s.map else message(s,"제방은 최고 400점에 해금") end
    elseif key=="return" or key=="space" then start(s) end
    return
  end
  if s.phase=="choice" then
    if x and y>=116 and y<=231 and x>=44 and x<596 then key=tostring(1+floor((x-44)/184)) end
    if x and y>=253 and y<=300 then key="r" end
    if key=="r" and s.rerolls>0 then s.rerolls=s.rerolls-1 offer(s)
    elseif tonumber(key) then choose(s,tonumber(key),ui) end
    return
  end
  if key=="f" or (x and y<40 and x>=560) then s.speed=s.speed==1 and 2 or s.speed==2 and 4 or 1
  elseif x and y>=40 and y<316 then s.destination={x=x+s.cx,y=y+s.cy-40}
  elseif key=="space" then s.destination=nil end
end
function game.drag(s,x,y,ui)
  if s.phase=="field" and y>=40 and y<316 then s.destination={x=x+s.cx,y=y+s.cy-40} end
end

local function move(s,dt)
  local down=love.keyboard.isDown
  local x=(down("right","d") and 1 or 0)-(down("left","a") and 1 or 0)
  local y=(down("down","s") and 1 or 0)-(down("up","w") and 1 or 0)
  if x~=0 or y~=0 then s.destination=nil end
  if s.destination then
    x,y=s.destination.x-s.x,s.destination.y-s.y
    if x*x+y*y<=9 then x,y,s.destination=0,0,nil end
  end
  x,y=game.unit(x,y)
  local step=dt*(s.hero==3 and 152 or 132)*(1+0.12*s.traits[6])
  if game.walkable(s.x+x*step,s.y,s.walls) then s.x=s.x+x*step end
  if game.walkable(s.x,s.y+y*step,s.walls) then s.y=s.y+y*step end
  camera(s)
end

-- 편집한 능력치 표의 행 순서대로 새 적이 출현합니다.
local function pick(s,count)
  local total=0
  for i=1,min(count,#catalog) do total=total+catalog[i].weight end
  if total==0 then return {tag="drift",power=12,cost=36} end
  local ticket=random(s,total)
  for i=1,min(count,#catalog) do
    ticket=ticket-catalog[i].weight
    if ticket<=0 then return catalog[i] end
  end
end
local function spawn(s,kind,hp,speed,x,y)
  if not x then
    local angle=random(s,360)*pi/180
    x,y=clamp(s.x+390*cos(angle),10,W-10),clamp(s.y+220*sin(angle),10,H-10)
    if abs(x-s.x)<200 and abs(y-s.y)<140 then
      x=s.x<W/2 and W-10 or 10
    end
    if not game.walkable(x,y,s.walls) then y=12 end
  end
  s.counter=s.counter+1
  local e={id=s.counter,kind=kind,hp=hp,maxHp=hp,x=x,y=y,speed=speed,cd=1.5,flash=0,shield=0,
    radius=kind=="eye" and 25 or (kind=="crown" or kind=="nest") and 17 or kind=="heavy" and 13 or 8}
  s.enemies[#s.enemies+1]=e
  return e
end
local function waves(s,dt)
  -- 첫 관통탄이 두 적을 잇도록 짝을 지어 등장하고, 이후 측면에서 무리가 합류합니다.
  if s.time>=(s.nextPack or 0) then
    local opening=s.time<1
    s.nextPack=s.time+(opening and 2.65 or s.time<180 and 3.6 or 6)
    local offset=sin(s.time*1.5)*.42
    if s.x>W-235 or s.x>235 and floor(s.time)%2==1 then offset=offset+pi end
    for i=1,opening and 7 or 4 do
      local a=opening and (i-1)*2*pi/7+.18 or offset+(i-2.5)*.31
      for j=0,1 do
        local d=opening and 96+i*11+j*29 or 196+j*29
        local x,y=s.x+d*cos(a),s.y+d*sin(a)*.78
        if #s.enemies<240 and game.walkable(x,y,s.walls) then
          local row=pick(s,2)
          local kind=row.tag
          if kind=="eye" or kind=="crown" or kind=="nest" then kind="drift" end
          spawn(s,kind,max(1,row.power)*(1+s.time/380)*s.map^.3,min(180,row.cost),x,y)
        end
      end
    end
  end
  s.spawn=s.spawn-dt
  if s.spawn<=0 then
    local delay,types,count=game.wave(s.time)
    s.spawn=s.spawn+delay
    for _=1,count do
      if #s.enemies<300 then
        local row=pick(s,types==6 and #catalog or types)
        -- 정예와 보스는 시계가 관리합니다. 사용자 정의 분류는 추적자로 시작해요.
        local tag=row.tag
        if tag=="eye" or tag=="crown" or tag=="nest" then tag="drift" end
        spawn(s,tag,max(1,row.power)*(1+s.time/380)*s.map^0.3,min(180,row.cost))
      end
    end
  end
  if s.time>=s.nextElite and s.nextElite<540 then
    local kind=s.nextElite%180==0 and "nest" or "crown"
    spawn(s,kind,130+s.nextElite,33)
    s.nextElite=s.nextElite+90
    message(s,"정예 출현 · 처치하면 개조 기회와 전지를 얻어요")
  end
  if s.time>=540 and not s.boss then
    s.boss=true
    spawn(s,"eye",2600*s.map^0.35,30)
    message(s,"폭풍의 눈 · 탑을 이은 전류로 방어막을 끊으세요")
  end
end

local function flare(s,a,b,life,strong)
  if #s.effects<40 then s.effects[#s.effects+1]={x=a.x,y=a.y,u=b.x,v=b.y,life=life,duration=life,strong=strong} end
end

-- 과충전 중에는 별도의 충전 없이 가장 가까운 표적부터 차례로 낙뢰가 떨어집니다.
local function storm(s,dt,ui)
  if s.surge==0 then return end
  s.boltTime=s.boltTime-dt
  if s.boltTime>0 then return end
  local e=game.nearest(s.enemies,s,320)
  if not e then s.surge=0 return end
  local a=s.lastBolt or s
  flare(s,a,e,.32,true)
  flare(s,{x=e.x+sin(s.surge*5)*55,y=s.cy-16},e,.29,true)
  s.lastBolt={x=e.x,y=e.y}
  emit(s,"pop",e,aqua,.41,54)
  strike(s,e,32+min(20,s.level)*2,false,aqua)
  cue(ui,"hit",7-s.surge)
  s.surge,s.boltTime=s.surge-1,.105
end
local function arc(s,point,count,power,radius)
  local seen={}
  for i=1,count do
    local e=game.nearest(s.enemies,point,radius,seen)
    if not e then break end
    seen[e.id]=true
    strike(s,e,power,false,aqua)
    flare(s,point,e,0.17)
    point=e
  end
end
local function bullet(s,target,angle,power,pierce,back)
  if #s.shots>=500 then return end
  local dx,dy=game.unit(target.x-s.x,target.y-s.y)
  s.shots[#s.shots+1]={x=s.x,y=s.y,dx=dx*cos(angle)-dy*sin(angle),dy=dx*sin(angle)+dy*cos(angle),
    age=0,seen={},power=power,left=pierce,back=back}
end
local function fire(s,dt)
  local target=game.nearest(s.enemies,s,380)
  local reach=1+s.traits[3]*0.16
  for i,r in ipairs(s.ranks) do
    s.cooldown[i]=s.cooldown[i]-dt
    if r>0 and s.cooldown[i]<=0 and target then
      local mod=s.mods[i]
      local power=(7+r*5)*(1+0.18*s.traits[1])*(s.hero==1 and 1.12 or 1)
      local delay=({0.44,0.18,1.6,1.1,1.5,0.92})[i]
      s.cooldown[i]=delay*(1-0.12*s.traits[4])/(1+r*0.09)
      if i==1 then
        for k=-floor(r/2),floor(r/2) do bullet(s,target,k*0.15,power,1+r,false) end
      elseif i==2 then
        for n=1,r+(mod and 3 or 1) do
          local angle=s.time*5+2*pi*n/(r+(mod and 3 or 1))
          local dot={x=s.x+cos(angle)*46*reach,y=s.y+sin(angle)*46*reach}
          for _,e in ipairs(s.enemies) do
            if dist(dot,e)<(24+e.radius)^2 then strike(s,e,power,false,mint) end
          end
        end
      elseif i==3 then
        s.clouds[#s.clouds+1]={x=target.x,y=target.y,life=mod and 4 or 2.1,r=(48+6*r)*reach,cd=0,power=power*0.48}
      elseif i==4 then arc(s,s,2+r+(mod and 6 or 0),power*1.6,240*reach)
      elseif i==5 then
        local radius=(60+14*r)*reach
        for _,e in ipairs(s.enemies) do
          if dist(s,e)<radius^2 then
            strike(s,e,power*(mod and 4 or 2),false,violet)
            local dx,dy=game.unit(e.x-s.x,e.y-s.y)
            if e.radius<17 then e.x,e.y=e.x+dx*35,e.y+dy*35 end
          end
        end
        s.ring,s.ringTime=radius,0.24
      else
        bullet(s,target,0,power*1.5,14,true)
        if mod then bullet(s,target,pi,power*1.5,14,true) end
      end
    end
  end
end

-- 적의 위치를 48px 칸으로 분리해 가까운 탄만 판정합니다.
local function bins(s)
  local grid={}
  for _,e in ipairs(s.enemies) do
    local k=floor(e.x/48)+64*floor(e.y/48)
    local bucket=grid[k]
    if not bucket then bucket={} grid[k]=bucket end
    bucket[#bucket+1]=e
  end
  return grid
end
local function projectiles(s,dt,grid)
  for i=#s.shots,1,-1 do
    local b=s.shots[i]
    b.age=b.age+dt
    if b.back and b.age>0.5 then
      if not b.turn then b.seen={} b.turn=true end
      b.dx,b.dy=game.unit(s.x-b.x,s.y-b.y)
      if dist(s,b)<100 then b.left=0 end
    end
    b.x,b.y=b.x+b.dx*330*dt,b.y+b.dy*330*dt
    local cell=floor(b.x/48)+64*floor(b.y/48)
    for z=-1,1 do
      for j=-1,1 do
        local bucket=grid[cell+64*z+j]
        if bucket and b.left>0 then
          for _,e in ipairs(bucket) do
            if e.hp>0 and not b.seen[e.id] and dist(e,b)<(e.radius+4)^2 then
              b.seen[e.id]=true
              b.left=b.left-1
              strike(s,e,b.power,false,b.back and mint or amber)
              if not b.back and s.mods[1] then arc(s,b,2,b.power*0.6,90) end
              if b.left<=0 then break end
            end
          end
        end
      end
    end
    if b.age>=1.6 or b.left<=0 then table.remove(s.shots,i) end
  end
  for i=#s.clouds,1,-1 do
    local c=s.clouds[i]
    c.cd,c.life=c.cd-dt,c.life-dt
    if c.cd<=0 then
      c.cd=0.25
      for _,e in ipairs(s.enemies) do if dist(c,e)<c.r*c.r then strike(s,e,c.power,false,aqua) end end
    end
    if c.life<=0 then table.remove(s.clouds,i) end
  end
end

local function spray(s,e,count,speed)
  local x,y=game.unit(s.x-e.x,s.y-e.y)
  for i=1,count do
    local a=(i-(count+1)/2)*0.28
    s.hazards[#s.hazards+1]={x=e.x,y=e.y,dx=(x*cos(a)-y*sin(a))*speed,dy=(x*sin(a)+y*cos(a))*speed,life=5}
  end
end
local function enemies(s,dt,grid)
  for _,e in ipairs(s.enemies) do
    local x,y=game.unit(s.x-e.x,s.y-e.y)
    e.cd,e.flash,e.shield=e.cd-dt,max(0,e.flash-dt),max(0,e.shield-dt)
    local k,speed=e.kind,e.speed
    if k=="rush" or k=="crown" then
      if e.cd<=0 then e.cd,e.ax,e.ay,e.warn=3.5,x,y,1.05 end
      if e.warn and e.warn>0 then
        e.warn=e.warn-dt
        x,y,speed=e.ax,e.ay,e.warn>0.42 and 0 or 255
      end
    elseif k=="shoot" or k=="nest" then
      if dist(s,e)<170^2 then speed=0 end
      if e.cd<=0 then spray(s,e,k=="nest" and 5 or 1,105) e.cd=3.6 end
    elseif k=="eye" then
      local phase=game.bossPhase(e.hp,e.maxHp)
      if e.phase~=phase then
        e.phase=phase
        if phase>1 then e.shield=7 end
      end
      if e.cd<=0 then spray(s,e,4+phase*2,90+phase*15) e.cd=2.8-phase*0.48 end
      speed=speed+phase*10
    end
    e.x,e.y=clamp(e.x+x*speed*dt,0,W),clamp(e.y+y*speed*dt,0,H)
    local bucket=grid[floor(e.x/48)+64*floor(e.y/48)]
    if bucket then
      for _,other in ipairs(bucket) do
        if e.id>other.id and dist(e,other)<(e.radius+other.radius)^2 then
          local u,v=game.unit(e.x-other.x,e.y-other.y)
          if u==0 and v==0 then u=1 end
          e.x,e.y=e.x+u*dt*22,e.y+v*dt*22
          other.x,other.y=other.x-u*dt*22,other.y-v*dt*22
        end
      end
    end
    if s.line>0 and game.lineHit(e,s.towers[s.first],s.towers[s.second]) then strike(s,e,dt*150,true,aqua) end
    if e.hp>0 and dist(s,e)<(e.radius+8)^2 then game.hurt(s,e.radius+3) end
  end
  for i=#s.hazards,1,-1 do
    local h=s.hazards[i]
    h.x,h.y,h.life=h.x+h.dx*dt,h.y+h.dy*dt,h.life-dt
    if dist(s,h)<12^2 then game.hurt(s,9) h.life=0 end
    if h.life<=0 then table.remove(s.hazards,i) end
  end
end

local function resolve(s,dt,ui)
  local f=fx(s)
  local kills=s.kills
  for i=#s.enemies,1,-1 do
    local e=s.enemies[i]
    if e.hp<=0 then
      table.remove(s.enemies,i)
      s.kills=s.kills+1
      s.chain,s.chainTime=s.chain+1,2.8
      s.peak=max(s.peak,s.chain)
      if s.pull<=0 then s.volts=min(6,s.volts+1) end
      emit(s,"pop",e,s.pull>0 and aqua or amber,.36,e.radius>=17 and 76 or 31)
      if e.radius>=17 then f.shake=4 end
      if e.kind=="eye" then s.defeated=true
      elseif e.kind=="crown" or e.kind=="nest" then
        s.bonus,s.cells=s.bonus+1,s.cells+2
        message(s,"전지 +2 · 탑 두 곳을 방문해 전류를 이으세요")
        ui.reward(at(s,s))
      elseif e.kind=="split" and #s.enemies<299 then
        for j=-1,1,2 do spawn(s,"tiny",7,68,e.x+j*8,e.y) end
      end
      local value=e.radius>=13 and 4 or 1
      if #s.drops<180 and game.walkable(e.x,e.y,s.walls) then
        s.drops[#s.drops+1]={x=e.x,y=e.y,value=value}
      else game.gain(s,value) end
    end
  end
  if s.kills>kills then
    f.pulse=1
    f.shake=max(f.shake,s.kills-kills>1 and 1.9 or .85)
    cue(ui,"kill",s.chain)
  elseif f.hit>0 then cue(ui,"hit",min(8,1+floor(f.hit/8))) end
  f.hit=0
  if s.volts==6 and game.nearest(s.enemies,s,255) then
    s.volts,s.surge,s.boltTime,s.pull,s.lastBolt=0,6,0,1.4,nil
    f.flash,f.shake,f.stop=1,4,.055
    emit(s,"pop",s,aqua,.52,105)
    cue(ui,"thunder",s.chain)
  end
  for i=#s.drops,1,-1 do
    local d=s.drops[i]
    local r=dist(s,d)
    if r<=16^2 then
      game.gain(s,d.value)
      table.remove(s.drops,i)
      f.gem,f.pick=1,f.pick+1
      emit(s,"pop",s,mint,.23,18)
      cue(ui,"gem",f.pick)
    elseif r<(62+s.traits[2]*32)^2 or s.pull>0 and r<320^2 then
      local dx,dy=game.unit(s.x-d.x,s.y-d.y)
      local velocity=s.pull>0 and 470 or 270
      d.x,d.y=d.x+dx*dt*velocity,d.y+dy*dt*velocity
    end
  end
  for i,p in ipairs(s.towers) do
    if dist(p,s)<=28^2 and game.charge(s,i) then
      if s.line>0 then s.links=s.links+1 message(s,"전류 연결 · 20초 동안 적을 유인하세요")
      else message(s,"충전 완료 · 다른 탑으로 가세요") end
      ui.reward(at(s,p))
    end
  end
  if s.line>0 then
    s.line=max(0,s.line-dt)
    if s.line==0 then s.first,s.second=nil,nil end
  end
  s.outcome=game.result(s.hp,s.defeated)
  if s.outcome then
    s.ending=(s.outcome=="win" and "폭풍 소멸" or "관측 종료").."   ·   "..s.kills.." 처치   ·   최고 "..s.peak.." 연쇄"
  end
  if not s.outcome and s.pull<.55 and (s.pending>0 or s.bonus>0) then
    offer(s)
    if #s.choices==1 and s.choices[1]==21 then choose(s,1,ui)
    else f.level=1 cue(ui,"level",s.level) end
  end
end

local function tick(s,dt,ui)
  s.time=s.time+dt
  s.chainTime=max(0,s.chainTime-dt)
  if s.chainTime==0 then s.chain=0 end
  s.pull=max(0,s.pull-dt)
  s.safe=max(0,s.safe-dt)
  if s.hp>0 then s.hp=min(s.maxHp,s.hp+0.5*dt*s.traits[8]) end
  for i=#s.effects,1,-1 do
    local e=s.effects[i]
    e.life=e.life-dt
    if e.life<=0 then table.remove(s.effects,i) end
  end
  s.ringTime=max(0,(s.ringTime or 0)-dt)
  move(s,dt)
  waves(s,dt)
  storm(s,dt,ui)
  fire(s,dt)
  local grid=bins(s)
  projectiles(s,dt,grid)
  local health=s.hp
  enemies(s,dt,grid)
  if s.hp<health then
    ui.impact(at(s,s))
    fx(s).shake=3
    emit(s,"word",s,red,.65,18,"-"..math.ceil(health-s.hp))
  end
  resolve(s,dt,ui)
end

function game.update(s,dt,ui)
  local f=fx(s)
  advance(f,dt)
  s.notice=max(0,s.notice-dt)
  if s.phase~="field" or s.outcome then return end
  if not s.volts then -- 이전 버전의 이어하기
    s.chain,s.chainTime,s.volts,s.surge,s.pull,s.peak=0,0,0,0,0,0
  end
  if f.stop>0 then
    f.stop=max(0,f.stop-dt)
    if f.stop>0 and not s.calm then return end
  end
  s.acc=s.acc+min(dt,0.2)*s.speed
  while s.acc+1e-9>=1/60 do
    s.acc=s.acc-1/60
    tick(s,1/60,ui)
    if s.phase~="field" or s.outcome then s.acc=0 break end
  end
end

-- 지도는 카메라를 따라가고 두 정보 막대는 화면에 고정됩니다.
local function label(ui,text,x,y,w,size)
  ui.text(text,x,y,w,"center",size or 15)
end
local function panel(ui,x,y,w,h,on)
  if on then ui.box(x,y,w,h,0.10,0.42,0.45)
  else ui.box(x,y,w,h,0.12,0.18,0.29) end
end
local function tint(g,c,a) g.setColor(c[1],c[2],c[3],a or 1) end
local function shine(g,x,y,r,c,alpha)
  for j=3,1,-1 do
    tint(g,c,alpha*(4-j)*.075)
    g.circle("fill",x,y,r*j/3)
  end
end
local function glyph(g,x,y,r)
  g.polygon("fill",x+r*.36,y-r,x-r*.81,y+r*.10,x+r*.06,y+r*.10)
  g.polygon("fill",x-r*.36,y+r,x+r*.81,y-r*.10,x-r*.06,y-r*.10)
end
local function thunderbolt(g,x,y,u,v,t,alpha,strong)
  local dx,dy=u-x,v-y
  local length=math.sqrt(dx*dx+dy*dy)
  if length<2 then return end
  local width=strong and 3.4 or 1.8
  local n=min(20,3+floor(length/15))
  local points={x,y}
  for i=1,n-1 do
    local d=sin(i*38.7+floor(t*19)+u)*min(10,length*.075)
    points[#points+1]=x+dx*i/n-dy/length*d
    points[#points+1]=y+dy*i/n+dx/length*d
  end
  points[#points+1]=u
  points[#points+1]=v
  g.setLineWidth(width*4.3) g.setColor(.16,.33,1,alpha*.23) g.line(points)
  g.setLineWidth(width*2.2) g.setColor(.12,.81,1,alpha*.68) g.line(points)
  g.setLineWidth(width) g.setColor(.91,1,1,alpha) g.line(points)
  g.setLineWidth(1)
end
local function floating(ui,text,x,y,c,size,alpha)
  local w=#text*size+10
  ui.text(text,x-w/2+1,y+2,w,"center",size,{.01,.02,.08,alpha})
  ui.text(text,x-w/2,y,w,"center",size,{c[1],c[2],c[3],alpha})
end
local function impacts(s,ui,g,f)
  for _,e in ipairs(f.events) do
    local t=e.t/e.life
    local x,y,c=e.x,e.y,e.color
    if e.kind=="pop" then
      local r=e.size*(.13+.87*(1-(1-t)^3))
      local a=1-t
      shine(g,x,y,r,c,a)
      if t<.45 then
        g.setColor(1,1,1,1-t/.45)
        g.circle("fill",x,y,e.size*.24*(1-t/.45))
      end
      tint(g,c,a*a)
      g.setLineWidth(1+2*a)
      g.circle("line",x,y,r*.77)
      g.setLineWidth(1)
      for j=1,s.calm and 4 or 10 do
        local angle=e.angle+j*2.4
        local dx,dy=cos(angle),sin(angle)
        local d=r*(.57+j%4*.16)
        local u,v=x+dx*d,y+dy*d+6*t*t
        local w=2.4*a
        if j%2==0 then tint(g,c,a) else g.setColor(1,1,.9,a) end
        g.polygon("fill",u-dy*w,v+dx*w,u+dy*w,v-dx*w,u-dx*r*.36*a,v-dy*r*.36*a)
      end
    end
  end
  for _,e in ipairs(f.events) do
    if e.kind=="word" then
      local t=e.t/e.life
      local x=e.x+sin(e.angle)*t*20
      local y=clamp(e.y-28-28*t-6*sin(t*pi),s.cy+2,s.cy+248)
      floating(ui,e.text,x,y,e.color,e.size+floor(5*max(0,1-t*5)),min(1,(1-t)*3))
    end
  end
end
local function blade(g,x,y,a,c)
  shine(g,x,y,13,c,1)
  for i=0,1 do
    local dx,dy=cos(a+i*pi),sin(a+i*pi)
    tint(g,c)
    g.polygon("fill",x+dx*12,y+dy*12,x-dy*6,y+dx*6,x-dx*4,y-dy*4)
    g.setColor(.94,1,1)
    g.polygon("fill",x+dx*12,y+dy*12,x-dy*2,y+dx*2,x-dx*4,y-dy*4)
  end
end
local function sky(g,t)
  g.clear(.026,.04,.12)
  for i=1,12 do
    g.setColor(.08,.21,.36,.05)
    g.circle("fill",320,208,410-i*30)
  end
  for i=1,110 do
    g.setColor(.67,.91,1,.45+.34*sin(i+t*2))
    g.rectangle("fill",i*1543%640,i*491%360,1+i%2,1+i%2)
  end
  for j=1,3 do
    for i=0,12 do
      local x=(i*73+t*4*j)%850-100
      local y=263+j*33+sin(i*32+j)*24
      g.setColor(.11,.19,.36,.75)
      g.circle("fill",x,y,72)
      g.setColor(.028+j*.009,.058+j*.012,.145+j*.018)
      g.circle("fill",x,y+3,72)
    end
  end
end
function game.title(ui,edition,t,best,muted,resume,warning)
  local g=love.graphics
  sky(g,t)
  shine(g,482,148,151,aqua,1)
  thunderbolt(g,561,-10,486,151,t*.35,.78,true)
  thunderbolt(g,402,28,489,151,t*.35,.56,false)
  for j=1,4 do
    local x,y=480+cos(t+j*pi/2)*91,143+sin(t+j*pi/2)*88
    shine(g,x,y,13,amber,.9)
    tint(g,amber) glyph(g,x,y,8)
  end
  ui.sprite(482,148+sin(t*3)*4,130)
  ui.text("최고 기록  "..best.."     /     "..(muted and "소리 꺼짐" or "소리 켜짐"),51,39,320,"left",14,aqua)
  ui.text(edition.title,51,65,340,"left",36,amber)
  for i,text in ipairs(edition.play) do
    ui.text("0"..i,52,108+i*32,28,"left",14,aqua)
    ui.text(text,84,106+i*32,313,"left",16)
  end
  ui.box(72,257,resume and 239 or 496,47,.05,.44,.51)
  label(ui,"Enter   새 게임",72,268,resume and 239 or 496,18)
  if resume then ui.box(330,257,238,47,.24,.27,.46) label(ui,"C   이어하기",330,268,238,18) end
  label(ui,warning or "P  일시정지·저장     T  제목으로     M  소리",40,327,560,14)
end
local function menu(s,ui,g)
  local t=fx(s).clock
  sky(g,t)
  label(ui,"폭풍 관측소",0,23,640,25)
  label(ui,"피뢰사를 고르고 9분 뒤 폭풍의 눈을 쓰러뜨리세요",0,62,640,15)
  local info={"피해 +12%","체력 +30","이동 속도 +20"}
  for i=1,3 do
    local x=44+(i-1)*184
    panel(ui,x,100,178,65,s.hero==i)
    if s.hero==i then tint(g,amber) g.rectangle("line",x,100,178,65,6) end
    portrait(ui,i,x+32,132+(s.hero==i and sin(t*6)*2 or 0),54)
    label(ui,i.."  "..heroes[i],x+61,110,112,16)
    label(ui,s.best<(i-1)*150 and ((i-1)*150).."점에 해금" or info[i],x+61,137,112,13)
  end
  panel(ui,44,182,546,42,false)
  label(ui,"G   "..maps[s.map].."    /    "..(s.best<400 and "400점에 제방 해금" or "전장 바꾸기"),44,192,546,16)
  panel(ui,151,245,338,51,true)
  label(ui,"Enter    출동하기",151,258,338,19)
  label(ui,s.notice>0 and s.note or "방향키 또는 화면을 눌러 이동    ·    F 배속",0,317,640,14)
end
local function choice(s,ui,g)
  local f=fx(s)
  g.setColor(0.015,0.026,0.08,0.83)
  g.rectangle("fill",0,0,640,360)
  shine(g,320,38,136,amber,.45)
  for i=1,38 do
    local x,y=i*103%640,(i*71-f.clock*(23+i%30))%360
    tint(g,i%2==0 and amber or mint,.54)
    g.rectangle("fill",x,y,2,i%5+2)
  end
  floating(ui,s.bonus>0 and "정예 보상" or "레벨 "..(s.level-s.pending+1).."  ·  장비 선택",320,31,amber,25+(s.calm and 0 or floor(6*f.level)),1)
  label(ui,"무기 3종과 장치 3종까지 장착 · 최고 단계 무기와 짝을 모아 개조",0,77,640,14)
  for n,i in ipairs(s.choices) do
    local x=44+(n-1)*184
    local title,desc,tag
    if i<=6 then title,desc,tag=weapons[i].." "..(s.ranks[i]+1),moves[i],"짝 · "..traits[i]
    elseif i<=14 then
      local j=i-6
      title,desc,tag=traits[j].." "..(s.traits[j]+1),boosts[j],weapons[j] and "짝 · "..weapons[j] or "공용 장치"
    elseif i<=20 then title,desc,tag=mods[i-14],weapons[i-14].." 개조","특수 효과 추가"
    else title,desc,tag="휴식","체력 +30","즉시 회복" end
    local c=i<=6 and aqua or i<=14 and mint or amber
    ui.box(x,116,178,115,c[1]*.14,c[2]*.17,c[3]*.19+.09)
    tint(g,c,.72) g.rectangle("line",x,116,178,115,6)
    tint(g,c) g.rectangle("fill",x+54,115,70,3)
    local count=i<=6 and s.ranks[i]+1 or i<=14 and s.traits[i-6]+1 or 1
    for k=1,count do
      local u=x+89+(k-.5-count/2)*11
      g.polygon("fill",u-3,162,u,159,u+3,162,u,165)
    end
    label(ui,n.."   "..title,x+5,130,168,18)
    label(ui,desc,x+6,169,166,15)
    label(ui,tag,x+6,201,166,13)
  end
  panel(ui,166,253,308,43,s.rerolls>0)
  label(ui,"R    다시 뽑기  ·  "..s.rerolls.."회",166,263,308,16)
  label(ui,"숫자 키 또는 카드를 눌러 선택",0,317,640,14)
end
local function world(s,ui,g)
  g.push()
  local f=fx(s)
  local shake=s.calm and 0 or f.shake
  g.translate(-s.cx+shake*sin(f.clock*113),40-s.cy+shake*cos(f.clock*87))
  local meadow=s.map==1
  local function visible(x,y,pad)
    return x>=s.cx-pad and x<=s.cx+640+pad and y>=s.cy-pad and y<=s.cy+276+pad
  end
  -- 먼 구름은 천천히 흐르고 별빛과 수로는 월드 좌표에 머무릅니다.
  g.setColor(meadow and 0.043 or 0.085,meadow and 0.085 or 0.068,0.18)
  g.rectangle("fill",0,0,W,H)
  for i=1,32 do
    local x=(i*347+s.time*3+s.cx*0.22)%(W+240)-120
    local y=(i*157+s.cy*0.18)%(H+100)-50
    if visible(x,y,115) then
      local r=17+i%4*5
      for layer=0,1 do
        local v=y+layer*3
        if layer==0 then g.setColor(0.18,meadow and 0.39 or 0.25,0.56,0.28)
        else g.setColor(meadow and 0.074 or 0.125,meadow and 0.155 or 0.116,0.267) end
        g.ellipse("fill",x-r*1.35,v,r*1.15,r*0.48)
        g.ellipse("fill",x,v-r*0.29,r*1.35,r*0.94)
        g.ellipse("fill",x+r*1.38,v,r*0.95,r*0.55)
        g.ellipse("fill",x,v+r*0.28,r*2.62,r*0.38)
      end
      g.setColor(0.12,0.20,0.35,0.58)
      g.ellipse("fill",x+r*1.64,y+r,0.85*r,0.13*r)
    end
  end
  for i=1,250 do
    local x,y=i*193%W,i*137%H
    if visible(x,y,5) then
      local shine=0.35+0.2*sin(i+2*s.time)
      g.setColor(0.48,0.83,1,shine)
      if i%8==0 then
        g.rectangle("fill",x-3,y,7,1)
        g.rectangle("fill",x,y-3,1,7)
      else g.rectangle("fill",x,y,1+i%2,1+i%2) end
    end
  end
  g.setColor(0.36,0.77,1,0.14)
  for i=1,64 do
    local x,y=(i*157+s.time*32)%W,i*73%H
    if visible(x,y,32) then g.line(x,y,x+12+i%19,y-2) end
  end
  g.setColor(0.42,0.81,1,0.52)
  g.rectangle("line",3,3,W-6,H-6,7)
  for _,w in ipairs(s.walls) do
    local x,y,b,h=unpack(w)
    g.setColor(0.033,0.057,0.13)
    g.rectangle("fill",x-2,y-2,b+4,h+8,8)
    g.setColor(0.18,0.45,0.61)
    g.rectangle("fill",x,y,b,h,6)
    g.setColor(0.055,0.23,0.40)
    g.rectangle("fill",x+3,y+3,b-6,h-6,4)
    g.setColor(0.39,0.83,0.92,0.62)
    for row=1,floor((h-5)/14) do
      local offset=6+((row*13+s.time*8)%20)
      for u=x+offset,x+b-18,29 do
        local v=y+row*14
        g.line(u,v,u+5,v-2,u+10,v,u+15,v-1)
      end
    end
    g.setColor(0.94,0.69,0.39)
    for u=x+4,x+b-5,b-9 do
      g.rectangle("fill",u-2,y,5,6)
      g.rectangle("fill",u-2,y+h-6,5,6)
    end
  end
  if s.line>0 then
    local a,b=s.towers[s.first],s.towers[s.second]
    g.setColor(0.3,0.95,1,0.24)
    g.setLineWidth(25) g.line(a.x,a.y,b.x,b.y)
    thunderbolt(g,a.x,a.y,b.x,b.y,f.clock,1,true)
  end
  for i,p in ipairs(s.towers) do
    local active=s.cells>0 or i==s.first or i==s.second
    local c=active and amber or aqua
    local x,y=p.x,p.y
    shine(g,x,y,34,c,active and 1 or .35)
    tint(g,c,active and .9 or .26)
    g.circle("line",x,y,28)
    g.ellipse("fill",x,y+11,18,7)
    g.setColor(.05,.11,.22)
    g.ellipse("fill",x,y+9,15,6)
    g.polygon("fill",x,y-24,x+12,y-5,x,y+12,x-12,y-5)
    tint(g,c,active and 1 or .54)
    g.polygon("line",x,y-24,x+12,y-5,x,y+12,x-12,y-5)
    glyph(g,x,y-5+sin(s.time*4+i)*1.5,9)
  end
  for _,p in ipairs(s.clouds) do
    g.setColor(.23,.58,1,.16) g.circle("fill",p.x,p.y,p.r)
    g.setColor(.3,.84,1,.8) g.circle("line",p.x,p.y,p.r)
    for j=1,18 do
      local x,y=cos(j*2.4)*p.r*.86,((j*31+s.time*152)%p.r-p.r*.5)*1.6
      if x*x+y*y<p.r*p.r then
        g.line(p.x+x,p.y+y,p.x+x+4,p.y+y-9)
        if y>p.r*.42 then g.ellipse("line",p.x+x,p.y+y,5,2) end
      end
    end
  end
  for _,p in ipairs(s.drops) do
    if visible(p.x,p.y,15) then
      local x,y=p.x,p.y+sin(f.clock*5+p.x)*1.2
      local r=p.value>1 and 7 or 4.5
      local c=p.value>1 and violet or mint
      if s.pull>0 then
        local dx,dy=game.unit(p.x-s.x,p.y-s.y)
        tint(g,c,.52)
        g.polygon("fill",x-dy*3,y+dx*3,x+dy*3,y-dx*3,x+dx*24,y+dy*24)
      end
      tint(g,c,.15) g.circle("fill",x,y,r*2)
      tint(g,c) g.polygon("fill",x-r,y,x,y-r*1.3,x+r,y,x,y+r*1.3)
      g.setColor(.93,1,1) g.polygon("fill",x-r,y,x,y-r*1.3,x,y+1)
      g.setColor(.12,.34,.49,.68) g.polygon("fill",x,y+1,x+r,y,x,y+r*1.3)
    end
  end
  for _,e in ipairs(s.enemies) do
    local x,y,r,k=e.x,e.y,e.radius,e.kind
    if e.warn and e.warn>0.42 then
      local u,v=x+e.ax*110,y+e.ay*110
      g.setColor(1,0.32,0.24,0.22)
      g.setLineWidth(2*r) g.line(x,y,u,v) g.setLineWidth(1)
      g.setColor(1,0.74,0.36)
      g.line(x,y,u,v)
    end
    if visible(x,y,r+15) then
      local flash=e.flash>0
      local scale=1+e.flash*3.4
      g.setColor(.01,.02,.07,.58)
      g.ellipse("fill",x,y+r,r*.93,r*.37)
      if r>=17 then
        shine(g,x,y,r*1.7,red,.84)
        ui.prop(x,y,r*2.4*scale)
        g.setColor(.02,.035,.12)
        g.rectangle("fill",x-r-1,y-r-11,2*r+2,5)
        g.setColor(1,.67,.21)
        g.rectangle("fill",x-r,y-r-10,2*r*e.hp/e.maxHp,3)
        if e.shield>0 then g.setColor(.5,.85,1) g.circle("line",x,y,r+6) end
      elseif sheet then
        local size=(k=="tiny" and 16 or r*2+6)*scale
        local dx=s.x<x and -1 or 1
        local lift=sin(f.clock*7+e.id)*1.25
        g.setColor(1,1,1)
        g.draw(sheet,foes[k] or foes.drift,floor(x),floor(y+lift),0,
          dx*size/frameWidth,size/frameHeight,frameWidth/2,frameHeight/2)
      end
      if flash then
        g.setColor(1,1,1,min(.85,e.flash*12))
        g.circle("fill",x,y,r*scale)
      end
    end
  end
  for _,b in ipairs(s.shots) do
    if b.back then blade(g,b.x,b.y,b.age*21,violet)
    else
      local x,y,dx,dy=b.x,b.y,b.dx,b.dy
      shine(g,x,y,11,amber,1)
      for j=1,3 do
        local w=6-j*1.65
        if j==1 then g.setColor(1,.32,.04,.44)
        elseif j==2 then tint(g,amber)
        else g.setColor(1,1,.87) end
        local len=48-j*9
        g.polygon("fill",x-dy*w,y+dx*w,x+dy*w,y-dx*w,x-dx*len,y-dy*len)
      end
      g.setColor(1,1,.9) g.circle("fill",x,y,2.5)
    end
  end
  for _,e in ipairs(s.effects) do
    thunderbolt(g,e.x,e.y,e.u,e.v,f.clock,min(1,e.life*1.65/(e.duration or .17)),e.strong)
  end
  if s.destination then
    tint(g,mint,.8) g.circle("line",s.destination.x,s.destination.y,9)
  end
  if s.ringTime and s.ringTime>0 then
    local radius=s.ring*(1-s.ringTime/.24)
    tint(g,violet,.19) g.circle("fill",s.x,s.y,radius)
    g.setLineWidth(4) tint(g,violet) g.circle("line",s.x,s.y,radius)
    g.setLineWidth(1) g.setColor(1,.9,1) g.circle("line",s.x,s.y,radius*.87)
  end
  if s.ranks[2]>0 then
    local count=s.ranks[2]+(s.mods[2] and 3 or 1)
    for i=1,count do
      local angle=s.time*5+2*pi*i/count
      local reach=46*(1+s.traits[3]*.16)
      for j=1,6 do
        tint(g,mint,.42-j*.06)
        g.circle("fill",s.x+cos(angle-.08*j)*reach,s.y+sin(angle-.08*j)*reach,8-j)
      end
      blade(g,s.x+cos(angle)*reach,s.y+sin(angle)*reach,angle*3,mint)
    end
  end
  impacts(s,ui,g,f)
  for _,b in ipairs(s.hazards) do
    tint(g,red,.34) g.circle("fill",b.x,b.y,8)
    tint(g,red) g.circle("fill",b.x,b.y,5)
    g.setColor(1,.96,.76) g.circle("fill",b.x,b.y,2.5)
  end
  g.setColor(.01,.03,.09,.72) g.ellipse("fill",s.x,s.y+13,14,4)
  if s.safe>0 then tint(g,red,.9) g.circle("line",s.x,s.y,21) end
  shine(g,s.x,s.y,24+f.gem*12,s.pull>0 and aqua or amber,.65+f.gem)
  portrait(ui,s.hero,s.x,s.y-3+1.4*sin(f.clock*7),36)
  g.pop()
  if f.flash>0 and not s.calm then
    g.setColor(.41,.86,1,f.flash^3*.16)
    g.rectangle("fill",0,40,640,276)
  end
  if (s.chain or 0)>1 or (s.pull or 0)>0 then
    local c=s.pull>0 and aqua or amber
    local size=21+floor(f.pulse*5)
    floating(ui,s.chain>1 and s.chain.." 연쇄" or "낙뢰",62,50,c,size,1)
    tint(g,c,.3) g.rectangle("fill",19,83,86,3)
    tint(g,c) g.rectangle("fill",19,83,86*s.chainTime/2.8,3)
    if s.pull>0 then floating(ui,"과충전!",62,90,aqua,16,1) end
  end
  -- 전지를 받으면 화면 밖의 탑까지 가는 길을 보여 줍니다.
  if s.cells>0 or s.line>0 or s.boss then
    g.setColor(0.015,0.046,0.09,0.82)
    g.rectangle("fill",513,47,120,72,6)
    g.setColor(0.26,0.5,0.6)
    for _,r in ipairs(s.walls) do g.rectangle("fill",519+r[1]/10,53+r[2]/10,r[3]/10,r[4]/10) end
    for i,p in ipairs(s.towers) do
      g.setColor(1,0.83,0.32)
      g.circle((i==s.first or i==s.second) and "fill" or "line",519+p.x/10,53+p.y/10,3)
    end
    g.setColor(1,0.35,0.50)
    for _,e in ipairs(s.enemies) do
      if e.kind=="eye" then g.circle("fill",519+e.x/10,53+e.y/10,5) end
    end
    g.setColor(0.5,1,0.8)
    g.circle("fill",519+s.x/10,53+s.y/10,2.5)
  end
end

function game.draw(s,ui)
  local g=love.graphics
  if s.phase=="select" then menu(s,ui,g) return end
  world(s,ui,g)
  ui.box(0,0,640,40,0.035,0.07,0.12)
  ui.box(0,316,640,44,0.035,0.07,0.12)
  ui.box(10,28,116,5,0.24,0.19,0.27)
  ui.box(10,28,116*max(0,s.hp)/s.maxHp,5,0.94,0.38,0.47)
  ui.box(140,28,110,5,0.12,0.30,0.30)
  ui.box(140,28,110*min(1,s.xp/s.need),5,0.27,0.89,0.68)
  label(ui,"체력 "..math.ceil(s.hp).."/"..s.maxHp,10,5,116,14)
  label(ui,"성장 "..s.level.."   "..s.xp.."/"..s.need,140,5,110,14)
  label(ui,string.format("%02d:%02d",floor(s.time/60),floor(s.time%60)),263,8,74,17)
  label(ui,"처치 "..s.kills,340,9,85,15)
  label(ui,s.line>0 and "전류 "..math.ceil(s.line).."초" or "전지 "..s.cells,435,9,104,15)
  panel(ui,560,5,73,30,true)
  label(ui,"F   ×"..s.speed,560,9,73,15)
  local gear={}
  for i,v in ipairs(s.ranks) do if v>0 then gear[#gear+1]=s.mods[i] and mods[i] or weapons[i]..v end end
  for i,v in ipairs(s.traits) do if v>0 then gear[#gear+1]=traits[i]..v end end
  local f=fx(s)
  if f.gem>0 then
    g.setColor(.6,1,.86,f.gem*.8) g.rectangle("fill",140,28,110,5)
  end
  local powered=(s.pull or 0)>0
  tint(g,powered and aqua or amber) glyph(g,17,330,9)
  for i=1,6 do
    local x=25+i*14
    if powered then tint(g,aqua)
    elseif i<=(s.volts or 0) then tint(g,amber)
    else g.setColor(.21,.25,.36) end
    g.polygon("fill",x-6,325,x+5,325,x+1,335,x-10,335)
  end
  label(ui,table.concat(gear,"  ·  "),132,317,400,14)
  ui.text(s.calm and "V  연출 약" or "V  연출 강",550,321,82,"center",13,aqua)
  local tip=s.cells>0 and "금색 탑 두 곳을 방문하세요" or "9분 생존 후 보스 처치 · 초록 조각을 모으세요"
  if s.volts==6 then tip="충전 완료 · 가까운 적에게 낙뢰가 떨어져요" end
  if s.boss then tip="폭풍의 눈을 쓰러뜨리세요 · 보호막은 전류에 닿으면 사라져요" end
  label(ui,s.notice>0 and s.note or tip,8,337,624,13)
  if s.phase=="choice" then choice(s,ui,g) end
end
return game
