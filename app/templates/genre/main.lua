-- rules.lua에서 호출하는 그림, 소리, 효과와 게임 화면 전환을 관리해요.
local rules = require("rules")
local edition = require("edition")
local g = love.graphics
local ui = {}
local image, prop, effect, music, textFont, titleFont
local intro, playingIntro
local cues={}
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

-- love.load에서 한 번만 읽고 두 이미지를 보관합니다.
function ui.loadImages()
  image = g.newImage("assets/hero.png")
  prop = g.newImage("assets/object.png")
end

-- rules.lua의 좌표는 그림의 중심입니다.
function ui.drawSprite(texture, x, y, size, rotation)
  local w, h = texture:getDimensions()
  local scale = size / math.max(w, h)
  g.draw(texture, x, y, rotation or 0, scale, scale, w/2, h/2)
end

function ui.sprite(x,y,size,rotation)
  g.setColor(1,1,1)
  ui.drawSprite(image,x,y,size,rotation)
end

function ui.prop(x,y,size)
  g.setColor(1,1,1)
  ui.drawSprite(prop,x,y,size)
end

-- love.load에서 만든 quads에서 이번에 그릴 프레임을 고릅니다.
function ui.motion(x, y, size, cycle, rotation)
  local n = #clip.frames
  local tick = math.floor(cycle and cycle*n or clock*clip.fps)
  local index = clip.loop and tick%n+1 or math.min(tick+1, n)
  local quad = quads[clip.frames[index].frame]
  local scale = size / math.max(frameW, frameH)
  g.setColor(1, 1, 1)
  g.draw(sheet, quad, x, y, rotation or 0, scale, scale, frameW/2, frameH/2)
end

-- 짧은 동작음을 메모리에 준비합니다.
function ui.loadSound()
  effect = love.audio.newSource("assets/action.wav", "static")
  effect:setVolume(rules.keepTime and 0.30 or 0.65)
  for name,path in pairs(rules.cues or {}) do
    local source=love.audio.newSource(path,"static")
    -- 다음 음이 시작돼도 앞 음의 여운은 자연스럽게 사라져요.
    cues[name]={source,source:clone(),source:clone()}
  end
end

function ui.cue(name,pitch,volume)
  if muted or phase~="play" then return end
  for _,source in ipairs(cues[name]) do
    if not source:isPlaying() then
      source:setPitch(pitch)
      source:setVolume(volume)
      source:play()
      return
    end
  end
end

local function stopCues()
  for _,voices in pairs(cues) do
    for _,source in ipairs(voices) do source:stop() end
  end
end

local function resetEffects()
  clock,flash=0,0
  stopCues()
  if effect then effect:stop() end
  for _,fx in ipairs(effects) do fx:stop() end
end

local function syncSounds()
  if effect and (muted or phase=="pause") then effect:stop() stopCues() end
  for _,fx in ipairs(effects) do
    for _,layer in ipairs(fx.layers) do
      if layer.source then
        if phase=="pause" then layer.source:stop() end
        layer.source:setVolume(muted and 0 or layer.strength)
      end
    end
  end
end

-- quiet는 두 효과가 겹칠 때 동작음과 화면 깜박임을 생략합니다.
function ui.feedback(fx, x, y, quiet)
  fx:play(x, y)
  if quiet then return end
  flash = 0.12
  if muted or not effect then return end
  effect:stop()
  effect:play()
end

function ui.impact(x,y,quiet) ui.feedback(impact,x,y,quiet) end
function ui.reward(x,y,quiet) ui.feedback(reward,x,y,quiet) end

-- 배경음악과 필요한 경우 도입부를 준비합니다.
function ui.loadMusic()
  music = love.audio.newSource("assets/theme.ogg", rules.keepTime and "static" or "stream")
  music:setVolume(rules.keepTime and 0.55 or 0.22)
  music:setLooping(true)
  local introPath="assets/theme-intro.ogg"
  if not rules.keepTime and love.filesystem.getInfo(introPath) then
    intro = love.audio.newSource(introPath, "stream")
    intro:setVolume(0.22)
  end
end

-- 시작, 일시정지, 음소거에 맞춰 현재 곡을 제어합니다.
function ui.syncMusic(active)
  if phase == "play" and not muted then
    if rules.keepTime and state then active:seek((state.musicStart+state.elapsed) % active:getDuration("seconds"), "seconds") end
    active:play()
  else
    active:pause()
  end
