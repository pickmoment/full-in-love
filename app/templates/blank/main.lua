function love.load()
  love.graphics.setFont(love.graphics.newFont("assets/ko.ttf", 20))
end

function love.draw()
  love.graphics.setColor(1, 0.6, 0.75)
  love.graphics.print("안녕, LÖVE!", 32, 32)
end
