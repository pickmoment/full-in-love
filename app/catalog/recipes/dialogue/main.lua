local requiredStars = 3
local stars = 3
local font, branch, forest, closed

function love.load()
  font = love.graphics.newFont("assets/ko.ttf", 24)
end

function love.keypressed(key, scancode, isrepeat)
  if isrepeat then return end
  if not branch and key == "right" then
    forest = stars >= requiredStars
    branch = forest and "숲으로 가자!" or "조금 더 걸어 볼까?"
  elseif not branch and key == "left" then
    branch = "초원에 남자."
  elseif branch and key == "return" then
    closed = true
  end
end

function love.draw()
  love.graphics.setFont(font)
  love.graphics.setColor(1, 1, 1)
  if closed then
    love.graphics.print(forest and "숲" or "초원", 60, 90)
  elseif branch then
    love.graphics.print(branch, 60, 90)
    love.graphics.print("Enter · 닫기", 60, 130)
  else
    love.graphics.print("별 3개를 모았어요.", 60, 90)
    love.graphics.print("← 남기     → 가기", 60, 130)
  end
end
