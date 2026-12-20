-- Course engine: the learner's game rules live in rules.lua.
local rules = require("rules")
local edition = require("edition")
local g = love.graphics
local ui = {}
local image, prop, effect, music, textFont, titleFont
local intro, playingIntro
local sheet, clip, quads, frameW, frameH
local impact, reward = require("assets.impact"), require("assets.reward")
local effects = {impact, reward}
local phase, round, state, best, muted = "title", 1, nil, 0, false
local accent = edition.accent
local clock, flash = 0, 0
local function fitted(text, x, y, width)
  local font=g.getFont()
  local scale=math.min(1,width/math.max(1,font:getWidth(text)))
  g.setColor(0.94,0.96,1)
  g.print(text,x+(width-font:getWidth(text)*scale)/2,y+(1-scale)*font:getHeight()/2,0,scale,scale)
end

function ui.box(x, y, w, h, r, green, b)
  g.setColor(r, green, b)
  g.rectangle("fill", x, y, w, h, 5)
end

function ui.text(text, x, y, width, align)
  g.setColor(0.92, 0.95, 1)
  g.printf(tostring(text), x, y, width or 620 - x, align or "left")
end

local function sprite(texture,x,y,size,rotation)
  g.setColor(1, 1, 1)
  local scale = size / math.max(texture:getWidth(),texture:getHeight())
  g.draw(texture, x, y, rotation or 0, scale, scale, texture:getWidth()/2, texture:getHeight()/2)
end
function ui.sprite(x,y,size,rotation) sprite(image,x,y,size,rotation) end
function ui.prop(x,y,size) sprite(prop,x,y,size) end

-- A clip may be clocked by the game (the beat meter) or use its own FPS.
function ui.motion(x,y,size,cycle,rotation)
  local n=#clip.frames
  local tick=math.floor(cycle and cycle*n or clock*clip.fps)
  local index=clip.loop and tick%n+1 or math.min(tick+1,n)
  local scale=size/math.max(frameW,frameH)
  g.setColor(1,1,1)
  g.draw(sheet,quads[clip.frames[index].frame],x,y,rotation or 0,scale,scale,frameW/2,frameH/2)
end

local function resetEffects()
  clock,flash=0,0
  effect:stop()
  for _,fx in ipairs(effects) do fx:stop() end
end

local function syncSounds()
  if muted or phase=="pause" then effect:stop() end
  for _,fx in ipairs(effects) do
    for _,layer in ipairs(fx.layers) do
      if layer.source then
        if phase=="pause" then layer.source:stop() end
        layer.source:setVolume(muted and 0 or layer.strength)
      end
    end
  end
end

local function feedback(fx,x,y,quiet)
  fx:play(x,y)
  if quiet then return end
  flash=0.12
  if muted then return end
  effect:stop()
  effect:play()
end

-- 두 효과는 게임 좌표에서 재생합니다. 세 번째 인자가 true이면 동작음은 생략합니다.
function ui.impact(x,y,quiet) feedback(impact,x,y,quiet) end
function ui.reward(x,y,quiet) feedback(reward,x,y,quiet) end

local function playMusic(restart)
  if restart then
    music:stop()
    if intro then intro:stop() end
    playingIntro = intro ~= nil
  end
  local active = playingIntro and intro or music
  if not muted and phase == "play" then
    if rules.keepTime and state then
      music:seek(state.elapsed%music:getDuration("seconds"),"seconds")
    end
    active:play()
  else active:pause() end
end

local function begin(level)
  resetEffects()
  round, phase = level, "play"
  state = rules.new(round, music:getDuration("seconds") / 4)
  playMusic(true)
end

local function finish(outcome)
  phase = outcome
  playMusic(true)
  if outcome == "win" and round > best then
    best = round
    love.filesystem.write("progress.txt", tostring(best))
  end
end

function love.load()
  g.setDefaultFilter("nearest", "nearest")
  textFont = g.newFont("assets/ko.ttf", 16)
  titleFont = g.newFont("assets/ko.ttf", 29)
  g.setFont(textFont)
  image = g.newImage("assets/hero.png")
  prop = g.newImage("assets/object.png")
  sheet = g.newImage("assets/motion.png")
  local data=require("assets.motion_frames")
  clip,quads=data.clips.walk,{}
  frameW,frameH=data.frames[1].w,data.frames[1].h
  for i,f in ipairs(data.frames) do
    quads[i]=g.newQuad(f.x,f.y,f.w,f.h,sheet:getDimensions())
  end
  for _,fx in ipairs(effects) do fx:load() end
  effect = love.audio.newSource("assets/action.wav", "static")
  music = love.audio.newSource("assets/theme.ogg", rules.keepTime and "static" or "stream")
  local introPath = "assets/theme-intro.ogg"
  if not rules.keepTime and love.filesystem.getInfo(introPath) then
    intro = love.audio.newSource(introPath, "stream")
    intro:setVolume(0.22)
  end
  effect:setVolume(0.65)
  music:setVolume(0.22)
  music:setLooping(true)
  if love.filesystem.getInfo("progress.txt") then
    best = math.max(0,math.min(rules.levels,math.floor(tonumber(love.filesystem.read("progress.txt")) or 0)))
  end
  g.setBackgroundColor(0.045, 0.065, 0.105)
end

