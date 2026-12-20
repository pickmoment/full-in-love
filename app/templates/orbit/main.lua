-- 기본기 4부 · 푸른 궤도 수비대
-- 아래 열 함수를 차례로 고치세요. 먼저 실행해 출발 모습을 살펴보세요.
local function rock(x, y, hp)
  return {x=x, y=y, hp=1}
end

local function grid(rows, cols)
  return {rock(320, 64, 1)}
end

local function fire(shots, x)
  return
end

local function travel(p, dt)
  return
end

local function hit(b, r)
  return false
end

local function tick(elapsed, dt)
  return 0, 0
end

local function phase(left, breached)
  return "play"
end

local function steer(x, dir, dt)
  return x
end

local function reward(score, hp)
  return score
end

local function strike(shots, rocks, score)
  return score
end

-- 한 판의 상태와 입력
local ship, shots, rocks, score, elapsed, state, wave
local function reset()
  ship, shots, rocks = 320, {}, grid(2, 5)
  score, elapsed, state, wave = 0, 0, "play", 0
end

function love.load()
  love.graphics.setFont(love.graphics.newFont("assets/ko.ttf", 15))
  reset()
  state = "title"
end

local function press()
  if state ~= "play" then reset() else fire(shots, ship) end
end

function love.keypressed(key)
  if key == "space" or key == "return" then press() end
end

function love.mousepressed(x, y, button)
  if button ~= 1 then return end
  if state == "play" then ship = math.max(20, math.min(620, x)) end
  press()
end

function love.update(dt)
  if state ~= "play" then return end
  dt = math.min(dt, 0.05)
  local dir = 0
  if love.keyboard.isDown("left") then dir = dir - 1 end
  if love.keyboard.isDown("right") then dir = dir + 1 end
  ship = steer(ship, dir, dt)
  for i = #shots, 1, -1 do
    travel(shots[i], dt)
    if shots[i].y < 0 then table.remove(shots, i) end
  end
  local count
  elapsed, count = tick(elapsed, dt)
  for i = 1, count do
    if wave < 3 then
      wave = wave + 1
      rocks[#rocks+1] = rock(120 + wave*100, 30, 1)
    end
  end
  for _, r in ipairs(rocks) do
    travel(r, dt)
    -- 연습 중 종료 조건을 만들기 전에는 화면 안에 남겨 둬요.
    r.y = math.min(r.y, 290)
  end
  score = strike(shots, rocks, score)
  local breached = false
  for _, r in ipairs(rocks) do
    if r.y >= 290 then breached = true end
  end
  state = phase(#rocks, breached)
end

-- 숫자와 위치를 눈으로 확인하는 계기판
function love.draw()
  local g = love.graphics
  g.clear(0.025, 0.055, 0.14)
  for i=1,80 do
    g.setColor(0.4,0.75,1,0.25 + i%4/7)
    g.circle("fill", i*193%640, i*i*7%360, 1+i%2*0.5)
  end
  g.setColor(0.2,0.8,1,0.6)
  g.line(0,304,640,304)
  for _,r in ipairs(rocks) do
    if r.hp > 1 then g.setColor(1,0.49,0.27) else g.setColor(0.52,0.64,1) end
    g.circle("fill",r.x,r.y,14,8)
    g.setColor(0.08,0.13,0.3)
    g.printf(tostring(r.hp),r.x-14,r.y-10,28,"center")
  end
  g.setColor(1,0.9,0.35)
  for _,b in ipairs(shots) do g.circle("fill",b.x,b.y,3) end
  g.setColor(0.38,1,0.89)
  g.polygon("fill", ship,309, ship-17,335, ship,329, ship+17,335)
  g.print("점수 "..score.."   운석 "..#rocks.."   탄환 "..#shots.."   지원 "..wave.."/3", 12,4)
  g.printf("← → 이동   ·   Space 발사   ·   화면을 눌러 이동과 발사",0,338,640,"center")
  if state ~= "play" then
    g.setColor(0.06,0.14,0.27,0.98)
    g.rectangle("fill",96,142,448,92,14)
    g.setColor(1,1,1)
    local text = {title="푸른 궤도 수비대", win="궤도 방어 성공!", lose="수비선 돌파!"}
    g.printf(text[state] or state,0,154,640,"center")
    g.printf("운석이 선에 닿기 전에 모두 없애세요.   Space 또는 클릭",0,193,640,"center")
  end
end
