-- 속도를 240으로 바꾸고 다시 실행해 보세요.
local speed = 120
local x, y = 100, 212
local mode, move, hero, sky, tone, loop
local title, hud, shader, inverted
local drawn = false
local status = ""

local function hang(phase)
  if mode == "hang-" .. phase then
    print("ENTER " .. mode)
    while true do end
  end
end

function love.load()
  mode = require("mode")
  move = require("game.move")
  print(string.format("LOVE %d.%d.%d", love.getVersion()))
  print("mode=" .. mode .. " speed=" .. speed)
  hang("load")
  if mode == "error" then move.fail() end

  love.graphics.setDefaultFilter("nearest", "nearest")
  hero = love.graphics.newImage("assets/hero.png")
  sky = love.graphics.newImage("assets/dusk.png")
  title = love.graphics.newFont("assets/ko.ttf", 24)
  hud = love.graphics.newFont("assets/ko.ttf", 12)
  tone = love.audio.newSource("assets/tone.wav", "static")
  loop = tone:clone()
  loop:setLooping(true)

  local fs = love.filesystem
  print("save=" .. fs.getSaveDirectory())
  local old = fs.getInfo("probe.txt") and fs.read("probe.txt")
  print("probe=" .. (old or "absent"))
  print("step=" .. move.step(100, 1, speed, 0.5))
end

local function held(key)
  return love.keyboard.isDown(key) and 1 or 0
end

function love.update(dt)
  if drawn then hang("update") end
  local dx = held("right") - held("left")
  local dy = held("down") - held("up")
  x = math.max(0, math.min(576, move.step(x, dx, speed, dt)))
  y = math.max(0, math.min(296, move.step(y, dy, speed, dt)))
end

local function toggleShader()
  if not shader then
    local ok, result = pcall(love.graphics.newShader, [[
      vec4 effect(vec4 color, Image tex, vec2 uv, vec2 screen) {
        vec4 px = Texel(tex, uv) * color;
        return vec4(vec3(1.0) - px.rgb, px.a);
      }
    ]])
    if not ok then
      print("shader unsupported " .. love.system.getOS())
      print(result)
      status = "반전 실패"
      return
    end
    shader = result
  end
  inverted = not inverted
  print("shader=" .. tostring(inverted))
end

function love.keypressed(key, scancode, repeated)
  if repeated then return end
  if key == "space" then
    tone:stop()
    tone:play()
    print("tone=play")
  elseif key == "l" then
    if loop:isPlaying() then loop:stop() else loop:play() end
    print("loop=" .. tostring(loop:isPlaying()))
  elseif key == "f" then
    local fs, text = love.filesystem, "M0 " .. speed
    local ok, err = fs.write("probe.txt", text)
    local same = ok and fs.read("probe.txt") == text
    status = same and "저장 완료" or "저장 실패"
    print("probe match=" .. tostring(same) .. " " .. (err or text))
  elseif key == "s" then
    toggleShader()
  end
end

function love.keyreleased(key)
  print(string.format("up %s x=%d y=%d", key, x, y))
end

function love.draw()
  if drawn then hang("draw") end
  local g = love.graphics
  if inverted then g.setShader(shader) end
  g.draw(sky, 0, 0, 0, 2, 2)
  g.setColor(0.07, 0.04, 0.16, 0.5)
  g.ellipse("fill", x + 32, y + 60, 27, 6)
  g.setColor(1, 1, 1)
  g.draw(hero, math.floor(x), math.floor(y), 0, 2, 2)
  g.setShader()
  g.setFont(title)
  g.print("별을 모아요", 20, 18)
  g.setColor(0.08, 0.06, 0.2, 0.88)
  g.rectangle("fill", 0, 328, 640, 32)
  g.setColor(1, 1, 1)
  g.setFont(hud)
  g.print(string.format("X %03d   Y %03d    속도 %d", x, y, speed), 18, 338)
  g.printf(status .. "    " .. mode, 0, 338, 622, "right")
  drawn = true
end
