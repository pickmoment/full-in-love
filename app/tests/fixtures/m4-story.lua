-- Append after the story's main.lua. Set local m4ProbeQuit = true before
-- appending to let a desktop run quit after collecting the same evidence.
local baseLoad, baseUpdate, baseKey = love.load, love.update, love.keypressed
local newSource, newParticles, draw = love.audio.newSource, love.graphics.newParticleSystem, love.graphics.draw
local nativeParticles, particleProxy, nativeMusic, currentId
local emissions, coinStops, coinPlays, collections = {}, {}, {}, {}
local musicLoads, musicPlays, tonePlays, resets, sparkDraws = 0, 0, 0, 0, 0
local stage, elapsedProbe, wraps, previousSample = 0, 0, 0, 0
local verified = false

local function proxy(object, methods)
  return setmetatable(methods, {__index = function(_, name)
    return function(_, ...) return object[name](object, ...) end
  end})
end

love.graphics.newParticleSystem = function(texture, slots)
  nativeParticles = newParticles(texture, slots)
  particleProxy = proxy(nativeParticles, {
    setPosition = function(_, x, y)
      currentId = nil
      for _, star in ipairs(stars) do
        if x == star.x and y == star.y then
          assert(star.collected and count > 0, "score must be committed before effects")
          currentId = star.id
          collections[currentId] = (collections[currentId] or 0) + 1
        end
      end
      assert(currentId)
      nativeParticles:setPosition(x, y)
    end,
    emit = function(_, n)
      emissions[currentId] = (emissions[currentId] or 0) + 1
      assert(n == sparkConfig.count and slots == n * 4)
      nativeParticles:emit(n)
    end,
    reset = function()
      resets = resets + 1
      nativeParticles:reset()
    end,
  })
  return particleProxy
end

love.graphics.draw = function(object, ...)
  if object == particleProxy then
    object = nativeParticles
    local g = love.graphics
    local s, x, y = viewport.fit(g.getWidth(), g.getHeight(), integer)
    local px, py = g.transformPoint(1, 1)
    assert(math.abs(px - x - (1-camera)*s) < 0.001 and math.abs(py - y - s) < 0.001)
    if nativeParticles:getCount() > 0 then sparkDraws = sparkDraws + 1 end
  end
  return draw(object, ...)
end

love.audio.newSource = function(path, mode)
  local source = newSource(path, mode)
  if path == "assets/coin.wav" then
    assert(mode == "static")
    return proxy(source, {
      stop = function()
        coinStops[currentId] = (coinStops[currentId] or 0) + 1
        source:stop()
      end,
      play = function()
        coinPlays[currentId] = (coinPlays[currentId] or 0) + 1
        if currentId == "meadow-2" then return false end
        return source:play()
      end,
    })
  elseif path == "assets/meadow_loop.wav" then
    assert(mode == "stream")
    nativeMusic = source
    musicLoads = musicLoads + 1
    return proxy(source, {play = function()
      musicPlays = musicPlays + 1
      assert(source:isLooping())
      return source:play()
    end})
  elseif path == "assets/tone.wav" then
    return proxy(source, {play = function()
      tonePlays = tonePlays + 1
      return source:play()
    end})
  end
  return source
end

function love.load(args)
  baseLoad(args)
  assert(nativeParticles and nativeMusic and musicLoads == 1 and musicPlays == 1)
  assert(nativeParticles:getBufferSize() == sparkConfig.count * 4)
  local minLife, maxLife = nativeParticles:getParticleLifetime()
  assert(math.abs(minLife - sparkConfig.lifetimeSec) < 0.0001 and minLife == maxLife)
  local _, speed = nativeParticles:getSpeed()
  assert(math.abs(speed - sparkConfig.speedPxPerSec) < 0.0001)
  assert(font:hasGlyphs("초원으로 가자! 숲에 남자."))
  print("M4 probe music samples " .. nativeMusic:getDuration("samples"))
end

local function overlap(star, dt)
  player.x, player.y = star.x, star.y + 14
  baseUpdate(dt)
end

local function portal(key)
  player.x, player.y = 532, 220
  baseUpdate(0)
  assert(talking)
  baseKey(key)
  assert(line)
  baseKey("return")
  assert(not talking)
end

function love.keypressed(key, scancode, repeated)
  if verified and key == "f" then
    baseKey("space", "space", false)
    print("M4 probe forced")
    while true do end
  end
  baseKey(key, scancode, repeated)
end

function love.update(dt)
  stage = stage + 1
  elapsedProbe = elapsedProbe + dt
  local sample = nativeMusic:tell("samples")
  if sample < previousSample then wraps = wraps + 1 end
  previousSample = sample
  if stage <= 10 then
    overlap(stars[1], dt)
    assert(count == 1 and collections["meadow-1"] == 1)
    if stage == 1 then assert(nativeParticles:getCount() == sparkConfig.count) end
  elseif stage == 11 then
    -- Keep dialogue open while passing the entire lifetime in one update.
    talking = true
    baseUpdate(sparkConfig.lifetimeSec + 0.1)
    assert(nativeParticles:getCount() == 0)
    talking = nil
    local slots = nativeParticles:getBufferSize()
    nativeParticles:emit(slots)
    overlap(stars[2], 0)
    assert(count == 2 and nativeParticles:getCount() == slots and coinPlays["meadow-2"] == 1)
    print("M4 probe capped particles and failed coin verified")
    nativeParticles:reset()
  elseif stage == 12 then
    overlap(stars[3], 0)
    assert(count == 3 and nativeParticles:getCount() == sparkConfig.count)
    portal("backspace")
    assert(place == "meadow" and resets == 0 and nativeParticles:getCount() == sparkConfig.count)
  elseif stage >= 13 and stage <= 18 then
    portal("return")
    assert(place == (stage % 2 == 1 and "forest" or "meadow"))
    assert(resets == stage - 12 and nativeParticles:getCount() == 0)
    assert(musicLoads == 1 and musicPlays == 1 and nativeMusic:isPlaying())
  elseif stage == 19 then
    overlap(stars[1], 0)
    overlap(stars[2], 0)
    overlap(stars[3], 0)
    assert(count == 3 and sparkDraws > 0)
    baseKey("space")
    baseUpdate(1/60)
    assert(tonePlays == 1)
    for i = 1, 3 do
      local star = stars[i]
      assert(star.collected and collections[star.id] == 1)
      assert(emissions[star.id] == 1 and coinStops[star.id] == 1 and coinPlays[star.id] == 1)
      print("M4 probe " .. star.id .. " collect=1 emit=1 coin=1")
    end
    assert(not stars[4].collected and not collections[stars[4].id])
    verified = true
    print("M4 probe story verified")
  end
  if m4ProbeQuit and verified and elapsedProbe >= 4.5 then
    print("M4 probe rounds=3 loads=" .. musicLoads .. " starts=" .. musicPlays .. " wraps=" .. wraps)
    love.event.quit()
  end
end
