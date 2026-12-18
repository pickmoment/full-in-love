local function move(x, direction, speed, dt)
  return x + direction * speed * dt
end

local function fail()
  error("M0_ERROR")
end

return { step = move, fail = fail }