end

local function playMusic(restart)
  if not music then return end
  if restart then
    music:stop()
    if intro then intro:stop() end
    playingIntro = intro ~= nil
  end
  ui.syncMusic(playingIntro and intro or music)
end

local function begin(level,practice)
  resetEffects()
  round, phase = level, "play"
  state = rules.new(round, music and music:getDuration("seconds") / (rules.musicBeats or 4) or 0.5,practice)
  state.practice=practice
  playMusic(true)
end

local function finish(outcome)
  phase = outcome
  playMusic(true)
  if outcome == "win" and not state.practice and (rules.story or round > best) then
    best = round
    love.filesystem.write("progress.txt", tostring(best))
  end
end

function love.load()
  g.setDefaultFilter("nearest", "nearest")
  textFont = g.newFont("assets/ko.ttf", 16)
  titleFont = g.newFont("assets/ko.ttf", 29)
  g.setFont(textFont)
  ui.loadImages()
  sheet = g.newImage("assets/motion.png")
  local data=require("assets.motion_frames")
  clip,quads=data.clips.walk,{}
  frameW,frameH=data.frames[1].w,data.frames[1].h
  for i,f in ipairs(data.frames) do
    quads[i]=g.newQuad(f.x,f.y,f.w,f.h,sheet:getDimensions())
  end
  for _,fx in ipairs(effects) do fx:load() end
  ui.loadSound()
  ui.loadMusic()
  if love.filesystem.getInfo("progress.txt") then
    local saved = love.filesystem.read("progress.txt")
    best = math.max(0, math.min(rules.levels, math.floor(tonumber(saved) or 0)))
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
    if rules.practiceAt then
      local level=rules.practiceAt(key,x,y)
      if level then begin(level,true) return end
    end
    if best>0 and (key=="c" or (x and y>=244 and y<306)) then begin(math.min(best+1,rules.levels)) return end
    if key == "space" or key == "return" or x then begin(1) end
  elseif phase == "pause" then
    if key == "p" or key == "return" or x then phase = "play" playMusic(false) end
  elseif phase == "win" or phase == "lose" then
    if key == "space" or key == "return" or x then
      if state.practice then begin(round,true) return end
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

-- 긴 음의 시작과 끝을 같은 입력으로 추적합니다.
local function release(key)
  if rules.release and state and (phase=="play" or phase=="pause") then rules.release(state,key,ui) end
end
function love.keyreleased(key) release(key) end
function love.mousereleased(x,y,button,touch)
  if not touch and button==1 then release("pointer") end
end
function love.touchreleased(id,x,y) release("pointer") end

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
  if phase=="title" and rules.titleScreen then
    rules.titleScreen(ui,edition,best,muted,clock,titleFont,fitted)
    return
  end
  ui.box(0, 0, 640, 45, 0.1, 0.15, 0.24)
  if state and rules.header and (phase=="play" or phase=="pause") then
    rules.header(state,muted,phase=="pause")
  else
    fitted(edition.title, 12, 11, 252)
    if rules.story then
      ui.text(round.."장   /   전 "..rules.levels.."장",278,11,178,"center")
    else
      ui.text((round>3 and "도전 " or "라운드 ") .. round .. "/" .. rules.levels .. "  ·  최고 " .. best, 278, 11, 178)
    end
    if phase=="play" or phase=="pause" then ui.text(phase=="pause" and "계속 P" or "정지 P", 458, 11, 75) end
    ui.text(muted and "무음 M" or "소리 M", 548, 11, 85)
  end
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
  elseif rules.resultScreen and phase=="win" then
    rules.resultScreen(state,ui,clock)
  elseif state.practice then
    panel(phase=="win" and "연습 성공" or "연습 종료",rules.summary(state),"같은 구간 다시 연습")
  elseif phase == "win" then
    panel(round == rules.levels and "모든 라운드 완료" or "라운드 완료", rules.summary(state), round == rules.levels and "처음부터 다시" or "다음 라운드")
  else
    panel("한 판 종료", rules.summary(state), "이 라운드 다시")
  end
  if phase~="play" and phase~="title" then
    ui.text("제목 화면으로  ·  T / 터치",16,324,608,"center")
  end
end
