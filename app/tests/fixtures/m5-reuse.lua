-- Appended to a test copy so the original love.load/update/draw see every input.
local probe = m5Probe
local runtimeLoad, runtimeUpdate, runtimeDraw = love.load, love.update, love.draw
local image, quad, draw = love.graphics.newImage, love.graphics.newQuad, love.graphics.draw
local keyboard = love.keyboard.isDown
local walkTexture, displayQuad
local imageCount, quadCount, otherImages, otherQuads, draws = 0, 0, 0, 0, 0
local quadIds, steps = {}, {}
local key

love.graphics.newImage = function(path, ...)
  local result = image(path, ...)
  if path == probe.path then
    imageCount = imageCount + 1
    walkTexture = result
  else
    otherImages = otherImages + 1
  end
  return result
end

love.graphics.newQuad = function(x, y, w, h, sw, sh)
  local result = quad(x, y, w, h, sw, sh)
  if sw == 128 and sh == 32 and w == 32 and h == 32 and y == 0 then
    quadCount = quadCount + 1
    quadIds[result] = x / 32 + 1
  else
    otherQuads = otherQuads + 1
  end
  return result
end

love.graphics.draw = function(texture, object, x, y, r, sx, sy, ox, oy, ...)
  if texture == walkTexture then
    assert(quadIds[object], "unrecognized walking Quad")
    assert((probe.story and ox == 16 and oy == 32) or (not probe.story and sx == 2 and sy == 2))
    displayQuad = quadIds[object]
    draws = draws + 1
  end
  return draw(texture, object, x, y, r, sx, sy, ox, oy, ...)
end

local function status(label, scene, frameIndex, ...)
  print("M5", label, scene, frameIndex, imageCount, quadCount, draws, otherImages, otherQuads, ...)
  io.flush()
end

local function step(input, check)
  steps[#steps + 1] = {input = input, check = check}
end

local function counted()
  assert(imageCount == 1 and quadCount == 4)
end

local function checkSheet()
  local rgba = love.image.newImageData(probe.path)
  assert(rgba:getWidth() == 128 and rgba:getHeight() == 32)
  for i = 1, 4 do
    local tile = love.image.newImageData(32, 32)
    tile:paste(rgba, 0, 0, (i - 1) * 32, 0, 32, 32)
    local digest = love.data.encode("string", "hex", love.data.hash("sha256", tile:getString()))
    assert(digest == probe.rgba[i], "walking cell RGBA mismatch " .. i)
    print("RGBA", i, probe.ids[i], digest)
  end
end

local function storySteps()
  assert(player.x == 100 and player.y == 220 and player.speed == probe.speed)
  assert(clip.fps == probe.fps and clip.loop)
  assert(#quads == 4 and #data.frames == 4)
  for i, f in ipairs(data.frames) do
    assert(f.pivotX == 16 and f.pivotY == 32 and f.x == (i-1)*32)
  end
  player.x, player.y = 100, 220
  local tick = 1 / 16
  local function moveFor(direction, first, sign)
    for i = 1, 16 do
      step(function()
        key = direction
        runtimeUpdate(tick)
      end, function()
        local animationFrame = (math.floor(i * probe.fps / 16) % 4) + 1
        assert(displayQuad == animationFrame, direction .. " frame")
        assert(player.x == first + sign * i * probe.speed / 16 and player.y == 220)
        if i == 16 or i == 5 then status(direction, place, displayQuad, probe.ids[displayQuad], player.x, player.y) end
      end)
    end
  end
  moveFor("right", 100, 1)
  moveFor("left", 100 + probe.speed, -1)
  for i = 1, 4 do
    step(function() key = nil runtimeUpdate(tick) end, function()
      assert(displayQuad == 1 and player.x == 100)
      if i == 4 then status("stopped", place, displayQuad, probe.ids[displayQuad], player.x, player.y) end
    end)
  end
  step(function() clip.loop = false end, function()
    assert(displayQuad == 4)
    status("last-non-looping", place, displayQuad, probe.ids[displayQuad], player.x, player.y)
    clip.loop = true
    player.x, player.y = 100, 220
  end)
  for visit = 1, 6 do
    local origin = visit % 2 == 1 and "meadow" or "forest"
    local target = origin == "meadow" and "forest" or "meadow"
    local distance = visit == 1 and 394 or origin == "forest" and 40 or 54
    local moves = math.ceil(distance * 16 / probe.speed)
    for _ = 1, moves do
      step(function() key = origin == "forest" and "left" or "right" runtimeUpdate(tick) end)
    end
    step(function()
      key = nil
      assert(talking and count == 3 and place == origin, "dialogue threshold")
      love.keypressed("return")
    end, function()
      assert(talking and line == (origin == "meadow" and "숲으로 가자!" or "초원으로 가자!"))
      assert(destination == target)
      status("dialogue", place, displayQuad, line)
    end)
    step(function() love.keypressed("return") end, function()
      assert(not talking and place == target and player.x == (target == "forest" and 610 or 440))
      status("visit", place, displayQuad, visit)
    end)
  end
end

local function recipeSteps()
  assert(frame == 1 and fps == 4)
  for i = 0, 32 do
    step(i == 0 and function() end or function() runtimeUpdate(1/16) end, function()
      assert(displayQuad == (math.floor(i / 4) % 4) + 1)
      if i % 4 == 0 then status("loop", "R05", displayQuad, i) end
    end)
  end
end

function love.load(args)
  love.math.setRandomSeed(4205)
  math.randomseed(4205)
  runtimeLoad(args)
  love.keyboard.isDown = function(query) return query == key end
  counted()
  checkSheet()
  local w, h = love.graphics.getDimensions()
  assert(w == 640 and h == 360)
  status("initialized", probe.story and place or "R05", 0, w, h, love.window.getMode())
  if probe.story then storySteps() else recipeSteps() end
end

-- A deterministic step per real desktop draw callback.
function love.update() end

local stepIndex = 0
function love.draw()
  stepIndex = stepIndex + 1
  local nextStep = steps[stepIndex]
  if not nextStep then
    love.keyboard.isDown = keyboard
    counted()
    assert(draws == #steps)
    status("done", probe.story and place or "R05", displayQuad, #steps)
    love.event.quit()
    return
  end
  nextStep.input()
  displayQuad = nil
  runtimeDraw()
  assert(displayQuad ~= nil)
  counted()
  if nextStep.check then nextStep.check() end
end