local function command(key, x, y)
  if key == "m" or (x and x >= 544 and y <= 43) then
    muted = not muted
    syncSounds()
    playMusic(false)
    return
  end
  if (key=="t" and phase~="play") or (x and y>=310 and phase~="title" and phase~="play") then
    resetEffects()
    phase,state,round="title",nil,1
    playMusic(true)
    return
  end
  if phase == "title" then
    if best>0 and (key=="c" or (x and y>=244 and y<306)) then begin(math.min(best+1,rules.levels)) return end
    if key == "space" or key == "return" or x then begin(1) end
  elseif phase == "pause" then
    if key == "p" or key == "return" or x then phase = "play" playMusic(false) end
  elseif phase == "win" or phase == "lose" then
    if key == "space" or key == "return" or x then
      begin(phase == "win" and round < rules.levels and round + 1 or (phase == "win" and 1 or round))
    end
  elseif key == "p" or (x and x >= 456 and y <= 43) then
    phase = "pause"
    syncSounds()
    playMusic(false)
  else
    rules.press(state, key, x, y, ui)
  end
end

function love.keypressed(key, scancode, repeated)
  if not repeated then command(key) end
end
function love.mousepressed(x, y, button, touch)
  if not touch and button == 1 then command(nil, x, y) end
end
function love.touchpressed(id, x, y) command(nil, x, y) end

function love.update(dt)
  if phase=="pause" then return end
  local step=math.min(impact:update(dt),reward:update(dt))
  if rules.keepTime then step=dt end
  clock=clock+step
  flash=math.max(0,flash-dt)
  if phase ~= "play" then return end
  if playingIntro and not muted and not intro:isPlaying() then
    playingIntro = false
    music:play()
  end
  rules.update(state, rules.keepTime and dt or math.min(step, 0.05), ui)
  if state.outcome then finish(state.outcome) end
end

local function panel(title, description, button)
  g.setColor(0.02,0.035,0.08,0.75)
  g.rectangle("fill",0,45,640,266)
  ui.box(68, 86, 504, 190, 0.09, 0.13, 0.22)
  g.setFont(titleFont)
  fitted(title, 80, 102, 480)
  g.setFont(textFont)
  ui.text(description, 92, 150, 456, "center")
  ui.box(158, 222, 324, 36, accent[1]/2, accent[2]/2, accent[3]/2)
  ui.text(button, 168, 229, 304, "center")
end

function love.draw()
  ui.box(0, 0, 640, 45, 0.1, 0.15, 0.24)
  fitted(edition.title, 12, 11, 252)
  ui.text((round>3 and "도전 " or "라운드 ") .. round .. "/" .. rules.levels .. "  ·  최고 " .. best, 278, 11, 178)
  if phase=="play" or phase=="pause" then ui.text(phase=="pause" and "계속 P" or "정지 P", 458, 11, 75) end
  ui.text(muted and "무음 M" or "소리 M", 548, 11, 85)
  ui.box(12, 48, 616, 262, 0.07, 0.10, 0.16)
  if state then
    g.setScissor(12,48,616,262)
    impact:beginScene(640,360)
    reward:beginScene(640,360)
    rules.draw(state, ui)
    reward:draw()
    impact:draw()
    g.setScissor()
  end
  for i=1,rules.levels do
    local lit=i<round or (i==round and phase=="win") or (phase=="title" and i<=best)
    g.setColor(accent[1],accent[2],accent[3],lit and 1 or (i==round and 0.65 or 0.15))
    g.rectangle("fill",12+(i-1)*616/rules.levels,45,616/rules.levels-3,3)
  end
  if flash>0 and phase=="play" then
    g.setColor(accent[1],accent[2],accent[3],flash*6)
    g.rectangle("line",13,49,614,260,5)
  end
  ui.box(0, 311, 640, 49, 0.1, 0.15, 0.24)
  if phase == "play" then
    if rules.buttons then rules.buttons(ui,state) else ui.text(rules.controls, 16, 325, 608, "center") end
  elseif phase == "title" then
    for i=1,45 do
      g.setColor(accent[1],accent[2],accent[3],0.19)
      g.circle("fill",28+i*77%580,57+(i*i*53+clock*7)%239,1+i%3)
    end
    g.setColor(accent[1],accent[2],accent[3],0.15)
    g.circle("fill",92,149,61)
    ui.sprite(92,149+math.sin(clock*2)*4,113)
    ui.prop(131,189,56)
    g.setFont(titleFont)
    fitted(edition.title,164,76,438)
    g.setFont(textFont)
    ui.text(rules.goal,155,126,458,"center")
    ui.text(rules.controls,146,155,476,"center")
    ui.box(212,204,344,38,accent[1]*0.46,accent[2]*0.46,accent[3]*0.46)
    ui.text("처음부터  ·  Enter / 터치",212,212,344,"center")
    if best>0 then
      ui.box(212,250,344,38,0.14,0.22,0.34)
      ui.text(math.min(best+1,rules.levels).."라운드 이어하기  ·  C",212,258,344,"center")
    else ui.text("기본 3판  +  도전 3판",212,255,344,"center") end
    fitted(edition.creator .. "  ·  " .. edition.version, 16, 325, 608)
  elseif phase == "pause" then
    panel("일시정지", "시간과 게임 진행을 멈췄어요.", "P / 터치로 계속")
  elseif phase == "win" then
    panel(round == rules.levels and "모든 라운드 완료" or "라운드 완료", rules.summary(state), round == rules.levels and "처음부터 다시" or "다음 라운드")
  else
    panel("한 판 종료", rules.summary(state), "이 라운드 다시")
  end
  if phase~="play" and phase~="title" then
    ui.text("제목 화면으로  ·  T / 터치",16,324,608,"center")
  end
end
