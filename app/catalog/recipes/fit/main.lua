local outputWidth = 1280
local outputHeight = 720
local fit, left, top

function love.load()
  fit = math.min(outputWidth / 640, outputHeight / 360)
  left, top = (outputWidth - 640 * fit) / 2, (outputHeight - 360 * fit) / 2
end

function love.draw()
  local preview = math.min(540 / outputWidth, 280 / outputHeight)
  local x, y = (640 - outputWidth * preview) / 2, 40
  love.graphics.setColor(0.16, 0.17, 0.23)
  love.graphics.rectangle("fill", x, y, outputWidth * preview, outputHeight * preview)
  love.graphics.push()
  love.graphics.translate(x + left * preview, y + top * preview)
  love.graphics.scale(fit * preview)
  love.graphics.setColor(0.27, 0.51, 0.7)
  love.graphics.rectangle("fill", 0, 0, 640, 360)
  love.graphics.setColor(1, 1, 1)
  love.graphics.rectangle("line", 1, 1, 638, 358)
  love.graphics.rectangle("fill", 317, 177, 6, 6)
  love.graphics.pop()
  love.graphics.print(string.format("%g×  /  bars (%g, %g)", fit, left, top), 24, 332)
end
