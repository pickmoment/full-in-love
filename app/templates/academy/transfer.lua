local g=love.graphics
local x,time,ghost,finished,active,first,last,dir
local function reset()
  x,time,ghost,finished,active,dir=0,0,0,false,false,0
  last={time=0,x=0,seq=0}
  first=last
end
function love.load() g.setFont(g.newFont("assets/ko.ttf",16)) reset() end
function love.keypressed(k)
  if k=="space" then reset() active=true elseif k=="r" then reset() end
end
local function simulate(d,dt)
  time=time+dt
  local old=x
  if not finished then
    x=advance(x,d,dt)
    if crossed(old,x,meters(500,50)) then finished=true end
  end
  local seq=math.floor(time*5)
  if seq>last.seq then
    first=last
    last=accept(last,{x=x,time=time,seq=seq})
    last=accept(last,first)
  end
  ghost=sample(first,last,time-0.2)
end
function love.update(dt)
  dir=axis(love.keyboard.isDown("left"),love.keyboard.isDown("right"))
  if active then simulate(dir,math.min(dt,0.05)) end
end
function love.draw()
  sky("이식 실험    같은 레이스, 세 엔진",finished and "도착!    R 초기화" or "Space 출발   /   ← → 이동    /   R 초기화")
  g.printf("방향 "..dir.."   기록 #"..last.seq,360,13,260,"right")
  for i,v in ipairs({x,ghost}) do
    local y=i*100+46
    g.setColor(0.12,0.19,0.32)
    g.rectangle("fill",42,y-25,556,50,14)
    g.setColor(0.47,0.65,0.85)
    for j=0,10 do g.line(70+j*50,y-6,70+j*50,y+6) end
    g.setColor(1,0.83,0.4)
    g.line(570,y-22,570,y+22)
    if i==1 then g.setColor(0.36,1,0.84) else g.setColor(0.69,0.59,1) end
    local a=70+v*50
    g.polygon("fill",a-15,y-13,a+17,y,a-15,y+13,a-8,y)
    g.print((i==1 and "내 차   " or "유령   ")..string.format("%.2f m",v),48,y-53)
  end
  g.printf("결승선 "..meters(500,50).." m",337,62,252,"right")
end
