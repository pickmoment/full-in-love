local g=love.graphics
local ball,rest,active,won,px,py,ax,ay
local function reset()
  ball={x=60,y=268,vx=0,vy=0}
  rest,active,won,px,py=0,false,false,60,268
  ax,ay=460,65
end
local function aim()
  local x,y=unit(ax-60,ay-268)
  local vx,vy=launch(math.atan2(y,x),425)
  return {x=60,y=268,vx=vx,vy=vy},x,y
end
local function advance(b)
  fall(b,1/120)
  if b.y>311 then
    b.y=311
    b.vx,b.vy=bounce(b.vx,b.vy,0,-1,0.68)
    b.vx=drag(b.vx,25)
  end
end
function love.load() g.setFont(g.newFont("assets/ko.ttf",15)) reset() end
function love.keypressed(k) if k=="r" then reset() end end
function love.mousemoved(x,y) if not active then ax,ay=x,y end end
function love.mousepressed(x,y,button)
  if button==1 then
    reset()
    ax,ay=x,y
    ball=aim()
    active=true
  end
end
function love.update(dt)
  if not active or won then return end
  local n
  n,rest=clock(rest,math.min(dt,0.1))
  for i=1,n do
    px,py=ball.x,ball.y
    advance(ball)
    if (ball.x-542)^2+(ball.y-216)^2<=32^2 then won=true break end
    if ball.x>660 or ball.x< -20 or (ball.y==311 and math.abs(ball.vy)<2 and ball.vx==0) then active=false break end
  end
end
function love.draw()
  sky("01    달빛 투석장",won and "명중!   R  다시 준비" or "마우스 조준   /   클릭 발사   /   R 초기화")
  g.setColor(0.16,0.26,0.46)
  for i=0,10 do g.line(i*64,58,i*64,318) end
  for i=1,6 do g.line(0,318-i*44,640,318-i*44) end
  g.setColor(1,0.78,0.36)
  g.circle("line",542,216,32) g.circle("fill",542,216,23)
  g.setColor(0.13,0.16,0.31) g.circle("fill",551,209,20)
  local b,x,y=aim()
  g.setColor(0.43,1,0.85)
  g.line(60,268,60+x*44,268+y*44)
  for i=1,360 do
    advance(b)
    if i%6==0 then g.circle("fill",b.x,b.y,1.7) end
  end
  g.line(0,318,640,318)
  g.setColor(1,0.52,0.62)
  g.circle("fill",lerp(px,ball.x,rest*120),lerp(py,ball.y,rest*120),7)
  g.print(string.format("법선 속도   %.1f",dot(ball.vx,ball.vy,0,-1)),445,16)
end
