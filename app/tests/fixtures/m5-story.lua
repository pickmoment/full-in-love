local init, update, draw = love.load, love.update, love.draw
local drawImage, isDown = love.graphics.draw, love.keyboard.isDown
local applyEffect = tryEffect
local draws, effects = {}, {}

function love.load(args)
  init(args)
  assert(font:hasGlyphs("초원에 남자."))
  assert(require("libs.anim8"))
  assert(sparkConfig.count == 24 and spark:getCount() == 0)
  assert(music:isPlaying() and music:isLooping())
  assert(music:getDuration("samples") == expectedMusic)
  local originalMusic = music
  local sound = love.sound.newSoundData("assets/coin.wav")
  assert(sound:getSampleRate() == 48000 and sound:getBitDepth() == 16 and sound:getChannelCount() == 1)
  assert(sound:getSampleCount() == 5760 and coinSound:getDuration("samples") == 5760)

  player.x, player.y = 100, 85
  love.keyboard.isDown = function(key) return key == "right" end
  for i = 1, 5 do update(0.1) end
  love.keyboard.isDown = isDown
  assert(math.abs(player.x - expectedX) < 0.001 and player.y > 190 and player.y < 195 and player.vy > 0)
  print("M5 movement", player.x, player.y, player.speed)

  tryEffect = function(label, action)
    effects[label] = (effects[label] or 0) + 1
    local result = applyEffect(label, action)
    if label:match("assets/coin.wav") then assert(coinSound:isPlaying()) end
    return result
  end
  for i = 1, 3 do
    player.x, player.y = stars[i].x, stars[i].y + 14
    for j = 1, 10 do update(0) end
    assert(count == i and spark:getCount() == 24 * i)
    local suffix = " · " .. stars[i].id
    assert(effects["assets/coin.wav" .. suffix] == 1 and effects["assets/spark.lua" .. suffix] == 1)
    print("M5 star", stars[i].id, count, spark:getCount())
  end
  tryEffect = applyEffect

  for i = 1, 6 do
    player.x, player.y = 532, 220
    update(0)
    assert(talking)
    love.keypressed("return")
    if i % 2 == 0 then
      assert(line == "초원에 남자." and destination == "meadow")
    else
      assert(line == "숲으로 가자!" and destination == "forest")
    end
    love.keypressed("return")
    assert(place == (i % 2 == 0 and "meadow" or "forest"))
    assert(music == originalMusic and music:isPlaying() and spark:getCount() == 0)
  end
  print("M5 audio", sound:getSampleCount(), music:getDuration("samples"))
  assert(clip.fps == 4 and #clip.frames == 4 and #quads == 4)
end

-- Drive the original draw callback at controlled elapsed times in the real LÖVE loop.
local times = {0, 0.25, 0.5, 0.75, 1}
local cells = {0, 32, 64, 96, 0}
local letters = {"A", "C", "B", "D", "A"}
function love.update() end
function love.draw()
  local step = #draws + 1
  elapsed = times[step]
  love.graphics.draw = function(image, quad, x, y, angle, sx, sy, pivotX, pivotY)
    if image == sheet then
      local column, row, w, h = quad:getViewport()
      assert(column == cells[step] and row == 0 and w == 32 and h == 32)
      assert(pivotX == 16 and pivotY == 32)
      draws[step] = letters[step]
      print("M5 frame", elapsed, letters[step], column, pivotX, pivotY)
    end
    return drawImage(image, quad, x, y, angle, sx, sy, pivotX, pivotY)
  end
  draw()
  love.graphics.draw = drawImage
  assert(draws[step])
  if step == #times then
    music:stop()
    assert(not music:isPlaying())
    print("M5 desktop verified", love.getVersion())
    love.event.quit()
  end
end
