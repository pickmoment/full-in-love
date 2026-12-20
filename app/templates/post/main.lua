local letter = require("letter")
local utf8 = require("utf8")
local g = love.graphics
local sky, hero
local stage, text, elapsed, bag, delivered
local options = {
  counter = {"우체부와 대화"},
  ask = {"편지 받기", "오늘은 쉬기"},
  road = {"호수에 배달", "돌아가기"},
  result = {"하루 마치기"},
  finish = {"다시 시작"}
}

local function say(nextStage, message)
  stage, text, elapsed = nextStage, message, 0
end

local function reset()
  bag, delivered = {}, false
  say("counter", "숲속 우체국에 오신 걸 환영해요.")
end

function love.load()
  g.setDefaultFilter("nearest", "nearest")
  g.setFont(g.newFont("assets/ko.ttf", 20))
  sky = g.newImage("assets/dusk.png")
  hero = g.newImage("assets/hero.png")
  reset()
end

local function selectOption(index)
  if not options[stage][index] then return end
  if elapsed < utf8.len(text) / 16 and letter.reveal(text, elapsed) ~= text then
    elapsed = utf8.len(text)
    return
  end
  if stage == "counter" then
    say("ask", letter.greet("별이"))
  elseif stage == "ask" then
    if index == 1 then letter.pack(bag) end
    say(index == 1 and "road" or "result", letter.choose(index))
  elseif stage == "road" then
    delivered = index == 1 and letter.deliver(bag)
    say("result", delivered and "호수에 편지를 전했어요!" or "배달하지 않고 돌아왔어요.")
  elseif stage == "result" then
    say("finish", letter.ending(delivered, bag))
  else
    reset()
  end
end

function love.update(dt)
  elapsed = elapsed + dt
end

function love.draw()
  g.setColor(1, 1, 1)
  g.draw(sky, 0, 0, 0, 2, 2)
  g.draw(hero, 290, 80, 0, 2, 2)
  g.print("숲속 우체국", 20, 14)
  g.printf(bag.mail and "가방  ·  편지 1통" or "빈 가방", 0, 14, 620, "right")
  g.setColor(0.09, 0.08, 0.2, 0.95)
  g.rectangle("fill", 24, 156, 592, 180, 16)
  g.setColor(1, 0.85, 0.62)
  g.print(stage == "ask" and "우체부 별이" or "오늘의 이야기", 50, 170)
  g.setColor(1, 1, 1)
  g.printf(letter.reveal(text, elapsed), 50, 204, 540)
  for i, label in ipairs(options[stage]) do
    local x = 50 + (i-1)*280
    g.setColor(0.24, 0.26, 0.43)
    g.rectangle("fill", x, 272, 260, 48, 9)
    g.setColor(0.68, 1, 0.88)
    g.printf(i .. "   " .. label, x, 282, 260, "center")
  end
end

function love.keypressed(key)
  if key == "1" or key == "return" then selectOption(1)
  elseif key == "2" then selectOption(2) end
end

local function point(x, y)
  if y < 272 or y > 320 then return end
  if x >= 50 and x <= 310 then selectOption(1)
  elseif x >= 330 and x <= 590 then selectOption(2) end
end

function love.mousepressed(x, y, button, touch)
  if not touch then point(x, y) end
end
function love.touchpressed(id, x, y) point(x, y) end
