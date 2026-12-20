-- 에셋의 횡스크롤 월드맵을 편집하면 이 모듈이 다시 만들어집니다.
local coast = require("assets.coast")

function love.load()
  coast:load()
end

function love.update(dt)
  coast:update(dt)
end

function love.keypressed(key)
  coast:keypressed(key)
end

function love.mousepressed(x, y, button)
  coast:mousepressed(x, y, button)
end

function love.draw()
  coast:draw()
  -- 점수판이나 대사는 지도를 그린 뒤에 추가하세요.
end
