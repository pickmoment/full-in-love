local sky = require("sky")
local x = 160
local y = 180
local score = 0

function love.draw()
  sky.background()
  sky.star(x, y)
end
