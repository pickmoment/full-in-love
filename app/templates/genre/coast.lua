local game = {levels=6, goal="해안 도로를 벗어나지 않고 체크포인트 세 곳을 지나세요.", controls="좌우 / 차선 터치 · 아래 방향키 또는 브레이크 버튼"}
local length=1600
local checkpoints={400,900,1400}
local function clamp(v, lo, hi) return math.max(lo,math.min(hi,v)) end

function game.center(distance, level)
  return 320
end

function game.speed(offRoad, braking)
  return 85
end

function game.cross(s, previous)
  return false
end

function game.record(elapsed,outside)
  return elapsed
end

function game.new(level)
  return {level=level,x=game.center(0,level),distance=0,next=1,time=20-math.min(level-1,3)*2-math.max(0,level-4),outside=0,elapsed=0,brake=0}
end
function game.press(s,key,x,y)
  if x and y>=311 and x>=450 then s.brake=0.6
  elseif x then s.x=clamp(x,28,612) end
end
function game.update(s,dt,ui)
  -- A gentle crosswind means a parked steering wheel cannot clear the course.
  s.x=s.x-(12+s.level*1.5)*dt
  if love.keyboard.isDown("left") then s.x=s.x-245*dt end
  if love.keyboard.isDown("right") then s.x=s.x+245*dt end
  s.x=clamp(s.x,28,612)
  local center=game.center(s.distance,s.level)
  local offRoad=math.abs(s.x-center)>86
  if offRoad and not s.offRoad then ui.impact(s.x,274,true) end
  s.offRoad=offRoad
  s.brake=math.max(0,s.brake-dt)
  local old=s.distance
  s.distance=math.min(length,s.distance+game.speed(offRoad, love.keyboard.isDown("down") or s.brake>0)*dt)
  s.elapsed=s.elapsed+dt
  s.outside=s.outside+(offRoad and dt or 0)
  s.time=s.time-dt
  if game.cross(s,old) then ui.reward(s.x,260) end
  if checkpoints[s.next] and s.distance>=checkpoints[s.next] then s.missed=true s.outcome="lose"
  elseif s.time<=0 then s.outcome="lose"
  elseif s.distance>=length then s.outcome=s.next>3 and "win" or "lose" end
end
function game.draw(s,ui)
  local g=love.graphics
  g.setColor(0.07,0.24,0.33)
  g.rectangle("fill",12,48,616,262)
  for i=1,30 do
    local x,y=18+(i*37)%580,54+(i*71+s.distance*0.4)%249
    g.setColor(0.19,0.42,0.49)
    g.line(x,y,x+14,y)
  end
  for y=49,306,3 do
    local ahead=(260-y)*1.5
    local cx=game.center(s.distance+ahead,s.level)
    g.setColor(0.23,0.36,0.36)
    g.rectangle("fill",cx-119,y,238,4)
    g.setColor(0.95,0.61,0.36)
    if math.floor((s.distance+ahead)/24)%2==0 then g.setColor(0.86,0.91,0.84) end
    g.rectangle("fill",cx-94,y,188,4)
    g.setColor(0.18,0.24,0.34)
    g.rectangle("fill",cx-87,y,174,4)
    if math.floor((s.distance+ahead)/32)%2==0 then g.setColor(0.78,0.86,0.89) g.rectangle("fill",cx-2,y,4,4) end
  end
  for i,d in ipairs(checkpoints) do
    local y=260-(d-s.distance)/1.5
    if y>55 and y<280 then
      local cx=game.center(d,s.level)
      ui.box(cx-88,y,176,5,i<s.next and 0.25 or 0.91,0.79,0.51)
      ui.prop(cx+105,y-8,36)
    end
  end
  if math.abs(s.x-game.center(s.distance,s.level))>86 then ui.text("도로 이탈",496,84,112) end
  ui.text(string.format("%.1f초",game.record(s.elapsed,s.outside)),500,58,110)
  ui.motion(s.x,282,25)
  ui.sprite(s.x,260,47)
  ui.text(math.ceil(math.max(s.time,0)).."초  ·  통과 "..(s.next-1).."/3",23,58,214)
end
function game.buttons(ui)
  ui.text("바람 ←  ·  좌우 또는 도로 터치로 조향",19,325,410)
  ui.box(450,315,178,39,0.21,0.34,0.50)
  ui.text("브레이크",450,324,178,"center")
end
function game.summary(s) return (s.missed and "표시선 놓침" or "통과 "..(s.next-1).."/3")..string.format("  ·  %.2f초 + 벌점 %.2f초  ·  기록 %.2f초",s.elapsed,s.outside/2,game.record(s.elapsed,s.outside)) end
return game
