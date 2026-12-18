-- 그림과 터치 입력을 준비하는 도구예요. 게임 규칙은 main.lua에 있어요.
local sky = {}
local g = love.graphics
local star, font

function love.load()
  star = g.newImage("assets/star.png")
  star:setFilter("nearest", "nearest")
  font = g.newFont("assets/ko.ttf", 26)
  g.setFont(font)
end

function sky.background()
  g.clear(0.08, 0.07, 0.19)
  for i = 1, 75 do
    local x, y = (i * 193) % 640, (i * i * 13) % 360
    local light = 0.5 + 0.3 * math.sin(love.timer.getTime() * 2 + i)
    g.setColor(0.74, 0.7, 1, light)
    g.rectangle("fill", x, y, 3, 3)
    if i % 8 == 0 then
      g.rectangle("fill", x - 3, y, 9, 3)
      g.rectangle("fill", x, y - 3, 3, 9)
    end
  end
  g.setColor(1, 1, 1)
end

function sky.star(x, y)
  g.setColor(1, 0.73, 0.18, 0.07)
  g.circle("fill", x, y, 47)
  g.setColor(1, 1, 1)
  g.draw(star, x - 32, y - 32, 0, 4, 4)
end

function sky.text(message)
  g.print(message, 22, 14)
end

-- 별콩 중심에서 가로와 세로로 각각 32픽셀 이내인지 확인해요.
function sky.hit(mx, my, x, y)
  return math.abs(mx - x) <= 32 and math.abs(my - y) <= 32
end

function sky.win()
  sky.star(320, 128)
  g.setColor(1, 0.86, 0.51)
  g.printf("별콩을 다 모았어요!", 0, 190, 640, "center")
end

-- 터치 한 번도 마우스 클릭 한 번처럼 처리해요.
function love.touchpressed(id, x, y)
  if love.mousepressed then love.mousepressed(x, y, 1, false) end
end

return sky
