-- 그림을 그리는 도구를 준비해요.
local space = require("space")

local name = "별호"
local x = 80
local speed = 0
local flying = false

function love.load()
  space.setup()
end

function love.draw()
  space.draw(name, x, speed, flying)
end
