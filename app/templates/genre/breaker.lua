local game = {levels=6, goal="공을 반사해 여섯 구역의 장애물을 모두 없애세요.", controls="좌우 방향키 또는 아래쪽을 눌러 반사대 이동"}
local left, right = 26, 614
local function clamp(x, low, high) return math.max(low, math.min(x, high)) end

function game.layout(level)
  return {}
end

function game.rebound(offset)
  return 0, -170
end

function game.hit(s, brick)
  return
end

function game.total(s)
  return s.score
end

function game.steps(vx,vy,dt)
  return 1
end

function game.reflect(s,b)
  s.vy=-s.vy
  s.by=b.y+(s.vy>0 and 13 or -13)
end

function game.chain(s,destroyed)
  return
end

function game.strike(s,b,ui)
  game.hit(s,b)
  game.chain(s,true)
  ui.impact(b.x,b.y)
end

function game.new(level)
  local bricks=game.layout(level)
  if level>3 then
    for i,b in ipairs(bricks) do
      b.hp=(i+level)%4==0 and 2 or 1
      b.x=b.x+(math.floor((i-1)/7)%2==0 and -14 or 14)
    end
  end
  return {x=320, bx=320, by=250, vx=90, vy=-170, bricks=bricks, lives=level>3 and 5 or 4, score=0, chain=0, bonus=0}
end
function game.press(s, key, x)
  if x then s.x = clamp(x, 75, 565) end
end
function game.update(s, dt, ui)
  local axis = (love.keyboard.isDown("right") and 1 or 0) - (love.keyboard.isDown("left") and 1 or 0)
  s.x = clamp(s.x + axis*420*dt, 75, 565)
  local count=game.steps(s.vx,s.vy,dt)
  for i=1,count do
    local step = dt/count
    s.bx, s.by = s.bx+s.vx*step, s.by+s.vy*step
    if s.bx < left or s.bx > right then s.bx=clamp(s.bx,left,right) s.vx=-s.vx end
    if s.by < 57 then s.by=57 s.vy=math.abs(s.vy) end
    if s.vy > 0 and s.by >= 272 and s.by < 285 and math.abs(s.bx-s.x) <= 52 then
      s.vx, s.vy = game.rebound((s.bx-s.x)/52)
      s.by=271
      game.chain(s,false)
      ui.impact(s.bx,271)
    end
    for _,b in ipairs(s.bricks) do
      if b.hp > 0 and math.abs(s.bx-b.x) < 38 and math.abs(s.by-b.y) < 13 then
        game.reflect(s,b)
        game.strike(s,b,ui)
        break
      end
    end
    if s.outcome then return end
    if s.by > 307 then
      game.chain(s,false)
      s.lives=s.lives-1
      if s.lives <= 0 then s.outcome="lose" return end
      s.bx,s.by,s.vx,s.vy=s.x,248,90,-170
    end
  end
end
function game.draw(s, ui)
  local g=love.graphics
  for i=1,70 do
    g.setColor(0.51,0.72,0.92,0.18+i%4*0.08)
    g.circle("fill",22+i*67%592,57+i*i*17%240,1+i%2)
  end
  g.setColor(0.13,0.24,0.40)
  g.circle("fill",525,213,49)
  g.setColor(0.24,0.38,0.51)
  g.ellipse("line",525,213,77,12)
  for _,b in ipairs(s.bricks) do
    if b.hp>0 then
      ui.box(b.x-32,b.y-8,64,16,b.hp==2 and 0.83 or 0.20,b.hp==2 and 0.41 or 0.54,0.68)
      ui.prop(b.x,b.y+1,27)
      if b.hp>1 then ui.text("×2",b.x+6,b.y-12,28) end
    end
  end
  ui.box(s.x-49,275,98,9,0.31,0.85,0.91)
  ui.sprite(s.x,274,41)
  ui.motion(s.bx,s.by,16)
  ui.text("파괴 "..s.score.."   공 "..s.lives.."   연속 "..s.chain.."   보너스 +"..s.bonus,24,288)
end
function game.summary(s) return "부순 장애물 "..s.score.."개  ·  공 "..s.lives.."개  ·  "..(game.total(s)+s.bonus).."점" end
return game
