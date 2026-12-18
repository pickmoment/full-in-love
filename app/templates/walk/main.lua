-- 속도를 240으로 바꾸고 다시 실행해 보세요.
local player = { x = 100, y = 212 }
player.speed = 120

local move = require("game.move")
local sky, hero, font, tone

function love.load()
  love.graphics.setDefaultFilter("nearest", "nearest")
  sky = love.graphics.newImage("assets/dusk.png")
  hero = love.graphics.newImage("assets/hero.png")
  font = love.graphics.newFont("assets/ko.ttf", 24)
  tone = love.audio.newSource("assets/tone.wav", "static")
  print("속도 " .. player.speed)
end

local function held(key)
  return love.keyboard.isDown(key) and 1 or 0
end

function love.update(dt)
  local dx = held("right") - held("left")
  local dy = held("down") - held("up")
  local x = move(player.x, dx, player.speed, dt)
  local y = move(player.y, dy, player.speed, dt)
  player.x = math.max(0, math.min(576, x))
  player.y = math.max(0, math.min(296, y))
end

function love.keypressed(key)
  if key == "space" then
    tone:stop()
    tone:play()
  end
end

local function star(x, y)
  love.graphics.setColor(1, 0.8, 0.32)
  love.graphics.rectangle("fill", x - 5, y - 5, 10, 10)
  love.graphics.rectangle("fill", x - 2, y - 12, 4, 24)
  love.graphics.rectangle("fill", x - 12, y - 2, 24, 4)
  love.graphics.setColor(1, 1, 0.84)
  love.graphics.rectangle("fill", x - 3, y - 3, 6, 6)
end

function love.draw()
  love.graphics.setColor(1, 1, 1)
  love.graphics.draw(sky, 0, 0, 0, 2, 2)
  star(250, 232)
  star(390, 190)
  star(530, 230)
  love.graphics.setColor(1, 1, 1)
  love.graphics.draw(hero, math.floor(player.x), math.floor(player.y), 0, 2, 2)
  love.graphics.setFont(font)
  love.graphics.print("별을 모아요", 24, 20)
  love.graphics.print("속도 " .. player.speed, 24, 310)
end
