-- 장면에서 복사한 발 좌표를 아래 두 숫자 자리에 붙여 넣으세요.
local player = {}
player.x, player.y = 100, 220
player.speed = 120

local move = require("game.move")
local dialogue = require("game.dialogue")
local viewport = require("game.viewport")
local sky, font, tone, sheet, data, clip, integer
local spark, sparkConfig, coinSound, music
local elapsed, quads = 0, {}
local oversized = false
local stars = {
  {id = "meadow-1", x = 180, y = 206},
  {id = "meadow-2", x = 276, y = 206},
  {id = "meadow-3", x = 372, y = 206},
  {id = "meadow-4", x = 372, y = 116},
}
local count, place = 0, "meadow"
local talking, line, destination, pressed, target
local choices = { go = {148, 280, 160, 44}, stay = {332, 280, 160, 44}, close = {240, 280, 160, 44} }
local labels = { go = "가기", stay = "남기", close = "닫기" }

local function tryEffect(label, action)
  local ok, result = pcall(action)
  if ok then return result end
  print(label .. " · " .. tostring(result))
end

local function play(source)
  if source:play() == false then error("재생 시작 실패") end
end

function love.load(args)
  args = args or {}
  -- Some desktops constrain the initial window to the available work area.
  local w, h = tonumber(args[1]), tonumber(args[2])
  if w and h and w > 0 and h > 0 and (args[3] == "integer" or args[3] == "fit")
      and (w ~= love.graphics.getWidth() or h ~= love.graphics.getHeight()) then
    -- macOS caps decorated windows to its work area. Only an explicit
    -- oversize request uses a borderless window. Esc restores the title bar.
    oversized = love.system.getOS() == "OS X"
    love.window.setMode(w, h, {resizable = true, borderless = oversized})
  end
  integer = args[3] == "integer"
  love.graphics.setDefaultFilter("nearest", "nearest")
  sky = love.graphics.newImage("assets/dusk.png")
  font = love.graphics.newFont("assets/ko.ttf", 20)
  font:setFilter("linear", "linear")
  font:setLineHeight(1.2)
  tone = tryEffect("assets/tone.wav", function()
    return love.audio.newSource("assets/tone.wav", "static")
  end)
  spark = tryEffect("assets/spark.lua", function()
    sparkConfig = require("assets.spark")
    if sparkConfig.load then sparkConfig:load() return sparkConfig end
    local texture = love.graphics.newImage(sparkConfig.texturePath)
    local particles = love.graphics.newParticleSystem(texture, sparkConfig.count * 4)
    particles:setEmissionRate(0)
    particles:setParticleLifetime(sparkConfig.lifetimeSec)
    particles:setSpeed(sparkConfig.speedPxPerSec)
    particles:setSpread(2 * math.pi)
    local r, g, b, a = unpack(sparkConfig.colorRGBA)
    particles:setColors(r, g, b, a, r, g, b, 0)
    return particles
  end)
  coinSound = tryEffect("assets/coin.wav", function()
    return love.audio.newSource("assets/coin.wav", "static")
  end)
  music = tryEffect("assets/meadow_loop.wav", function()
    local source = love.audio.newSource("assets/meadow_loop.wav", "stream")
    source:setLooping(true)
    source:setVolume(0.45)
    play(source)
    return source
  end)
  data = require("assets.hero_walk_frames")
  sheet = love.graphics.newImage(data.pages[1])
  clip = data.clips.walk
  for i, f in ipairs(data.frames) do
    quads[i] = love.graphics.newQuad(f.x, f.y, f.w, f.h, sheet:getDimensions())
  end
  print("속도 " .. player.speed)
  print("출력", love.graphics.getWidth(), love.graphics.getHeight(), integer and "integer" or "fit")
end

local function choose(choice)
  if not talking then return end
  if not line and (choice == "go" or choice == "stay") then
    line, destination = dialogue(count, choice, place)
    print(line)
  elseif line and choice == "close" then
    if place ~= destination and spark then spark:reset() end
    place = destination
    player.x, player.y = 440, 220
    talking, line, destination, target = nil, nil, nil, nil
    print(place)
  end
end

