local fps = 4
local sheet, frames
local elapsed, frame = 0, 1

function love.load()
  sheet = love.graphics.newImage("assets/walk.png")
  sheet:setFilter("nearest", "nearest")
  local w, h = sheet:getDimensions()
  frames = {}
  for i = 1, 4 do
    frames[i] = love.graphics.newQuad((i - 1) * 32, 0, 32, 32, w, h)
  end
end

function love.update(dt)
  elapsed = (elapsed + dt) % (4 / fps)
  frame = math.floor(elapsed * fps) + 1
end

function love.draw()
  love.graphics.setColor(1, 1, 1)
  love.graphics.draw(sheet, frames[frame], 220, 212, 0, 2, 2)
end
