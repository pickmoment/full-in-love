-- 화면과 입력을 위한 도구예요. 보석을 받는 규칙은 main.lua에서 만들어요.
local rain = {}
local g = love.graphics
local time = 0

function rain.setup()
  g.setDefaultFilter("nearest", "nearest")
  g.setFont(g.newFont("assets/ko.ttf", 22))
end

-- 프레임 표에 적힌 위치와 크기로 한 장씩 잘라 그릴 준비를 해요.
function rain.animation(sheet)
  local image = g.newImage(sheet.pages[1])
  local frames = {}
  for i, frame in ipairs(sheet.frames) do
    frames[i] = g.newQuad(frame.x, frame.y, frame.w, frame.h, image:getDimensions())
  end
  return {image = image, frames = frames, fps = sheet.clips.walk.fps,
          width = sheet.frames[1].w, height = sheet.frames[1].h}
end

function rain.move(player, dt)
  time = time + dt
  if love.keyboard.isDown("left") then player = player - 340 * dt end
  if love.keyboard.isDown("right") then player = player + 340 * dt end
  return math.max(32, math.min(608, player))
end

function rain.sky()
  g.clear(0.08, 0.09, 0.22)
  for i = 1, 12 do
    g.setColor(0.08 + i * 0.014, 0.09 + i * 0.014, 0.22 + i * 0.022)
    g.rectangle("fill", 0, i * 24, 640, 25)
  end
  for i = 1, 47 do
    g.setColor(0.76, 0.83, 1, 0.5 + math.sin(time * 2 + i) * 0.3)
    g.rectangle("fill", (i * 173) % 640, 38 + (i * i * 11) % 201, 3, 3)
  end
  for i = 0, 39 do
    g.setColor(0.11, 0.19, 0.33)
    g.circle("fill", i * 17, 318, 43 + 18 * math.sin(i * 0.61))
  end
  g.setColor(0.26, 0.74, 0.63)
  g.rectangle("fill", 0, 320, 640, 6)
  g.setColor(0.08, 0.14, 0.23)
  g.rectangle("fill", 0, 326, 640, 34)
end

function rain.drawHero(hero, player)
  if hero then
    local i = math.floor(time * hero.fps) % #hero.frames + 1
    g.draw(hero.image, hero.frames[i], math.floor(player) - 32, 264, 0, 64 / hero.width, 64 / hero.height)
  else
    g.rectangle("line", player - 28, 284, 56, 32, 6)
  end
end

function rain.draw(gem, hero, x, y, player, score, speed)
  rain.sky()
  g.setColor(1, 1, 1)
  g.print("보석  " .. score .. " / 5", 18, 7)
  g.printf("속도  " .. math.floor(speed), 0, 7, 622, "right")
  if score >= 5 then
    g.printf("보석 다섯 개를 모았어요!", 0, 130, 640, "center")
    g.printf("화면이나 Space를 누르면 새 판", 0, 174, 640, "center")
    return
  end
  if gem then
    g.draw(gem, x - 16, y - 16, 0, 32 / gem:getWidth(), 32 / gem:getHeight())
  else
    g.circle("line", x, y, 12)
  end
  rain.drawHero(hero, player)
  g.setColor(0.82, 0.9, 1)
  g.printf("좌우 방향키 또는 원하는 곳 누르기", 0, 326, 640, "center")
end

return rain
