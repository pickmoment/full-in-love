local count = 8
local particles

function love.load()
  local pixel = love.graphics.newImage("assets/particle.png")
  particles = love.graphics.newParticleSystem(pixel, 128)
  particles:setParticleLifetime(0.5)
  particles:setEmissionArea("uniform", 24, 14)
  particles:setLinearAcceleration(0, 45)
end

function love.keypressed(key, scancode, isrepeat)
  if key == "space" and not isrepeat then particles:emit(count) end
end

function love.update(dt)
  particles:update(dt)
end

function love.draw()
  love.graphics.setColor(1, 0.78, 0.38)
  love.graphics.draw(particles, 320, 180)
end
