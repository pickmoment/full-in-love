local speed = 120
local x, y = 100, 160

local function held(key)
  return love.keyboard.isDown(key) and 1 or 0
end

function love.update(dt)
  x = math.max(0, math.min(608, x + (held("right") - held("left")) * speed * dt))
  y = math.max(0, math.min(328, y + (held("down") - held("up")) * speed * dt))
end

function love.draw()
  love.graphics.setColor(0.94, 0.68, 0.31)
  love.graphics.rectangle("fill", x, y, 32, 32)
end
