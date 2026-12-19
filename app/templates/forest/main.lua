local g = love.graphics
local hero, sky
local x, y, targetX, targetY
local map, count, camera = 1, 0, 0
local stars = {{x=180, y=220}, {x=390, y=128}, {x=575, y=216}, {x=810, y=185}}

-- 장면에서 캐릭터의 발 좌표를 복사해요.
local function start()
  return 100, 220
end

local function move(pos, direction, dt)
  return pos
end

local function blocked(px, py)
  return false
end

local function collect()
  return
end

local function follow()
  return 0
end

local function portal()
  return
end

function love.load()
  g.setDefaultFilter("nearest", "nearest")
  g.setFont(g.newFont("assets/ko.ttf", 18))
  hero = g.newImage("assets/hero.png")
  sky = g.newImage("assets/dusk.png")
  x, y = start()
end

local function axis(plus, minus, goal, pos)
  if love.keyboard.isDown(plus) then return 1 end
  if love.keyboard.isDown(minus) then return -1 end
  if goal and math.abs(goal - pos) > 3 then return goal > pos and 1 or -1 end
  return 0
end

function love.update(dt)
  if map == 2 then return end
  dt = math.min(dt, 1/40)
  local dx = axis("right", "left", targetX, x)
  local dy = axis("down", "up", targetY, y)
  local nx = math.max(16, math.min(944, move(x, dx, dt)))
  local ny = math.max(82, math.min(314, move(y, dy, dt)))
  if not blocked(nx, y) then x = nx end
  if not blocked(x, ny) then y = ny end
  collect()
  camera = follow()
  portal()
end

function love.draw()
  g.setColor(1, 1, 1)
  if map == 2 then
    g.clear(0.08, 0.24, 0.27)
    for i=1, 32 do g.circle("fill", i * 19, 40 + (i * 77) % 245, 2) end
    g.draw(hero, 304, 192)
    g.printf("달빛 호수 도착!   별 " .. count .. "개", 0, 128, 640, "center")
    g.printf("눌러서 다시 걷기", 0, 265, 640, "center")
    return
  end
  g.push()
  g.translate(-math.floor(camera), 0)
  g.draw(sky, 0, 0, 0, 2, 2)
  g.draw(sky, 640, 0, 0, 2, 2)
  g.setColor(0.12, 0.22, 0.30)
  g.rectangle("fill", 260, 150, 70, 105, 6)
  g.setColor(0.33, 0.59, 0.51)
  g.rectangle("fill", 260, 150, 70, 10, 4)
  for _, s in ipairs(stars) do
    if not s.taken then
      g.setColor(0.11, 0.09, 0.23, 0.85)
      g.circle("fill", s.x, s.y, 17)
      g.setColor(1, 0.86, 0.30)
      g.rectangle("fill", s.x-3, s.y-12, 6, 24)
      g.rectangle("fill", s.x-12, s.y-3, 24, 6)
      g.setColor(1, 1, 0.88)
      g.rectangle("fill", s.x-3, s.y-3, 6, 6)
    end
  end
  g.setColor(0.4, 1, 0.88)
  g.ellipse("line", 916, 198, 24, 40)
  g.print("별 4개", 888, 125)
  g.setColor(1, 1, 1)
  g.draw(hero, math.floor(x)-16, math.floor(y)-32)
  g.pop()
  g.print("별빛 숲   ·   별 " .. count .. " / 4", 20, 12)
  g.printf("방향키 또는 눌러서 이동    ·    오른쪽으로 →", 0, 326, 640, "center")
end

local function point(px, py)
  if map == 2 then
    map, count, camera = 1, 0, 0
    for _, s in ipairs(stars) do s.taken = false end
    x, y = start()
    targetX, targetY = nil, nil
  else
    targetX, targetY = px + camera, py
  end
end

function love.keypressed(key)
  targetX, targetY = nil, nil
  if key == "space" and map == 2 then point() end
end

function love.mousepressed(px, py, button, touch)
  if not touch then point(px, py) end
end
function love.touchpressed(id, px, py) point(px, py) end
