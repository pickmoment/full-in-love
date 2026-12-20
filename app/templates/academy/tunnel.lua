local g=love.graphics
local cam,doors,passed,state,time
local function reset()
  cam,doors,passed,state,time={x=0,y=0,z=0},{},0,"ready",0
  for i=1,8 do doors[i]={x=math.sin(i*1.6)*1.7,y=math.cos(i*2)*1.3,z=i*9} end
end
function love.load() g.setFont(g.newFont("assets/ko.ttf",15)) reset() end
function love.keypressed(k)
  if k=="r" then reset() elseif k=="space" then reset() state="play" end
end
local function axis(a,b)
  return (love.keyboard.isDown(a) and 1 or 0)-(love.keyboard.isDown(b) and 1 or 0)
end
function love.update(dt)
  dt=math.min(dt,0.05)
  if state~="play" then return end
  time=time+dt
  local x,y=velocity(axis("right","left"),axis("up","down"),3)
  fly(cam,x,y,dt)
  local p=doors[passed+1]
  if p and cam.z>=p.z then
    if gate(cam,p,time*0.5) then
      passed=passed+1
      if passed==#doors then state="win" end
    else state="miss" end
  end
end
local function line(a,b)
  a,b=clip(a,b,0.35)
  if not a then return end
  local x,y=project(a,260)
  local u,v=project(b,260)
  if x and u then g.line(x,y,u,v) end
end
local function ring(p,z)
  local points=corners(1.2,z)
  for i,v in ipairs(points) do
    local r=roll(v,time*0.5)
    points[i]=relative({x=r.x+p.x,y=r.y+p.y,z=r.z+p.z},cam)
  end
  for i,v in ipairs(points) do line(v,points[i%4+1]) end
  return points
end
function love.draw()
  local tips={ready="Space 출발   /   방향키로 조준점을 문 중앙에 맞추세요",play="방향키 이동    /    R 다시 준비",miss="문을 놓쳤어요!    Space 재도전",win="여덟 문 통과!    Space 다시 비행"}
  sky("3D · 01    성운을 지나는 여덟 문",tips[state])
  g.printf("통과  "..passed.." / 8",320,13,300,"right")
  g.setScissor(0,45,640,279)
  for i=8,1,-1 do
    local p=doors[i]
    if i==passed+1 then g.setColor(1,0.73,0.26) g.setLineWidth(3)
    else g.setColor(0.4,0.69,1,0.75) g.setLineWidth(1) end
    local a,b=ring(p,0),ring(p,0.65)
    if #a==0 then
      local x,y=project(relative(p,cam),260)
      if x then g.circle("fill",x,y,4) end
    end
    for j,v in ipairs(a) do line(v,b[j]) end
  end
  g.setLineWidth(2) g.setColor(0.45,1,0.85)
  g.circle("line",320,180,8) g.line(302,180,338,180) g.line(320,162,320,198)
  g.setColor(0.08,0.12,0.24,0.93) g.rectangle("fill",10,56,124,160,8)
  g.setColor(0.77,0.86,1) g.print("위에서 본 길",25,61)
  for i,p in ipairs(doors) do
    if i==passed+1 then g.setColor(1,0.72,0.25) else g.setColor(0.38,0.55,0.85) end
    g.line(56+p.x*13,205-p.z*1.55,88+p.x*13,205-p.z*1.55)
  end
  g.setColor(0.4,1,0.82) g.circle("fill",72+cam.x*13,205-cam.z*1.55,4)
  g.setScissor()
end
