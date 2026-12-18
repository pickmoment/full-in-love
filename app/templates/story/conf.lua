function love.conf(t)
  t.identity = "full-in-love-walk"
  t.version = "11.5"
  t.window.title = "Full in Love"
  t.window.width, t.window.height = 640, 360
  t.window.resizable = true
  -- Read the last three launch arguments before creating the first graphics context.
  if arg and (arg[#arg] == "integer" or arg[#arg] == "fit") then
    local w, h = tonumber(arg[#arg-2]), tonumber(arg[#arg-1])
    if w and h and w > 0 and h > 0 then
      t.window.width, t.window.height = w, h
    end
  end
end
