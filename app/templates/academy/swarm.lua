local g=love.graphics
local bugs,pool,saved,checked,won,show,px,py,time
local function reset()
  bugs,pool,saved,checked,won,px,py,time={},{},0,120,false,320,180,0
  for i=1,120 do bugs[i]={x=18+i*113%600,y=65+i*i*19%235,mode="roam"} end
  for i=1,24 do pool[i]={life=0} end
end
function love.load() g.setFont(g.newFont("assets/ko.ttf",15)) reset() end
local function react(a)
  local prev=a.mode
  if prev=="safe" then return end
  a.mode=decide(prev,math.sqrt((px-a.x)^2+(py-a.y)^2))
  if a.mode=="safe" then
    acquire(pool,a.x,a.y)
    saved=saved+1
    local rate
    rate,won=summary(#bugs,checked,saved)
  end
end
function love.mousemoved(x,y) px,py=x,y end
function love.mousepressed(x,y,b)
  if won or b~=1 then return end
  px,py=x,y
  local col,row=slot(x,y,48)
  local candidates=nearby(indexByCell(bugs,48),col,row,bugs)
  checked=#candidates
  for _,a in ipairs(candidates) do react(a) end
end
function love.keypressed(k)
  if k=="space" then love.mousepressed(px,py,1) elseif k=="g" then show=not show elseif k=="r" then reset() end
end
function love.update(dt)
  if won then return end
  time=time+dt
  for _,p in ipairs(pool) do p.life=p.life-dt end
  for i,a in ipairs(bugs) do
    if a.mode=="follow" then seek(a,px,py,105*dt) react(a)
    elseif a.mode=="roam" then
      a.x=math.min(630,math.max(10,a.x+26*dt*math.cos(time+i)))
      a.y=math.min(310,math.max(56,a.y+22*dt*math.sin(time*1.5+i)))
    end
  end
end
function love.draw()
  sky("2D    반딧불 구조대",won and "구조 성공!   R 새 판" or "클릭 / Space 신호     G 격자     R 새 판")
  g.printf("구조 "..saved.."/12    후보 "..checked.."/"..#bugs.."    절약 "..summary(#bugs,checked,saved).."%",215,13,410,"right")
  if show then
    g.setColor(0.3,0.55,0.75,0.45)
    for i=0,640,48 do g.line(i,45,i,320) end
    for i=48,320,48 do g.line(0,i,640,i) end
    local x,y=slot(px,py,48)
    g.setColor(0.18,0.52,0.64,0.23) g.rectangle("fill",(x-1)*48,(y-1)*48,144,144)
  end
  for i,a in ipairs(bugs) do
    if a.mode~="safe" then
      local v=a.mode=="follow" and 0.25 or 1
      g.setColor(v,0.9,1-v*0.6,0.14) g.circle("fill",a.x,a.y,9)
      g.setColor(v,0.95,1-v*0.6) g.circle("fill",a.x,a.y,2.8+math.sin(i+time*4))
    end
  end
  for _,p in ipairs(pool) do
    if p.life>0 then g.setColor(0.4,1,0.9,p.life) g.circle("line",p.x,p.y,32-p.life*48) end
  end
  g.setColor(0.5,0.95,1) g.circle("line",px,py,48) g.circle("fill",px,py,4)
end
