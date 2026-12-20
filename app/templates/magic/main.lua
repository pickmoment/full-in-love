local g = love.graphics
local hero, sky, spark, cfg, sound, music
local enemy, bolt, hp, shake, fade, time

local function flight(dt)
  return
end

local function burst()
  return
end

local function impact()
  return
end

local function health()
  return
end

local function audio(event)
  return
end

local function transition(dt)
  return
end

local function reset()
  enemy, bolt, hp, shake, fade, time = 490, nil, 5, 0, 0, 0
  spark:reset()
  audio("start")
end

function love.load()
  g.setDefaultFilter("nearest", "nearest")
  g.setFont(g.newFont("assets/ko.ttf", 19))
  hero = g.newImage("assets/hero.png")
  sky = g.newImage("assets/dusk.png")
  sound = love.audio.newSource("assets/hit.wav", "static")
  music = love.audio.newSource("assets/loop.ogg", "stream")
  music:setVolume(0.25)
  music:setLooping(true)
  cfg = require("assets.spark")
  spark = g.newParticleSystem(g.newImage(cfg.texturePath), cfg.count * 5)
  spark:setEmissionRate(0)
  spark:setParticleLifetime(cfg.lifetimeSec)
  spark:setSpread(math.pi * 2)
  spark:setSpeed(cfg.speedPxPerSec)
  local r, green, b, a = unpack(cfg.colorRGBA)
  spark:setColors(r, green, b, a, r, green, b, 0)
  reset()
end

function love.update(dt)
  dt = math.min(dt, 0.04)
  time = time + dt
  shake = math.max(0, shake - dt)
  spark:update(dt)
  if hp <= 0 then
    transition(dt)
    return
  end
  flight(dt)
  if bolt and bolt >= enemy - 24 then
    hp, bolt = hp - 1, nil
    burst()
    impact()
    audio("hit")
    if hp == 0 then audio("end") end
  end
end

function love.draw()
  g.push()
  if shake > 0 then g.translate(math.random(-3, 3), math.random(-3, 3)) end
  g.setColor(1, 1, 1)
  g.draw(sky, 0, 0, 0, 2, 2)
  g.draw(hero, 56, 168, 0, 2, 2)
  if hp > 0 then
    if shake > 0 then g.setColor(1, 1, 1) else g.setColor(0.6, 0.36, 1) end
    g.circle("fill", enemy, 200, 24)
    g.setColor(0.13, 0.08, 0.2)
    g.circle("fill", enemy - 9, 196, 4)
    g.circle("fill", enemy + 7, 196, 4)
  end
  g.setColor(1, 0.92, 0.47)
  if bolt then g.circle("fill", bolt, 200, 9) end
  g.setColor(1, 1, 1)
  g.draw(spark)
  g.pop()
  g.print("마법사의 수련장    ·    남은 체력 " .. hp, 22, 18)
  g.setColor(0.48, 1, 0.82)
  health()
  g.setColor(1, 1, 1)
  if hp <= 0 then
    g.setColor(0.08, 0.06, 0.2, fade)
    g.rectangle("fill", 0, 0, 640, 360)
    g.setColor(1, 1, 1)
    g.printf("수련 성공!   눌러서 한 번 더", 0, 148, 640, "center")
  else
    g.printf("Space 또는 화면을 눌러 마법 쏘기", 0, 312, 640, "center")
  end
end

local function cast()
  if hp <= 0 then reset()
  elseif not bolt then bolt = 118 end
end
function love.keypressed(key)
  if key == "space" then cast() end
end
function love.mousepressed(x, y, button, touch)
  if not touch then cast() end
end
function love.touchpressed() cast() end
