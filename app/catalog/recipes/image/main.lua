local scale = 1
local hero

function love.load()
  love.graphics.setDefaultFilter("nearest", "nearest")
  hero = love.graphics.newImage("assets/hero.png")
end

function love.draw()
  love.graphics.setColor(1, 1, 1)
  love.graphics.draw(hero, 100, 100, 0, scale, scale)
end
