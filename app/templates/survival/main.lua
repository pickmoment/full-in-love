-- 아래 여섯 함수가 한 판의 규칙을 결정해요.
local rain = require("rain")
local g = love.graphics
local gem, hero, sound
local player, x, y, kind, turn, score, lives, combo, seconds, speed
local best = 0

local function miss()
  return
end

local function bomb()
  return
end

local function reward()
  return 1
end

local function streak(points)
  return points
end

local function tick(dt)
  return
end

local function record()
  return
end

local function reset()
  player, x, y, kind, turn = 320, 320, 64, "gem", 1
  score, lives, combo, seconds, speed = 0, 3, 0, 30, 150
end

function love.load()
  rain.setup()
  g.setFont(g.newFont("assets/ko.ttf", 17))
  gem = g.newImage("assets/gem.png")
  hero = rain.animation(require("assets.slime_frames"))
  sound = love.audio.newSource("assets/pickup.wav", "static")
  if love.filesystem.getInfo("best.txt") then
    local saved = love.filesystem.read("best.txt")
    best = tonumber(saved) or 0
  end
  reset()
end

local function over()
  return lives <= 0 or seconds <= 0
end

local function land()
  local caught = math.abs(x - player) <= 36
  if kind == "bomb" then
    if caught then bomb() end
  elseif caught then
    score = score + streak(reward())
    sound:stop()
    sound:play()
    record()
  else
    miss()
  end
  turn = turn + 1
  kind = turn % 4 == 0 and "bomb" or turn % 3 == 0 and "gold" or "gem"
  x, y = math.random(44, 596), 64
end

function love.update(dt)
  if over() then return end
  tick(dt)
  if over() then return end
  player = rain.move(player, dt)
  y = y + speed * dt
  if y >= 284 then land() end
end

function love.draw()
  rain.sky()
  g.setColor(1, 1, 1)
  g.print("목숨 " .. lives .. "    점수 " .. score .. "    연속 " .. combo, 16, 10)
  g.printf("최고 " .. best .. "    " .. math.max(0, math.ceil(seconds)) .. "초", 0, 10, 624, "right")
  if over() then
    g.printf("한 판 끝!   " .. score .. "점", 0, 138, 640, "center")
    g.printf("화면이나 Space를 누르면 다시 시작", 0, 180, 640, "center")
    return
  end
  if kind == "bomb" then
    g.setColor(1, 0.28, 0.37)
    g.circle("fill", x, y, 17)
    g.setColor(0.15, 0.08, 0.18)
    g.print("X", x - 5, y - 12)
  else
    if kind == "gold" then
      g.setColor(1, 0.78, 0.14)
      g.circle("fill", x, y, 21)
    end
    g.draw(gem, x - 16, y - 16, 0, 32 / gem:getWidth(), 32 / gem:getHeight())
  end
  g.setColor(1, 1, 1)
  rain.drawHero(hero, player)
  g.printf("보석은 받고 빨간 폭탄은 피하세요", 0, 330, 640, "center")
end

local function press(px)
  if over() then reset()
  elseif px then player = math.max(32, math.min(608, px)) end
end

function love.mousepressed(mx, my, button, touch)
  if not touch then press(mx) end
end

function love.touchpressed(id, tx) press(tx) end
function love.keypressed(key)
  if key == "space" then press() end
end
