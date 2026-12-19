-- 우주선의 위치와 비행 규칙은 main.lua에서 정해요.
local space = {}
local g = love.graphics
local label, heading

function space.setup()
  label = g.newFont("assets/ko.ttf", 18)
  heading = g.newFont("assets/ko.ttf", 24)
  g.setFont(label)
  g.setBackgroundColor(0.07, 0.055, 0.16)
end

local function moon()
  g.setColor(0.56, 0.71, 1, 0.08)
  g.circle("fill", 520, 180, 84)
  g.setColor(0.56, 0.71, 1, 0.13)
  g.circle("fill", 520, 180, 70)
  g.setColor(0.69, 0.78, 0.94)
  g.circle("fill", 520, 180, 56)
  g.setColor(0.94, 0.95, 1)
  g.circle("fill", 514, 176, 51)
  g.setColor(0.79, 0.84, 0.96)
  g.circle("fill", 502, 147, 9)
  g.circle("fill", 538, 160, 5)
  g.circle("fill", 533, 202, 13)
  g.circle("fill", 492, 201, 6)
end

local function ship(x, flying)
  g.push()
  g.translate(x, 180)
  if flying then
    g.setColor(1, 0.51, 0.28)
    g.polygon("fill", -25,-9, -53,0, -25,9)
    g.setColor(1, 0.92, 0.5)
    g.polygon("fill", -22,-5, -43,0, -22,5)
  end
  g.setColor(1, 0.39, 0.57)
  g.polygon("fill", -4,-8, -26,-24, -22,-5)
  g.polygon("fill", -4,8, -26,24, -22,5)
  g.setColor(0.4, 0.46, 0.7)
  g.rectangle("fill", -28, -10, 12, 20, 3)
  g.setColor(0.95, 0.97, 1)
  g.ellipse("fill", 0, 0, 30, 14)
  g.setColor(1, 0.45, 0.61)
  g.polygon("fill", 18,-11, 34,0, 18,11)
  g.setColor(0.13, 0.2, 0.4)
  g.circle("fill", 4, 0, 10)
  g.setColor(0.38, 0.87, 0.97)
  g.circle("fill", 4, 0, 7)
  g.setColor(1, 1, 1)
  g.circle("fill", 6, -2, 2)
  g.pop()
end

function space.draw(name, x, speed, flying)
  for i = 1, 85 do
    g.setColor(0.8, 0.87, 1, 0.22 + (i % 5) * 0.12)
    g.circle("fill", (i * 197) % 640, 66 + (i * i * 13) % 220, i % 7 == 0 and 2 or 1)
  end
  g.setColor(0.52, 0.68, 1, 0.5)
  for px = 80, 520, 14 do g.rectangle("fill", px, 179, 6, 2) end
  moon()
  ship(x, flying)
  g.setColor(1, 1, 1)
  g.setFont(heading)
  g.print(name, 24, 18)
  g.setFont(label)
  g.printf("위치  " .. math.floor(x) .. "     설정 속도  " .. speed, 0, 24, 616, "right")
  g.setColor(0.57, 0.93, 0.86)
  g.printf(x == 520 and "달 도착!" or "목표 520", 435, 268, 170, "center")
  g.setColor(1, 1, 1)
end

-- 터치도 클릭과 같은 비행 규칙을 사용해요.
function love.touchpressed()
  if love.mousepressed then love.mousepressed() end
end

return space
