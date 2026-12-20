-- 게임별 규칙은 rules.lua, 편집 가능한 수치는 규칙 표에 있습니다.
local rules = require("rules")
local edition = require("edition")
local save = require("save")
local g = love.graphics
local ui, fonts, sounds, particles = {}, {}, {}, {}
local cues = {}
local scaleSteps = {0,3,5,7,10,12,15,17}
local hero, object, music, state, finger
local phase, best, muted, clock, autosave = "title", 0, false, 0, 0
local accent=edition.accent
local resume, warning
local function font(size)
  size=math.floor(size or 16)
  if not fonts[size] then fonts[size]=g.newFont("assets/ko.ttf",size) end
  return fonts[size]
end

function ui.text(value,x,y,width,align,size,tint)
  local text,f=tostring(value),font(size)
  width=width or 640-x
  local w=math.max(1,f:getWidth(text))
  local scale=math.min(1,width/w)
  local dx=align=="center" and (width-w*scale)/2 or align=="right" and width-w*scale or 0
  if tint then g.setColor(unpack(tint)) else g.setColor(.95,.97,1) end
  g.print(text,f,x+dx,y+(1-scale)*f:getHeight()/2,0,scale,scale)
end

function ui.box(x,y,w,h,r,green,b)
  g.setColor(r,green,b)
  g.rectangle("fill",x,y,w,h,6,6)
end
local function image(texture,x,y,size)
  local w,h=texture:getDimensions()
  local scale=size/math.max(w,h)
  g.setColor(1,1,1)
  g.draw(texture,x,y,0,scale,scale,w/2,h/2)
end
function ui.sprite(x,y,size) image(hero,x,y,size) end
function ui.prop(x,y,size) image(object,x,y,size) end
local function burst(index,x,y)
  if not muted and not sounds[index]:isPlaying() then sounds[index]:play() end
  if #particles<18 then particles[#particles+1]={age=0,x=x,y=y,index=index} end
end
function ui.impact(x,y) burst(1,x,y) end
function ui.reward(x,y) burst(2,x,y) end
-- 배속을 올려도 소리가 겹치지 않도록 실제 재생 시간으로 간격을 둡니다.
function ui.cue(name,step)
  local cue=cues[name]
  local practicing=phase=="title" and rules.practiceActive and rules.practiceActive()
  if muted or (phase~="play" and not practicing) or not cue or clock<cue.ready then return end
  local data=cue.data
  for _,source in ipairs(cue.voices) do
    if not source:isPlaying() then
      if data.rise then
        local semitones=scaleSteps[math.max(1,math.min(8,math.floor(step or 1)))]
        source:setPitch(2^(semitones*data.rise/12))
      end
      source:setVolume(data.gain)
      source:play()
      cue.ready=clock+data.gap
      return
    end
  end
end
local function audio()
  if phase=="play" and not muted then music:play() else music:pause() end
  if muted or phase=="pause" or phase=="title" then
    if muted or edition.cues then for _,s in ipairs(sounds) do s:stop() end end
    for _,cue in pairs(cues) do
      cue.ready=0
      for _,source in ipairs(cue.voices) do source:stop() end
    end
  end
end

local function checkpoint()
  local data=save.encode(state)
  if love.filesystem.write("run.txt",data) then resume=data warning=nil
  else warning="저장 공간을 확인하세요" end
  autosave=0
end
local function start(continue)
  local ok,loaded=false,nil
  if continue and resume then ok,loaded=pcall(save.decode,resume) end
  if continue and not ok then warning="이어갈 기록이 없어요" return end
  state=loaded or rules.new(love.math.random(1,1000000),best)
  phase,particles,warning,autosave="play",{},nil,0
  if not continue then checkpoint() end
  audio()
end
function love.load()
  g.setDefaultFilter("nearest","nearest")
  g.setFont(font(16))
  if rules.load then rules.load() end
  hero=g.newImage("assets/hero.png")
  object=g.newImage("assets/object.png")
  sounds[1]=love.audio.newSource("assets/action.wav","static")
  sounds[2]=love.audio.newSource("assets/reward.wav","static")
  for _,s in ipairs(sounds) do s:setVolume(.32) end
  for name,data in pairs(edition.cues or {}) do
    local source=love.audio.newSource(data.path,"static")
    cues[name]={data=data,ready=0,voices={source,source:clone(),source:clone()}}
  end
  music=love.audio.newSource("assets/theme.wav","stream")
  music:setLooping(true)
  music:setVolume(edition.cues and .23 or .12)
  if love.filesystem.getInfo("best.txt") then best=tonumber((love.filesystem.read("best.txt"))) or 0 end
  if love.filesystem.getInfo("run.txt") then resume=love.filesystem.read("run.txt") end
  if resume=="" then resume=nil end
end

local function press(key,x,y)
  if phase=="play" and state.outcome then return end
  if key=="m" then muted=not muted audio() return end
  if phase=="title" and rules.titlePress and rules.titlePress(key,x,y,ui) then return end
  if key=="t" then
    if phase=="play" or phase=="pause" then checkpoint() end
    phase="title" audio() return
  end
  if phase=="title" or phase=="win" or phase=="lose" then
    if key=="c" or (x and resume and x>=330 and y>=257 and y<=312) then start(true)
    elseif key=="return" or key=="space" or x then start(false) end
  elseif key=="p" or phase=="pause" and (x or key=="return") then
    if phase=="play" then phase="pause" checkpoint() else phase="play" end
    audio()
  elseif phase=="play" then rules.press(state,key,x,y,ui) end
