-- 장면에서 복사한 발 좌표를 아래 두 숫자 자리에 붙여 넣으세요.
local player = {}
player.x, player.y = 100, 220
player.speed = 120
local move = require("game.move")
local dialogue = require("game.dialogue")
local viewport = require("game.viewport")
local sky, font, tone, sheet, data, clip, integer
local spark, sparkConfig, coinSound, music, flagSound, arrival
local elapsed, quads = 0, {}
local oversized = false
local trail = require("game.trail")
local scenery = require("game.scenery")
local stars = trail.stars
local startX, startY = player.x, player.y
local camera, clock, checkpoint, falls = 0, 0, 0, 0
local small, finished, notice, noticeTime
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
  scenery.load()
  trail.spawn(player, startX, startY)
  camera = trail.camera(player.x)
  small = love.graphics.newFont("assets/ko.ttf", 16)
  small:setFilter("linear", "linear")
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
  flagSound = tryEffect("assets/flag.wav", function()
    return love.audio.newSource("assets/flag.wav", "static")
  end)
  arrival = tryEffect("assets/arrival.wav", function()
    return love.audio.newSource("assets/arrival.wav", "static")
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
    trail.spawn(player, place == "forest" and 610 or 440, 220)
    camera = trail.camera(player.x)
    elapsed = 0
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

local function restart()
  for _, star in ipairs(stars) do star.collected = false end
  count, place, checkpoint, falls = 0, "meadow", 0, 0
  finished, target, pressed, notice = nil, nil, nil, nil
  clock, elapsed = 0, 0
  trail.spawn(player, startX, startY)
  camera = trail.camera(player.x)
  if spark then spark:reset() end
  print("다시 출발")
end

local function jump()
  player.buffer = 0.12
end

local function control(x,y)
  if not x then return end
  if finished then return "restart" end
  if not talking then
    if x >= 518 and y >= 286 then return "jump" end
    return "walk"
  end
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
  if key == "walk" then
    target = math.max(12, math.min(trail.width-12, x + camera))
    if y < player.y - 38 then jump() end
  elseif key == "jump" then
    jump()
  elseif key == "restart" then
    restart()
  else
    choose(key)
  end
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
  if not active then pressed, finger, target, player.buffer = nil, nil, nil, 0 end
end

function love.keypressed(key, scancode, repeated)
  if repeated then return end
  if key == "escape" and oversized then
    love.window.setMode(640, 360, {resizable = true, borderless = false})
    oversized = false
    return
  end
  if finished then
    if key == "return" or key == "space" then restart() end
  elseif talking then
    if key == "return" then choose(line and "close" or "go") end
    if key == "backspace" then choose("stay") end
  elseif key == "space" or key == "up" then
    jump()
  end
end

local function held(key)
  return love.keyboard.isDown(key) and 1 or 0
end

local function collect()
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

local function announce(text)
  notice, noticeTime = text, 1.4
  print(text)
end

local function advance(direction, dt)
  local nextX = move(player.x, direction, player.speed, dt)
  if target then
    local distance = target - player.x
    if math.abs(distance) <= player.speed*dt then
      nextX, target = target, nil
    else
      nextX = move(player.x, distance < 0 and -1 or 1, player.speed, dt)
    end
  end
  local jumped = trail.step(player, nextX, dt)
  if jumped and tone then
    tryEffect("assets/tone.wav", function()
      tone:stop()
      play(tone)
    end)
  end
  if player.y > 400 then
    falls = falls + 1
    local flag = trail.flags[checkpoint]
    if place == "meadow" then
      trail.spawn(player, 100, 220)
    else
      trail.spawn(player, flag and flag.x or 610, flag and flag.y or 220)
    end
    target, elapsed = nil, 0
    announce("다시 도전!  모은 별은 그대로예요")
    return
  end
  collect()
  if (place == "meadow" and player.x >= trail.gate-38)
    or (place == "forest" and player.x <= trail.gate+38) then
    talking, target, pressed = true, nil, nil
    return
  end
  for i, flag in ipairs(trail.flags) do
    if i > checkpoint and player.x >= flag.x-14 and player.grounded then
      checkpoint = i
      if flagSound then tryEffect("assets/flag.wav", function() play(flagSound) end) end
      announce("깃발 " .. i .. "  ·  여기서 다시 시작해요")
    end
  end
  if player.x >= trail.goal and player.grounded then
    finished, target, pressed = true, nil, nil
    if arrival then tryEffect("assets/arrival.wav", function() play(arrival) end) end
    print("산장 도착", count, falls)
  end
end

function love.update(dt)
  if spark then dt = spark:update(dt) or dt end
  dt = math.min(dt, 0.1)
  clock = clock + dt
  if talking or finished then return end
  local dx = held("right") - held("left")
  if dx ~= 0 then target = nil end
  if notice then
    noticeTime = noticeTime - dt
    if noticeTime <= 0 then notice = nil end
  end
  if dx ~= 0 or target then elapsed = elapsed + dt end
  -- 느린 프레임에서도 좁은 발판과 별을 건너뛰지 않게 나눠 계산합니다.
  local steps = math.max(1, math.ceil(dt * 120))
  for i = 1, steps do
    advance(dx, dt / steps)
    if talking or finished then break end
  end
  camera = trail.camera(player.x)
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

local function hud(g)
  g.setFont(small)
  g.setColor(0.09,0.07,0.20,0.88)
  g.rectangle("fill",14,14,110,38,10)
  g.rectangle("fill",400,14,226,38,10)
  scenery.star(36,32,2)
  g.print(count .. " / " .. #stars,58,21)
  local area = place == "meadow" and "별빛 초원" or player.x < 1440 and "소나무 숲"
    or player.x < 2088 and "은빛 강" or "달빛 산장"
  g.print(area,414,21)
  g.setColor(0.35,0.30,0.5)
  g.rectangle("fill",498,30,112,6,3)
  g.setColor(1,0.78,0.37)
  g.rectangle("fill",498,30,112*math.min(1,player.x/trail.goal),6,3)
  for _, flag in ipairs(trail.flags) do
    g.rectangle("fill",497+112*flag.x/trail.goal,27,3,12)
  end
  if talking or finished then return end
  g.setColor(0.11,0.08,0.23,0.85)
  g.rectangle("fill",524,292,100,52,12)
  g.setColor(1,0.86,0.52)
  g.printf("점프  ↑",524,306,100,"center")
  local hint = notice
  if not hint and place == "meadow" then
    hint = "← → 이동   ·   Space 점프   ·   " .. dialogue(count, "hint", place)
  elseif not hint and player.x < 760 then
    hint = "Space 또는 높은 곳을 눌러 점프하세요"
  end
  if hint then
    g.setColor(0.09,0.07,0.2,0.88)
    g.rectangle("fill",16,298,396,40,10)
    g.setColor(1,0.96,0.90)
    g.printf(hint,16,306,396,"center")
  end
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
  scenery.sky(sky,camera,clock)
  g.translate(-camera,0)
  scenery.world(camera,clock,checkpoint)
  if player.grounded then
    g.setColor(0.16,0.08,0.24,0.45)
    g.ellipse("fill",player.x,player.y,13,3)
  end
  g.setColor(1,1,1)
  local n, k = #clip.frames, math.floor(elapsed*clip.fps)
  local index = (clip.loop and k%n or math.min(k,n-1))+1
  if not player.grounded then index = math.min(n, player.vy < 0 and 2 or 4) end
  local id = clip.frames[index].frame
  local f = data.frames[id]
  g.draw(sheet, quads[id], math.floor(player.x+0.5), math.floor(player.y+0.5), 0, player.facing, 1, f.pivotX, f.pivotY)
  if spark and sparkConfig.draw then
    spark:draw() -- beginScene에서 저장한 화면 좌표로 복귀
  else
    if spark then g.draw(spark) end
    g.translate(camera,0)
  end
  hud(g)
  g.setFont(font)
  if finished then
    g.setColor(0.09,0.07,0.2,0.95)
    g.rectangle("fill",116,90,408,180,16)
    for i = 1, count do
      scenery.star(320+(i-(count+1)/2)*math.min(26,360/count),116+math.sin(clock*4+i)*3,1.5)
    end
    g.setColor(1,0.86,0.52)
    g.printf(count == #stars and "모든 별을 모았어요!" or "달빛 산장에 도착했어요!",116,138,408,"center")
    g.setColor(1,1,1)
    g.printf("별  "..count.." / "..#stars.."     추락  "..falls.."회",116,178,408,"center")
    g.setFont(small)
    g.printf("Space 또는 화면을 눌러 다시 출발",116,226,408,"center")
  end
  if talking then
    layoutChoices()
    local question = place == "forest" and "초원으로 걸어 볼까?" or "숲으로 걸어 볼까?"
    local text = line or (question .. "   Enter 가기 · Backspace 남기")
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
