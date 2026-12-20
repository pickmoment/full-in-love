import { luaValue } from './kit-utils.ts'
import { mapIssues, validateSideMap, type SideMap } from './side-map.ts'

// Keep the 120 Hz simulation in sync with side-map.ts, including the order of contact checks.
// The generated module is self-contained, so it also runs in projects without a sprite library.
export function sideLua(data: SideMap): string {
  validateSideMap(data)
  return `-- 횡스크롤 월드맵 · 좌표는 월드 픽셀, 캐릭터 위치는 발 중앙입니다.
local map = ${luaValue(data)}
local problem = ${luaValue(mapIssues(data)[0]?.message ?? null)}
local abs, min, max, floor, sin = math.abs, math.min, math.max, math.floor, math.sin
local function clamp(v, lo, hi) return max(lo, min(hi, v)) end
local function sign(v) return v < 0 and -1 or v > 0 and 1 or 0 end
local h = 1 / 120

function map:cameraX(x)
  return floor(clamp(x - 240, 0, self.width - 640) + 0.5)
end

local function over(x, p)
  return x >= p.x - 5 and x <= p.x + p.w + 5
end

local function respawn(m, r)
  r.x, r.y, r.vy, r.facing = r.spawn.x, r.spawn.y, 0, 1
  r.grounded, r.support, r.grace, r.buffer, r.remaining = false, nil, 0, 0, 0
  for _, p in ipairs(m.platforms) do
    if over(r.x, p) and r.y == p.y then
      r.grounded, r.support, r.grace = true, p.id, 0.1
      break
    end
  end
  m.target, m.jumpQueued, m.walking = nil, false, false
end

function map:load()
  if problem then error("횡스크롤 월드맵 · " .. problem, 0) end
  local start
  self.total, self.time, self.taken, self.flash = 0, 0, {}, nil
  for _, item in ipairs(self.markers) do
    if item.type == "start" then start = item
    elseif item.type == "gem" then self.total = self.total + 1 end
  end
  self.runner = {
    spawn = {x = start.x, y = start.y}, checkpoint = start.id,
    collected = {}, won = false, falls = 0,
  }
  respawn(self, self.runner)
end

-- 양쪽 가장자리의 여유와 착지 직전의 점프 입력을 각각 0.1초 유지합니다.
local function advance(m, r, direction)
  if r.buffer > 0 and r.grace > 0 then
    r.vy, r.grace, r.buffer = -m.jump, 0, 0
  end
  r.buffer, r.grace = max(0, r.buffer - h), max(0, r.grace - h)
  m.walking = direction ~= 0
  if m.walking then r.facing = direction end
  r.x = clamp(r.x + direction * m.speed * h, 0, m.width)
  local old = r.y
  r.vy = r.vy + m.gravity * h
  r.y = old + r.vy * h
  r.grounded, r.support = false, nil
  if r.vy >= 0 then
    for _, p in ipairs(m.platforms) do
      if over(r.x, p) and old <= p.y and r.y >= p.y then
        r.y, r.vy, r.grounded, r.grace, r.support = p.y, 0, true, 0.1, p.id
      end
    end
  end
  if r.y > m.fallY then
    r.falls = r.falls + 1
    respawn(m, r)
    return
  end
  for _, item in ipairs(m.markers) do
    local dx, dy = r.x - item.x, r.y - 14 - item.y
    if item.type == "gem" then
      if not m.taken[item.id] and dx*dx + dy*dy <= 256 then
        m.taken[item.id] = true
        r.collected[#r.collected + 1] = item.id
        m.flash = {x = item.x, y = item.y, at = m.time}
      end
    elseif r.grounded and r.y == item.y and abs(dx) <= 12 then
      if item.type == "flag" and r.checkpoint ~= item.id then
        r.checkpoint, r.spawn = item.id, {x = item.x, y = item.y}
      elseif item.type == "goal" then
        r.won, r.remaining = true, 0
      end
    end
  end
end

-- 방향은 왼쪽 -1, 정지 0, 오른쪽 1입니다. nil이면 클릭한 목표 지점으로 이동합니다.
function map:step(direction, jump, dt)
  local r = self.runner
  if r.won then return end
  if jump then r.buffer = 0.1 end
  r.remaining = r.remaining + clamp(dt, 0, 0.25)
  while r.remaining + 1e-10 >= h do
    r.remaining = r.remaining - h
    local dir = direction or 0
    if not direction and self.target then
      local dx = self.target - r.x
      if abs(dx) <= self.speed * h * 0.5 then self.target = nil else dir = dx end
    end
    advance(self, r, sign(dir))
  end
end

function map:update(dt)
  self.time = self.time + dt
  local down = love.keyboard.isDown
  local dir = ((down("right") or down("d")) and 1 or 0) - ((down("left") or down("a")) and 1 or 0)
  if dir ~= 0 then self.target = nil end
  self:step(dir ~= 0 and dir or nil, self.jumpQueued, dt)
  self.jumpQueued = false
end

function map:keypressed(key)
  if key == "r" or (self.runner.won and key == "return") then self:load()
  elseif key == "space" or key == "up" or key == "w" then self.jumpQueued = true end
end

local function viewport()
  local w, h = love.graphics.getDimensions()
  local s = min(w / 640, h / 360)
  return (w - 640*s) / 2, (h - 360*s) / 2, s
end

function map:mousepressed(x, y, button)
  if button ~= 1 then return end
  local left, top, scale = viewport()
  if scale <= 0 then return end
  x, y = (x - left) / scale, (y - top) / scale
  if x < 0 or x >= 640 or y < 0 or y >= 360 then return end
  if self.runner.won then self:load() return end
  self.target = x + self:cameraX(self.runner.x)
  if y < 180 then self.jumpQueued = true end
end

-- 해안의 하늘과 바다. 화면과 함께 움직이는 지형보다 먼 섬을 느리게 움직입니다.
local function color(rgb, alpha)
  love.graphics.setColor(floor(rgb/65536)/255, floor(rgb/256)%256/255, rgb%256/255, alpha or 1)
end
local function box(rgb, x, y, w, h, alpha)
  color(rgb, alpha)
  love.graphics.rectangle("fill", floor(x), floor(y), w, h)
end
local function skyBand(y1, y2, a, b)
  for y = y1, y2-1, 3 do
    local v = (y-y1)/(y2-y1)
    love.graphics.setColor((a[1]+v*(b[1]-a[1]))/255, (a[2]+v*(b[2]-a[2]))/255, (a[3]+v*(b[3]-a[3]))/255)
    love.graphics.rectangle("fill", 0, y, 640, 3)
  end
end
local function scenery(camera, time)
  skyBand(0, 81, {34,34,72}, {118,104,157})
  skyBand(81, 150, {118,104,157}, {232,139,144})
  skyBand(150, 198, {232,139,144}, {255,210,150})
  for i = 1, 52 do
    local x, y = (i*173-camera*0.05)%640, (i*i*31)%116
    box(0xfff4ca, x, y, 2, 2, 0.58 + 0.34*sin(time*2+i))
    if i%9 == 0 then
      box(0xfff4ca, x-2, y, 6, 1)
      box(0xfff4ca, x, y-2, 1, 6)
    end
  end
  for i = 1, 3 do
    color(0xffe3ac, 0.09)
    love.graphics.circle("fill", 468, 81, 29+i*9)
  end
  for y = -28, 28, 2 do
    local radius = floor(math.sqrt(29*29-y*y))
    box(0xfff4ca, 468-radius, 81+y, radius*2, 2)
  end
  for i = 1, 12 do
    local x, y = ((i*293 - camera*0.12 - time*2)%790)-100, 72 + i*17%74
    box(0xffd7c4, x, y, 35+i%4*12, 2, 0.5)
    box(0xffd7c4, x+16, y-2, 24, 2, 0.4)
  end
  for layer = 1, 2 do
    local scroll = floor(camera*(layer==1 and 0.18 or 0.37))
    for x = -(scroll%8), 640, 8 do
      local n = (x + scroll)/8
      local height = floor((0.5+0.5*sin(n*0.24+layer*3)) * (36+17*sin(n*0.16)+6*sin(n*2.2)))
      if layer == 2 then height = floor(height*0.65) end
      box(layer==1 and 0x976583 or 0x45496e, x, 198-height, 8, height+1)
    end
  end
  skyBand(198, 360, {189,125,152}, {36,58,98})
  box(0xffdbaf, 0, 198, 640, 2, 0.75)
  for i = 1, 65 do
    local y = 200 + (i*37)%152
    box(0xffc1ad, (i*91-camera*0.48+sin(time*2+i)*8)%660-16, y, 6+i%7*3, 2, 0.27)
  end
  for i = 0, 26 do
    local w = 5 + ((i*31)%56)
    box(0xffe5b4, 468-w/2+sin(i*5+time*2)*(8+i), 201+i*5, w, 2, 0.94-i*0.03)
  end
end

local function terrain(p, camera)
  local x, y, w = p.x-camera, p.y, p.w
  if x+w < 0 or x > 640 then return end
  if p.floating then
    box(0x4a354d, x, y, w, 10)
    box(0xb16c49, x, y+2, w, 5)
    box(0xffcd82, x, y, w, 2)
    for n = max(0, floor(-x/13)), min(floor((w-2)/13), floor((640-x)/13)) do
      box(0x734343, x+n*13, y+2, 2, 5)
    end
    return
  end
  box(0x393955, x, y, w, 360-y)
  for n = max(0, floor(-x/20)), min(floor((w-1)/20), floor((640-x)/20)) do
    local left, width = x+n*20, min(20, w-n*20)
    local bottom = min(360, y + 23 + (n*17)%35)
    box(0x505376, left, y, width, bottom-y)
    box(0x664e65, left, y+7, width, 7+n%4*3)
    box(0x303248, left, bottom, min(width, 5+n%4), 360-bottom)
    box(0x397265, left, y+4, width, 5+n%3*2)
    if width >= 13 then
      box(0x77728b, left+5, bottom-10, 8, 3)
      box(0x282940, left+9, bottom+17, 4, 15)
      if n%3 == 1 then
        box(0x577754, left+7, y-6, 2, 6)
        box(0xffbb72, left+5, y-8, 6, 4)
      end
    end
  end
  box(0xc2bd63, x, y+2, w, 4)
  box(0xffe096, x, y, w, 2)
end

local function jewel(x, y)
  for i = -7, 7 do
    local w = min(6, 8-abs(i))
    box(0x1e3f63, x-w-1, y+i, 2*w+2, 1)
    box(i<0 and 0xb6fff4 or 0x28c6cd, x-w, y+i, w, 1)
    box(i<0 and 0x50efe6 or 0x399dd5, x, y+i, w, 1)
  end
  box(0xfffde0, x-5, y-3, 7, 1)
  box(0xfffde0, x-2, y-6, 1, 7)
end

local ink = 0x28203d
local function harbor(x, y, t)
  box(0x4e354d, x-23, y-6, 46, 6)
  box(0xe4a45c, x-23, y-6, 46, 2)
  for dx = -18, 16, 34 do
    box(ink, x+dx-2, y-20, 6, 20)
    box(0xa76d4b, x+dx, y-19, 3, 19)
    box(0xfbd692, x+dx-3, y-18, 8, 3)
  end
  box(ink, x-2, y-50, 4, 46)
  box(0xca805c, x-1, y-46, 2, 40)
  box(ink, x-7, y-52, 14, 15)
  box(0xffb253, x-5, y-50, 10, 10)
  box(0xfff3b9, x-3, y-49, 6, 8)
  box(ink, x-9, y-54, 18, 3)
  box(0x974454, x-6, y-57, 12, 3)
  color(0xffcf65, 0.15)
  love.graphics.circle("fill", x, y-45, 20)
  x, y = x+47, floor(y-6+sin(t*2)*2+0.5)
  box(ink, x-2, y-47, 3, 41)
  box(0xfeca75, x-1, y-46, 1, 39)
  box(0xee676b, x+1, y-46, 13, 4)
  for i = 0,13 do
    box(0xffdfa0, x+2, y-39+i*2, 2+i, 2)
    box(0xd68366, x+2+i, y-39+i*2, 2, 2)
    box(0xfff1c6, x-4-i, y-37+i*2, 1+i, 2)
  end
  local hull = {0x67334e, 0xec9954, 0x984954, 0x984954, ink}
  for i = 0,4 do box(hull[i+1], x-24+i*3, y-8+i*2, 48-i*6, 2) end
end

local function marker(m, item, camera)
  local x,y = item.x-camera, item.y
  if x < -76 or x > 672 then return end
  if item.type == "gem" and not m.taken[item.id] then
    y = y + floor(sin(m.time*3 + item.x/35)*2 + 0.5)
    color(0x62ffef, 0.15)
    love.graphics.circle("fill", x, y, 13)
    jewel(x, y)
  elseif item.type == "flag" then
    local active = m.runner.checkpoint == item.id
    box(ink, x-2, y-39, 4, 39)
    box(0xffd592, x-1, y-38, 1, 37)
    box(ink, x-5, y-4, 10, 4)
    for i = 0,9 do
      local yf = y-37+floor(sin(i*0.56+m.time*4)*1.5+0.5)
      box(active and 0x197e82 or 0xa64067, x+i*2+2, yf, 2, 14-i)
      box(active and 0x6bfbd8 or 0xff7371, x+i*2+2, yf, 2, 11-i)
    end
    box(0xfff1ad, x-2, y-41, 4, 4)
  elseif item.type == "goal" then
    harbor(x,y,m.time)
  end
end

local hood = {
  "...#####....", "..#ppRRR#...", ".#pRRRRRR#..", ".#RRR#####..",
  "#rRR#sssss#.", "#rRR#ss#ss#.", "#rrR#ffsss#.", ".#rrr#####..",
  "..#TTTTTT#..", ".#brRttR#...", ".#bRRRrR#...", "..#rr#rr#...",
}
local palette = {["#"]=ink, r=0xb93351, R=0xef554d, p=0xff8b62,
  s=0xffdab0, f=0xd98e7e, t=0x298f94, T=0x64e2d5, b=0x684555}
local function traveler(m, camera)
  local r = m.runner
  local x, y = floor(r.x+0.5)-camera, floor(r.y+0.5)
  local step = m.walking and not r.won and sin(m.time*16) or 0
  local bob = r.grounded and abs(step)>0.6 and -1 or 0
  local g = love.graphics
  g.push()
  g.translate(x, y)
  g.scale(r.facing, 1)
  if r.grounded then box(0x231830, -11, -1, 22, 3, 0.4) end
  for i = 0,1 do
    local stride = r.grounded and floor(step*3+0.5) or 2
    local side = i==1 and 1 or -1
    local foot = side*(4+stride)-3
    local lift = r.grounded and (side*step>0.6 and 2 or 0) or i*3
    box(ink, foot, -7-lift, 6, 7)
    box(0x92524a, foot+2, -6-lift, 4, 4)
  end
  local wave = floor(sin(m.time*7)*2+0.5)
  box(0x23717b, -16, -12+wave, 12, 4)
  box(0x64e2d5, -14, -12+wave, 9, 2)
  box(0x37bbaa, -18, -10+wave, 5, 2)
  for row, line in ipairs(hood) do
    for col = 1, #line do
      local rgb = palette[line:sub(col,col)]
      if rgb then box(rgb, (col-1)*2-11, (row-15)*2+bob, 2, 2) end
    end
  end
  g.pop()
  local flash = m.flash
  if flash and m.time-flash.at < 0.38 then
    local t = (m.time-flash.at)/0.38
    for i = 1, 8 do
      local a = i*math.pi/4
      box(0xfaffc2, flash.x-camera+math.cos(a)*t*28, flash.y+sin(a)*t*28, 3, 3, 1-t)
    end
  end
end

function map:draw()
  local g = love.graphics
  local left, top, scale = viewport()
  if scale <= 0 then return end
  local camera = self:cameraX(self.runner.x)
  g.push("all")
  g.origin()
  color(0x151526)
  g.rectangle("fill", 0, 0, g.getDimensions())
  g.intersectScissor(left, top, 640*scale, 360*scale)
  g.translate(left, top)
  g.scale(scale, scale)
  scenery(camera, self.time)
  for _, p in ipairs(self.platforms) do if not p.floating then terrain(p, camera) end end
  for _, p in ipairs(self.platforms) do if p.floating then terrain(p, camera) end end
  for _, item in ipairs(self.markers) do marker(self, item, camera) end
  traveler(self, camera)

  if not self.font then
    local path = "assets/ko.ttf"
    self.ko = love.filesystem.getInfo(path) ~= nil
    self.font = self.ko and g.newFont(path, 14) or g.newFont(14)
  end
  g.setFont(self.font)
  local tally = #self.runner.collected .. " / " .. self.total
  box(0x161933, 12, 12, 104, 30, 0.9)
  jewel(29, 27)
  color(0xfff1cb)
  g.print(tally, 45, 17)
  if self.runner.won then
    box(0x141932, 153, 121, 334, 92, 0.94)
    box(0x62ffef, 153, 121, 334, 3)
    color(0xffe096)
    g.printf((self.ko and "도착!    보석  " or "Arrived!    Gems  ") .. tally, 153, 140, 334, "center")
    color(0xffffff)
    g.printf(self.ko and "Enter 또는 터치로 다시 시작" or "Enter or tap to restart", 153, 174, 334, "center")
  else
    box(0x161933, 256, 12, 372, 30, 0.78)
    color(0xfff1cb)
    g.printf(self.ko and "방향키 이동   Space 점프   화면 위쪽 터치로 점프   R 새 판" or
      "Arrows: move   Space / tap above: jump   R: restart", 258, 17, 368, "center")
  end
  g.pop()
end
return map
`
}
