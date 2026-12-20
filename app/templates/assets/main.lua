-- 에셋 편집 실습 · 원본을 편집하면 같은 경로에 실행용 파일이 생겨요.
local g=love.graphics
local intro
local gem, sheet, frames, clip, pickup, music, spark, glow
local x, y, count, elapsed, age=150,165,0,0,10
local points={{150,165},{467,210},{304,111}}
local function reset()
  if spark and spark.stop then spark:stop() end
  count,age=0,10
  x,y=points[1][1],points[1][2]
end
function love.load()
  g.setDefaultFilter("nearest","nearest")
  g.setFont(g.newFont("assets/ko.ttf",18))
  gem=g.newImage("assets/gem.png")
  sheet=g.newImage("assets/glint.png")
  local data=require("assets.glint_frames")
  clip=data.clips.walk
  frames={}
  for i,f in ipairs(data.frames) do
    frames[i]=g.newQuad(f.x,f.y,f.w,f.h,sheet:getDimensions())
  end
  pickup=love.audio.newSource("assets/pickup.wav","static")
  music=love.audio.newSource("assets/loop.ogg","stream")
  music:setLooping(true)
  music:setVolume(0.25)
  local introPath="assets/loop-intro.ogg"
  if love.filesystem.getInfo(introPath) then
    intro=love.audio.newSource(introPath,"stream")
    intro:setVolume(0.25)
    intro:play()
  else music:play() end
  spark=require("assets.spark")
  if spark.load then spark:load() else glow=g.newImage(spark.texturePath) end
end
local burstX,burstY
local function collect(px,py)
  if count==3 then reset() return end
  if px and (px-x)^2+(py-y)^2>44^2 then return end
  if spark.play then spark:play(x,y) end
  pickup:stop()
  pickup:play()
  count,burstX,burstY,age=count+1,x,y,0
  if count<3 then x,y=points[count+1][1],points[count+1][2] end
end
function love.keypressed(key,scan,repeated)
  if key=="space" and not repeated then collect() end
end
function love.mousepressed(px,py,b,touch) if b==1 and not touch then collect(px,py) end end
function love.touchpressed(id,px,py) collect(px,py) end
function love.update(dt)
  if spark.update then dt=spark:update(dt) end
  elapsed,age=elapsed+dt,age+dt
  if intro and not intro:isPlaying() then
    intro=nil
    music:play()
  end
end
function love.draw()
  if spark.beginScene then spark:beginScene() end
  g.clear(0.05,0.07,0.16)
  g.setColor(0.27,0.37,0.61)
  for i=1,58 do g.circle("fill",i*89%638,i*i*73%360,1+i%2) end
  g.setColor(0.16,0.2,0.37)
  g.circle("fill",320,690,416)
  g.setColor(1,1,1)
  g.print("달 기지  /  표본 채집",22,16)
  g.print(count.." / 3",553,16)
  if count<3 then
    local step=math.floor(elapsed/clip.frames[1].duration)
    local frame=clip.frames[clip.loop and step%#clip.frames+1 or math.min(step+1,#clip.frames)]
    local q=frames[frame.frame]
    local _,_,w,h=q:getViewport()
    g.draw(sheet,q,x+33,y-34,0,36/w,36/h,w/2,h/2)
    g.draw(gem,x-40,y-40,0,80/gem:getWidth(),80/gem:getHeight())
  end
  g.printf(count==3 and "채집 완료!  ·  Space 또는 터치로 다시 시작" or "빛나는 표본을 누르거나 Space로 채집하세요",0,307,640,"center")
  if spark.draw then spark:draw()
  elseif age<spark.lifetimeSec then
    local c=spark.colorRGBA
    g.setColor(c[1],c[2],c[3],c[4]*(1-age/spark.lifetimeSec))
    for i=1,spark.count do
      local a,r=i*math.pi*2/spark.count,age*spark.speedPxPerSec
      g.draw(glow,burstX+r*math.cos(a),burstY+r*math.sin(a),a,3,3,1.5,1.5)
    end
  end
end
