local looping = true
local music, forest

function love.load()
  music = love.audio.newSource("assets/walk.wav", "stream")
  music:setLooping(looping)
  music:play()
end

function love.keypressed(key, scancode, isrepeat)
  if key == "return" and not isrepeat then forest = not forest end
end

function love.draw()
  if forest then love.graphics.setColor(0.16, 0.35, 0.5)
  else love.graphics.setColor(0.45, 0.31, 0.48) end
  love.graphics.rectangle("fill", 40, 40, 560, 280)
  love.graphics.setColor(1, 1, 1)
  love.graphics.print(forest and "Forest" or "Meadow", 64, 64)
  love.graphics.print(music:isPlaying() and "Music playing" or "Music ended", 64, 88)
end
