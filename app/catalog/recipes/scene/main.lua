local delay = 0.25
local forest, remaining = false, nil

function love.keypressed(key, scancode, isrepeat)
  if key == "return" and not isrepeat and not remaining then
    remaining = delay
  end
end

function love.update(dt)
  if remaining then
    remaining = remaining - dt
    if remaining <= 0 then
      forest, remaining = not forest, nil
    end
  end
end

function love.draw()
  if forest then love.graphics.setColor(0.13, 0.36, 0.29)
  else love.graphics.setColor(0.48, 0.65, 0.27) end
  love.graphics.rectangle("fill", 40, 40, 560, 280)
  love.graphics.setColor(1, 1, 1)
  love.graphics.print(forest and "Forest" or "Meadow", 64, 64)
  if remaining then love.graphics.print("...", 64, 88) end
end
