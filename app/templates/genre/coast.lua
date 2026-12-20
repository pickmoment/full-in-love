local game = {levels=6, goal="세 게이트를 차례로 지나 출발선으로 돌아오세요.", controls="← → 회전 · 놓으면 방향 유지 · ↓ 제동 · R 복귀"}
local track=require("track")
local carX,carY=320,179
local function clamp(v, lo, hi) return math.max(lo,math.min(hi,v)) end

-- 지도 좌표 {x,y,코너를 깎을 거리}입니다. 출발선 (0,0)에서 위쪽으로 출발해요.
local layouts={
  {name="모래섬",laps=1,{0,0},{0,-340,220},{640,-340,220},{640,340,220},{0,340,220}},
  {name="방파제",laps=1,{0,0},{0,-380},{380,-380},{810,-90,210},{810,320},{0,320}},
  {name="등대 곶",laps=1,{0,0},{0,-360},{810,-360},{810,-40,135},{405,-40,145},{405,350},{0,350}},
  {name="파도 만",laps=2,{0,0},{0,-340},{330,-340},{540,-115},{910,-115},{910,375},{530,375},{315,155},{0,320}},
  {name="쌍둥이 항구",laps=2,{0,0},{0,-400},{950,-400},{950,-110},{310,-110},{310,145},{950,145},{950,430},{0,430}},
  {name="해협 그랑프리",laps=2,{0,0},{0,-355},{305,-355},{305,80},{590,80},{590,-415},{1050,-415},{1050,60},{790,410,205},{0,410}}
}

function game.corner(a,b,c,t)
  return a+(c-a)*t
end

function game.speed(offRoad, braking)
  return 85
end

function game.cross(s,previous)
  return false
end

function game.record(elapsed,outside)
  return elapsed
end

function game.steer(angle,axis,dt)
  return angle+axis*math.rad(105)*dt
end

function game.accelerate(speed,target,dt)
  return target
end

function game.bend(s)
  return 0
end

function game.boost(s,braking,dt)
  return 0
end

function game.split(s,ui)
  ui.reward(carX,carY)
end

function game.lap(s)
  s.laps=s.laps+1
end

function game.new(level)
  local route=track.build(layouts[level],game.corner)
  return {level=level,route=route,x=0,y=0,distance=0,offset=0,next=1,laps=0,lapStart=0,
    time=math.ceil(route.length*route.laps/(85+level*3)),outside=0,elapsed=0,offRoad=false,
    angle=0,axis=0,braking=false,speed=152,charge=0,stamp=0,splits={}}
end

-- 복귀할 때도 놓친 게이트를 건너뛸 수 없어요.
function game.press(s,key,x,y)
  if key~="r" and not (x and y>=311 and x>=510) then return end
  s.distance=clamp(s.distance,0,s.route.length*s.next/4-60)
  local px,py,dx,dy=track.at(s.route,s.distance)
  s.x,s.y,s.angle=px,py,math.atan2(dx,-dy)
  s.speed,s.charge,s.offset=82,0,0
  s.offRoad,s.reverse,s.missed=false,false,false
  s.elapsed,s.time=s.elapsed+2,s.time-2
end

local function controls()
  local left=love.keyboard.isDown("left")
  local right=love.keyboard.isDown("right")
  local braking=love.keyboard.isDown("down")
  local function button(x,y)
    if y<311 then return end
    if x<170 then left=true
    elseif x<340 then right=true
    elseif x<510 then braking=true end
  end
  if love.mouse.isDown(1) then button(love.mouse.getPosition()) end
  for _,id in ipairs(love.touch.getTouches()) do button(love.touch.getPosition(id)) end
  return (right and 1 or 0)-(left and 1 or 0),braking
end

function game.update(s,dt,ui)
  game.drive(s,dt,ui,controls())
end