end
function love.keypressed(key,code,repeated) if not repeated then press(key) end end
local function logical(x,y)
  local w,h=g.getDimensions()
  local k=math.min(w/640,h/360)
  return (x-(w-640*k)/2)/k,(y-(h-360*k)/2)/k
end
local function point(x,y)
  x,y=logical(x,y)
  if x>=0 and y>=0 and x<640 and y<360 then press("pointer",x,y) end
end
function love.mousepressed(x,y,b,touch) if b==1 and not touch then point(x,y) end end
function love.touchpressed(id,x,y) if not finger then finger=id point(x,y) end end
local function drag(x,y)
  if phase=="play" and not state.outcome and rules.drag then x,y=logical(x,y) rules.drag(state,x,y,ui) end
end
function love.mousemoved(x,y,dx,dy,touch) if not touch and love.mouse.isDown(1) then drag(x,y) end end
function love.touchmoved(id,x,y) if id==finger then drag(x,y) end end
local function release(key,x,y)
  if phase=="play" and rules.release then rules.release(state,key,x,y,ui) end
end
function love.mousereleased(x,y,b,touch) if b==1 and not touch then release("pointer",logical(x,y)) end end
function love.touchreleased(id,x,y) if id==finger then finger=nil release("pointer",logical(x,y)) end end
function love.keyreleased(key) release(key) end
function love.focus(active) if not active and phase=="play" then finger=nil press("p") end end
function love.quit() if phase=="play" then checkpoint() end end

function love.update(dt)
  clock=clock+dt
  if phase~="play" then return end
  for i=#particles,1,-1 do
    local p=particles[i]
    p.age=p.age+dt
    if p.age>.38 then table.remove(particles,i) end
  end
  if not state.outcome then rules.update(state,math.min(dt,.1),ui) end
  autosave=autosave+dt
  if state.outcome then
    phase=state.outcome
    best=math.max(best,rules.total(state))
    love.filesystem.write("best.txt",tostring(best))
    love.filesystem.write("run.txt","")
    resume=nil
    audio()
  elseif autosave>=5 then checkpoint() end
end

local function panel()
  g.clear(.035,.058,.105)
  for i=1,60 do
    g.setColor(accent[1],accent[2],accent[3],.12+.08*math.sin(i+clock))
    g.circle("fill",(i*177)%640,(i*73+clock*5)%360,1+i%3)
  end
  ui.box(40,29,560,302,.07,.105,.175)
  ui.box(64,54,5,60,unpack(accent))
  ui.sprite(529,84+math.sin(clock*2)*4,70)
  ui.text(edition.title,88,47,380,"left",30)
  ui.text("최고 기록  "..best.."    /    "..(muted and "소리 꺼짐" or "소리 켜짐"),90,91,360)
  if phase=="title" then
    for i,text in ipairs(edition.play) do ui.text(i.."   "..text,74,105+i*34,490,"left",17) end
  else
    ui.text(state.ending or (phase=="win" and "여정을 마쳤어요" or "이번 여정은 여기까지"),72,138,496,"center",26)
    ui.text("이번 기록   "..rules.total(state),72,193,496,"center",20)
  end
  ui.box(72,257,resume and 239 or 496,47,.12,.35,.44)
  ui.text("Enter   새 게임",72,268,resume and 239 or 496,"center",18)
  if resume then ui.box(330,257,238,47,.24,.27,.46) ui.text("C   이어하기",330,268,238,"center",18) end
  ui.text(warning or "P  일시정지·저장     T  제목으로     M  소리",40,333,560,"center",14)
end
function love.draw()
  local w,h=g.getDimensions()
  local k=math.min(w/640,h/360)
  g.push("all")
  g.translate((w-640*k)/2,(h-360*k)/2)
  g.scale(k,k)
  if phase=="play" or phase=="pause" then
    g.clear(.04,.06,.11)
    g.push("all") rules.draw(state,ui) g.pop()
    for _,p in ipairs(particles) do
      for i=1,8 do
        local d=p.age*88
        g.setColor(1,p.index==1 and .48 or .9,.38,1-p.age/.4)
        g.circle("fill",p.x+math.cos(i*.785)*d,p.y+math.sin(i*.785)*d,2.5)
      end
    end
    if phase=="pause" then
      g.setColor(0,0,0,.7) g.rectangle("fill",0,0,640,360)
      ui.text(warning or "잠시 멈춤 · 저장 완료",20,134,600,"center",26)
      ui.text("P 또는 터치로 계속    /    T 제목으로",20,195,600,"center",17)
    end
  elseif phase=="title" and rules.title then rules.title(ui,edition,clock,best,muted,resume,warning)
  elseif (phase=="win" or phase=="lose") and rules.result then rules.result(state,ui,clock,best)
  else panel() end
  g.pop()
end
