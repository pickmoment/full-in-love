local game = {levels=6, goal="발판 사이를 뛰어넘어 봉투를 모아 우체통에 넣으세요.", controls="좌우와 Space · 터치는 아래 이동/점프 버튼"}
local maps={
  {{20,275,151},{212,255,103},{355,222,110},{505,262,110}},
  {{20,275,135},{192,234,99},{335,203,89},{472,237,143}},
  {{20,275,118},{179,224,93},{319,179,91},{456,214,159}},
  {{20,275,119},{198,224,78},{345,257,72},{490,213,126}},
  {{20,275,108},{186,226,79},{339,176,70},{500,222,115}},
  {{20,275,102},{194,222,68},{342,172,65},{491,128,124}}
}

function game.jump(s)
  return false
end

function game.land(oldY,newY,x,platform)
  return false
end

function game.delivery(s)
  return false
end

function game.rescue(s)
  return false
end

function game.fall(vy,dt)
  return vy+760*dt
end

function game.shadow(s)
  return nil
end

function game.graceTime(s,wasGround,dt)
  return 0
end

function game.takeoff(s,ui)
  if s.buffer>0 and game.jump(s) then s.buffer=0 ui.impact(s.x,s.y) end
end

function game.collect(s,i,x,y,ui)
  if s.ground and not s.items[i] and math.abs(s.x-x)<25 then
    s.items[i],s.last=true,i
    s.carried,s.dir=s.carried+1,0
  end
end

function game.new(level)
  return {x=54,y=275,vy=0,ground=true,dir=0,platforms=maps[level],items={},carried=0,buffer=0,grace=0}
end
function game.press(s,key,x,y,ui)
  if x and y>=312 then
    if x<213 then s.dir=s.dir==-1 and 0 or -1 return end
    if x>426 then s.dir=s.dir==1 and 0 or 1 return end
    key="space"
  end
  if key=="space" or key=="up" then
    s.buffer=0.12
    game.takeoff(s,ui)
  end
  if key=="down" then s.dir=0 end
end
function game.update(s,dt,ui)
  local axis=(love.keyboard.isDown("right") and 1 or 0)-(love.keyboard.isDown("left") and 1 or 0)
  if axis==0 then axis=s.dir end
  s.x=math.max(25,math.min(615,s.x+axis*205*dt))
  local wasGround=s.ground
  s.vy=game.fall(s.vy,dt)
  local nextY=s.y+s.vy*dt
  s.ground=false
  for _,p in ipairs(s.platforms) do
    if game.land(s.y,nextY,s.x,p) then nextY,s.vy,s.ground=p[2],0,true break end
  end
  s.y=nextY
  s.grace=game.graceTime(s,wasGround,dt)
  s.buffer=math.max(0,s.buffer-dt)
  game.takeoff(s,ui)
  for i=2,3 do
    local p=s.platforms[i]
    game.collect(s,i,p[1]+p[3]/2,p[2]-24,ui)
  end
  if s.x<=25 or s.x>=615 then s.dir=0 end
  if s.y>306 then
    if not game.rescue(s) then s.outcome="lose" end
  elseif game.delivery(s) then s.outcome="win" end
end
function game.draw(s,ui)
  local g=love.graphics
  g.setColor(0.23,0.44,0.55)
  g.circle("fill",517,105,32)
  for i=0,8 do
    local x=18+i*78-s.x/24
    g.setColor(0.12,0.24,0.34)
    g.polygon("fill",x-90,310,x,152+(i*29)%61,x+90,310)
    g.setColor(0.16,0.32,0.39)
    g.polygon("fill",x-80,310,x+20,218+(i*13)%39,x+115,310)
  end
  for i,p in ipairs(s.platforms) do
    ui.box(p[1]+4,p[2]+5,p[3]-8,14,0.19,0.36,0.45)
    ui.box(p[1],p[2],p[3],10,0.32,0.61,0.63)
    if i>1 and i<4 and not s.items[i] then
      ui.prop(p[1]+p[3]/2,p[2]-24,32)
    end
  end
  local p=s.platforms[4]
  ui.box(565,p[2]-39,33,10,0.98,0.67,0.38)
  ui.box(570,p[2]-32,23,32,0.95,0.39,0.39)
  local floorY=game.shadow(s)
  if floorY and not s.ground then
    g.setColor(0.04,0.11,0.2,0.65)
    g.ellipse("fill",s.x,floorY+2,12,3)
  end
  local left=s.dir<0 or love.keyboard.isDown("left")
  ui.motion(s.x+(left and 18 or -18),s.y-18,28,nil,left and math.pi or 0)
  ui.sprite(s.x,s.y-18,42)
  ui.text("봉투 "..s.carried.." / 2"..(s.saved and "   ·   구조 사용" or ""),26,58)
end
function game.buttons(ui)
  for i,t in ipairs({"← 왼쪽","점프","오른쪽 →"}) do
    ui.box((i-1)*213+6,315,200,39,0.19,0.29,0.44)
    ui.text(t,(i-1)*213+6,325,200,"center")
  end
end
function game.summary(s) return "봉투 "..s.carried.." / 2  ·  발판 가운데의 봉투를 모아요." end
return game
