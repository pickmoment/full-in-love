local soundPath = "assets/tone.wav"
local tone

function love.load()
  tone = love.audio.newSource(soundPath, "static")
end

function love.keypressed(key, scancode, isrepeat)
  if key == "space" and not isrepeat then
    tone:stop()
    tone:play()
  end
end

function love.draw()
  love.graphics.setColor(1, 1, 1)
  love.graphics.print("Space: " .. soundPath, 32, 32)
end
