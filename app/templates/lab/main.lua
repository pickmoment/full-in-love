-- 화면을 그리는 도구와 한 판 동안 기억할 값이에요.
local station = require("station")
local rover, target, samples, score, best

-- 1장. 탐사차와 목적지
local function newRover()
  return { x = 80, speed = 0 }
end

local function choose(mx)
  return rover.x
end

local function limit(x)
  return x
end

-- 2장. 방향과 분기
local function direction()
  return 0
end

local function move(dt)
  return
end

function love.keypressed(key)
  return
end

local function sector()
  return "미확인"
end

-- 3장. 조건 조합과 충돌
local function inBase()
  return false
end

local function signal()
  return "대기"
end

-- 4장. 반복문
local function posts()
  return
end

local function blocks()
  return 0
end

local function pings()
  return 0
end

-- 5장. 광석 목록
local function newSamples()
  return {}
end

local function drawSamples()
  return
end

local function findSample()
  return nil
end

-- 6장. 수집과 게임 상태
local function collect(i, points)
  return
end

local function cleared()
  return false
end

local function layout()
  return newSamples()
end

-- 7장. 화면과 모듈
local function mark()
  return
end

local function caption()
  return
end

local function reward()
  return 1
end

-- 8장. 관찰과 저장
local function report()
  return
end

local function record()
  return
end

local function loadBest()
  return 0
end

-- 아래는 위에서 만든 규칙을 연결하는 코드예요.
local function reset()
  rover = newRover()
  target = rover.x
  samples = layout()
  score = 0
end

function love.load()
  station.setup()
  best = loadBest()
  reset()
end

local function press(mx, my)
  if cleared() then
    reset()
  elseif my >= 286 and mx <= 106 then
    love.keypressed("left")
  elseif my >= 286 and mx >= 534 then
    love.keypressed("right")
  else
    target = limit(choose(mx))
  end
end

function love.mousepressed(mx, my, button, touch)
  if not touch then press(mx, my) end
end

function love.touchpressed(id, tx, ty)
  press(tx, ty)
end

function love.update(dt)
  if cleared() then return end
  move(dt)
  local before = score
  collect(findSample(), reward())
  if score ~= before then
    report()
    record()
  end
end

function love.draw()
  station.sky()
  station.status(sector(), inBase(), signal(), blocks(), pings())
  posts()
  mark()
  drawSamples()
  station.car(rover.x, target)
  station.panel(rover, target, direction(), #samples, findSample(), score, best)
  caption()
  if cleared() then station.finish(score) end
end
