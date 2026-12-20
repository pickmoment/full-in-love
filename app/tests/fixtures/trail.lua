-- Drive the template's own callbacks. No changes to the level or jump velocities.
local function runTrail(dt)
  local key = "right"
  love.keyboard.isDown = function(name) return name == key end
  local function runTo(x)
    local frames = 0
    while player.x < x and not talking and not finished do
      love.update(dt)
      frames = frames + 1
      assert(frames*dt < 6, "stuck before "..x.." at "..player.x)
    end
  end

  runTo(372)
  assert(count == 3 and camera > 0)
  key = nil
  love.keypressed("up")
  for i=1,math.ceil(1/dt) do love.update(dt) end
  assert(count == 4 and player.grounded and player.y == 154)
  key = "right"
  runTo(532)
  assert(talking)
  love.keypressed("return")
  love.keypressed("return")
  assert(place == "forest")
  for _, x in ipairs({745, 870, 995, 1180, 1360, 1548, 1716, 1860, 2015, 2174, 2358, 2520}) do
    runTo(x)
    love.keypressed("space")
  end
  runTo(trail.width)
  assert(finished and camera == trail.width-640 and checkpoint == 2 and falls == 0)
  assert(count == #stars, "collected "..count)
  love.keypressed("space")
  assert(not finished and place == "meadow" and camera == 0 and player.x == 100)
  assert(count == 0 and checkpoint == 0 and falls == 0)
  for _, star in ipairs(stars) do assert(not star.collected) end
end