function game.drive(s,dt,ui,axis,braking)
  s.axis,s.braking=axis,braking
  s.angle=game.steer(s.angle,axis,dt)
  local target=game.speed(s.offRoad,braking)+game.boost(s,braking,dt)
  s.speed=game.accelerate(s.speed,target,dt)
  -- 방향이 0일 때 북쪽, π/2일 때 동쪽, π일 때 남쪽으로 달려요.
  local travel=s.speed*dt
  s.x=s.x+math.sin(s.angle)*travel
  s.y=s.y-math.cos(s.angle)*travel

  local old=s.distance
  local distance,offset,cx,cy=track.project(s.route,s.x,s.y,old)
  s.distance,s.offset=distance,offset
  -- 가드레일을 넘어 다른 직선 구간으로 지름길을 낼 수 없게 해요.
  local limit=track.half+20
  if offset>limit then
    s.x,s.y=cx+(s.x-cx)*limit/offset,cy+(s.y-cy)*limit/offset
    s.offset=limit
  end
  local offRoad=s.offset>track.half
  if offRoad and not s.offRoad then
    ui.impact(carX-math.sin(s.angle)*10,carY+math.cos(s.angle)*10,true)
  end
  s.offRoad=offRoad
  local _,_,dx,dy=track.at(s.route,distance)
  s.reverse=math.sin(s.angle)*dx-math.cos(s.angle)*dy< -0.2
  s.elapsed=s.elapsed+dt
  s.outside=s.outside+(offRoad and dt or 0)
  s.time=s.time-dt
  if s.time<=0 then s.outcome="lose" return end
  if game.cross(s,old) then
    game.split(s,ui)
    if s.next==5 then
      game.lap(s)
      s.distance=s.distance-s.route.length
      s.next=1
      if s.laps==s.route.laps then s.outcome="win" end
    end
  end
  s.missed=s.distance>=s.route.length*s.next/4
end

function game.draw(s,ui)
  track.draw(s,ui,carX,carY)
  local tail=s.charge>=0.8 and 16 or 14
  local exhaustX,exhaustY=carX-math.sin(s.angle)*tail,carY+math.cos(s.angle)*tail
  ui.motion(exhaustX,exhaustY,s.charge>=0.8 and 28 or 17,nil,s.angle)
  ui.sprite(carX,carY,32,s.angle)

  track.map(s,ui)
  ui.box(20,55,141,98,0.05,0.11,0.18)
  ui.text(s.route.name,29,60,126)
  ui.text("랩 "..math.min(s.laps+1,s.route.laps).."/"..s.route.laps.."  ·  "..math.ceil(math.max(0,s.time)).."초",29,85,130)
  ui.text(string.format("기록 %.2f",game.record(s.elapsed,s.outside)),29,110,130)
  ui.box(29,139,122,5,0.19,0.31,0.35)
  if s.charge>0 then ui.box(29,139,122*s.charge/0.8,5,0.99,0.73,0.24) end
  local turn=game.bend(s)
  local notice=s.missed and "놓침 · R 복귀" or s.reverse and "역주행" or s.offRoad and "코스 이탈"
  if notice or turn~=0 then
    ui.box(20,158,141,32,notice and 0.61 or 0.07,0.23,0.26)
    ui.text(notice or (turn<0 and "← 좌회전" or "우회전 →"),20,163,141,"center")
  end
  if #s.splits>0 then
    ui.box(20,270,166,32,0.05,0.11,0.18)
    ui.text(string.format("%d구간  %.2f초",(#s.splits-1)%4+1,s.splits[#s.splits]),29,275,152)
  end
  if s.bestLap then
    ui.box(454,270,166,32,0.05,0.11,0.18)
    ui.text(string.format("최고 랩 %.2f초",s.bestLap),454,275,166,"center")
  end
end

function game.buttons(ui,s)
  local pressed={s.axis<0,s.axis>0,s.braking}
  for i,label in ipairs({"← 왼쪽","오른쪽 →","↓ 브레이크","복귀 R +2초"}) do
    local x=(i-1)*170+5
    local width=i==4 and 120 or 160
    ui.box(x,315,width,39,0.21,pressed[i] and 0.57 or 0.34,0.50)
    ui.text(label,x,324,width,"center")
  end
end
function game.summary(s)
  local best=s.bestLap and string.format("  ·  최고 랩 %.2f초",s.bestLap) or ""
  return s.route.name.."  ·  "..s.laps.."/"..s.route.laps.."랩"..best..
    string.format("\n기록 %.2f초  (이탈 벌점 %.2f초 포함)",game.record(s.elapsed,s.outside),s.outside/2)
end
return game
