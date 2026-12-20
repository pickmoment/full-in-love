-- 발판은 왼쪽 끝 x, 윗면 y, 너비 순서입니다. true를 붙이면 공중 발판입니다.
local trail = {
  width = 2880, gate = 532, goal = 2770,
  platforms = {
    {0, 220, 768}, {324, 154, 96, true},
    {824, 244, 192}, {896, 180, 96, true},
    {1072, 210, 128}, {1256, 174, 128},
    {1440, 220, 288}, {1576, 154, 96, true},
    {1784, 192, 96, true}, {1936, 160, 96, true},
    {2088, 210, 288}, {2192, 146, 96, true},
    {2440, 236, 96}, {2592, 202, 288},
  },
  flags = { {x = 1490, y = 220}, {x = 2140, y = 210} },
  stars = {
    {id = "meadow-1", x = 180, y = 206},
    {id = "meadow-2", x = 276, y = 206},
    {id = "meadow-3", x = 372, y = 206},
    {id = "meadow-4", x = 372, y = 116},
    {id = "forest-1", x = 710, y = 206},
    {id = "forest-2", x = 944, y = 150},
    {id = "forest-3", x = 1136, y = 188},
    {id = "forest-4", x = 1320, y = 152},
    {id = "river-1", x = 1624, y = 130},
    {id = "river-2", x = 1832, y = 170},
    {id = "river-3", x = 1984, y = 138},
    {id = "ridge-1", x = 2240, y = 122},
    {id = "ridge-2", x = 2490, y = 214},
    {id = "ridge-3", x = 2656, y = 180},
  },
}

local gravity, jumpSpeed = 850, 405

function trail.spawn(p, x, y)
  p.x, p.y, p.vy = x, y, 0
  p.facing, p.grace, p.buffer = 1, 0, 0
  p.grounded = false
  for _, block in ipairs(trail.platforms) do
    if x >= block[1] and x <= block[1]+block[3] and y == block[2] then
      p.grounded, p.grace = true, 0.1
    end
  end
end

-- 가장자리에서 조금 늦게 누르거나 착지 직전에 눌러도 한 번 점프합니다.
function trail.step(p, nextX, dt)
  local jumped = p.buffer > 0 and p.grace > 0
  if jumped then
    p.vy, p.grace, p.buffer = -jumpSpeed, 0, 0
  end
  p.buffer = math.max(0, p.buffer - dt)
  p.grace = math.max(0, p.grace - dt)
  if nextX ~= p.x then p.facing = nextX < p.x and -1 or 1 end
  p.x = math.max(12, math.min(trail.width-12, nextX))
  local oldY = p.y
  p.vy = p.vy + gravity * dt
  p.y = oldY + p.vy * dt
  p.grounded = false
  -- 아래로 내려올 때 발이 통과한 가장 높은 윗면에 착지합니다.
  for _, block in ipairs(trail.platforms) do
    local x, y, w = unpack(block)
    if p.x >= x-5 and p.x <= x+w+5 and oldY <= y and p.y >= y then
      p.y, p.vy, p.grounded, p.grace = y, 0, true, 0.1
    end
  end
  return jumped
end

function trail.camera(x)
  return math.floor(math.max(0, math.min(trail.width - 640, x - 240)) + 0.5)
end

return trail
