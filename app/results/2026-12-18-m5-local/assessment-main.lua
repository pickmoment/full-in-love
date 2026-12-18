-- A separate test game. Nothing here is injected into user projects.
local graphics = love.graphics
local present = graphics.present
local frame, image = 0, nil

local function record(phase)
  local stats = graphics.getStats()
  local function field(key) return tostring(stats[key]) end
  print(table.concat({"PROBE", frame, phase, field("drawcalls"), field("drawcallsbatched"), field("texturememory")}, "|"))
end

function love.load()
  local major, minor, revision = love.getVersion()
  print("VERSION|" .. major .. "." .. minor .. "." .. revision)
  -- The built-in game loop calls this after love.draw returns.
  graphics.present = function(...)
    record("before-present")
    present(...)
    record("after-present")
    if frame == 4 then
      print("PROBE-DONE")
      love.event.quit()
    end
  end
end

function love.draw()
  frame = frame + 1
  record("start")
  if frame == 2 then
    image = graphics.newImage(love.image.newImageData(16, 8, "rgba8"), {mipmaps=false})
    record("allocated")
    for i=1,8 do graphics.draw(image, i * 16, 0) end
    record("eight-draws")
    graphics.flushBatch()
    record("flushed")
  elseif frame == 3 then
    graphics.draw(image, 0, 0)
    record("one-draw")
  elseif frame == 4 then
    image:release()
    record("released")
  end
end
