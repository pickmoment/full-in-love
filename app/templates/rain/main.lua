local rain = require("rain")
local gem, hero, sound
local player = 320
local x, y = 320, 64
local score = 0
local speed = 105

function love.load()
  rain.setup()
end

function love.update(dt)
  if score >= 5 then return end
  player = rain.move(player, dt)
  if y >= 284 then
    x = math.random(36, 604)
    y = 64
  end
end

function love.draw()
  rain.draw(gem, hero, x, y, player, score, speed)
end

local function press(px)
  if score >= 5 then
    score = 0
    speed = 105
    player = 320
    x, y = 320, 64
  elseif px then
    player = math.max(32, math.min(608, px))
  end
end

function love.mousepressed(mx, my, button, touch)
  if not touch then press(mx) end
end

function love.touchpressed(id, tx, ty)
  press(tx)
end

function love.keypressed(key)
  if key == "space" then press() end
end
