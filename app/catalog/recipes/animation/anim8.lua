local fps = 4
local anim8 = require("libs.anim8")
local sheet, animation

function love.load()
  sheet = love.graphics.newImage("assets/walk.png")
  sheet:setFilter("nearest", "nearest")
  local grid = anim8.newGrid(32, 32, sheet:getDimensions())
  animation = anim8.newAnimation(grid("1-4", 1), 1 / fps)
  -- Align anim8's inclusive interval end with the basic API at exact frame boundaries.
  animation:update(1e-9)
end

function love.update(dt)
  animation:update(dt)
end

function love.draw()
  love.graphics.setColor(1, 1, 1)
  animation:draw(sheet, 220, 212, 0, 2, 2)
end