-- Keep button drawing and pointer hitboxes in the same layout, including when
-- a translated or edited label wraps onto more than one line.
local function layoutChoices()
  local height = 44
  for key, b in pairs(choices) do
    if (key == "close") == (line ~= nil) then
      local _, lines = font:getWrap(labels[key], b[3] - 16)
      height = math.max(height, #lines * font:getHeight() * font:getLineHeight() + 16)
    end
  end
  for _, b in pairs(choices) do b[2], b[4] = 324 - height, height end
end

local function control(x,y)
  if not x then return end
  if not talking then return "walk" end
  layoutChoices()
  for key, b in pairs(choices) do
    if (key == "close") == (line ~= nil) and x >= b[1] and x < b[1]+b[3] and y >= b[2] and y < b[2]+b[4] then
      return key
    end
  end
end

local function pointer(down, x, y)
  x, y = viewport.logical(x, y, love.graphics.getWidth(), love.graphics.getHeight(), integer)
  local key = control(x, y)
  if down then pressed = key return end
  local match = pressed and pressed == key
  pressed = nil
  if not match then return end
  if key == "walk" then target = {x, y} else choose(key) end
end

function love.mousepressed(x,y,b,touch)
  if b == 1 and not touch then pointer(true,x,y) end
end
function love.mousereleased(x,y,b,touch)
  if b == 1 and not touch then pointer(false,x,y) end
end
local finger
function love.touchpressed(id,x,y)
  if not finger then finger = id pointer(true,x,y) end
end
function love.touchreleased(id,x,y)
  if finger == id then finger = nil pointer(false,x,y) end
end
function love.focus(active)
  if not active then pressed, finger = nil, nil end
end

function love.keypressed(key, scancode, repeated)
  if repeated then return end
  if key == "escape" and oversized then
    love.window.setMode(640, 360, {resizable = true, borderless = false})
    oversized = false
    return
  end
  if key == "space" and tone then
    tryEffect("assets/tone.wav", function()
      tone:stop()
      play(tone)
    end)
  end
  if key == "return" then choose(line and "close" or "go") end
  if key == "backspace" then choose("stay") end
end

local function held(key)
  return love.keyboard.isDown(key) and 1 or 0
end

function love.update(dt)
  if spark then dt = spark:update(dt) or dt end
  if talking then return end
  dt = math.min(dt, 0.1)
  local dx, dy = held("right") - held("left"), held("down") - held("up")
  if dx ~= 0 or dy ~= 0 then target = nil end
  if target then
    local x, y = target[1]-player.x, target[2]-player.y
    local dist = math.sqrt(x*x+y*y)
    if dist <= player.speed*dt then
      player.x, player.y, target = target[1], target[2], nil
    else
      dx, dy = x/dist, y/dist
    end
  end
  player.x = math.max(0, math.min(640, move(player.x, dx, player.speed, dt)))
  player.y = math.max(0, math.min(360, move(player.y, dy, player.speed, dt)))
  if dx ~= 0 or dy ~= 0 then elapsed = elapsed + dt end
  if place == "meadow" then
    for _, star in ipairs(stars) do
      if not star.collected and math.abs(player.x-star.x) <= 22 and math.abs(player.y-14-star.y) <= 24 then
        star.collected = true
        count = count + 1
        print("별", count)
        if spark then
          tryEffect("assets/spark.lua · " .. star.id, function()
            if sparkConfig.play then spark:play(star.x,star.y) return end
            spark:setPosition(star.x, star.y)
            spark:emit(sparkConfig.count)
          end)
        end
        if coinSound then
          tryEffect("assets/coin.wav · " .. star.id, function()
            coinSound:stop()
            play(coinSound)
          end)
        end
      end
    end
  end
  if math.abs(player.x-532) <= 38 and math.abs(player.y-220) <= 48 then
    talking, target, pressed = true, nil, nil
  end
end

local function button(key, label)
  local b = choices[key]
  love.graphics.setColor(0.36,0.26,0.52)
  love.graphics.rectangle("fill", b[1], b[2], b[3], b[4], 7)
  love.graphics.setColor(1,1,1)
  local _, lines = font:getWrap(label, b[3] - 16)
  local textHeight = #lines * font:getHeight() * font:getLineHeight()
  love.graphics.printf(label,b[1]+8,b[2]+(b[4]-textHeight)/2,b[3]-16,"center")
end

function love.draw()
  local g = love.graphics
  local s, x, y = viewport.fit(g.getWidth(), g.getHeight(), integer)
  if s <= 0 then return end
  g.push("all")
  g.setScissor(x,y,640*s,360*s)
  g.translate(x,y)
  g.scale(s,s)
  if spark and sparkConfig.beginScene then spark:beginScene(640,360) end
  g.setColor(1,1,1)
  g.draw(sky,0,0,0,2,2)
  g.setFont(font)
  if place == "meadow" then
    for _, star in ipairs(stars) do
      if not star.collected then
        g.setColor(1,0.81,0.32)
        g.rectangle("fill",star.x-4,star.y-10,8,20)
        g.rectangle("fill",star.x-10,star.y-4,20,8)
        g.setColor(1,1,0.86)
        g.rectangle("fill",star.x-3,star.y-3,6,6)
      end
    end
  else
    for i=0,12 do
      local tx = i*54
      g.setColor(0.10,0.10,0.24)
      g.rectangle("fill",tx-6,112,12,120)
      g.setColor(0.08,0.29,0.29)
      g.polygon("fill",tx,32+i%3*22,tx-70,182,tx+70,182)
    end
  end
  g.setColor(0.14,0.10,0.26)
  g.rectangle("fill",484,168,96,46,8)
  g.setColor(1,0.85,0.9)
  g.printf(place == "forest" and "초원으로?" or "숲으로?",484,179,96,"center")
  g.setColor(1,1,1)
  g.print((place == "forest" and "숲" or "초원").."   별 "..count.." / 4",22,18)
  local n, k = #clip.frames, math.floor(elapsed*clip.fps)
  local index = (clip.loop and k%n or math.min(k,n-1))+1
  local id = clip.frames[index].frame
  local f = data.frames[id]
  g.draw(sheet, quads[id], player.x, player.y, 0, 1, 1, f.pivotX, f.pivotY)
  if spark and sparkConfig.draw then spark:draw() elseif spark then g.draw(spark) end
  if talking then
    layoutChoices()
    local question = place == "forest" and "초원으로 걸어 볼까?" or "숲으로 걸어 볼까?"
    local text = line or question
    local _, lines = font:getWrap(text, 488)
    local textHeight = #lines * font:getHeight() * font:getLineHeight()
    local textY = math.min(240, choices.go[2] - 12 - textHeight)
    local boxY = math.min(224, textY - 16)
    g.setColor(0.09,0.08,0.17,0.96)
    g.rectangle("fill",60,boxY,520,342-boxY,12)
    g.setColor(1,1,1)
    g.printf(text,76,textY,488,"center")
    if line then button("close",labels.close) else button("go",labels.go) button("stay",labels.stay) end
  end
  g.pop()
end
