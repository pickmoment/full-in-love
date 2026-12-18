local draw = love.draw
local checked = false
function love.draw()
  draw()
  if checked then return end
  checked = true
  local major, minor, patch = love.getVersion()
  print("LOVE " .. major .. "." .. minor .. "." .. patch)
  assert(major == 11 and minor == 4)
  assert(font:hasGlyphs("별을 모아요 속도 240"))
  assert(hero:getWidth() == 32 and sky:getWidth() == 320)
  local original = love.keyboard.isDown
  love.keyboard.isDown = function(k) return k == "right" end
  love.update(0.5)
  love.keyboard.isDown = original
  assert(player.x == 220)
  love.keypressed("space")
  assert(tone:isPlaying())
  print("M1 verified: glyphs, images, x=220, source playing")
  love.event.quit()
end
