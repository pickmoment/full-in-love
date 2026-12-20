local trail = require("game.trail")
local g = love.graphics
local scenery = {}
local pines, cliff, ledge, star, glow, gate, flag, cabin
local tiles = {}

function scenery.load()
  pines = g.newImage("assets/pines.png")
  cliff = g.newImage("assets/cliff.png")
  ledge = g.newImage("assets/ledge.png")
  star = g.newImage("assets/star.png")
  glow = g.newImage("assets/glow.png")
  gate = g.newImage("assets/gate.png")
  flag = g.newImage("assets/flag.png")
  cabin = g.newImage("assets/cabin.png")
  -- 웹에서도 작은 그림을 가장자리 늘어짐 없이 반복합니다.
  for i, b in ipairs(trail.platforms) do
    local tile = b[4] and ledge or cliff
    local w, h = tile:getDimensions()
    tiles[i] = {}
    for dx = 0, b[3]-1, w*2 do
      local part = g.newQuad(0, 0, math.min(w, (b[3]-dx)/2), h, w, h)
      table.insert(tiles[i], {quad = part, x = b[1]+dx})
    end
  end
end

function scenery.sky(sky, camera, time)
  g.setColor(1,1,1)
  g.draw(sky,0,0,0,2,2)
  -- 멀리 있는 나무는 땅보다 천천히 움직입니다.
  local width = pines:getWidth()*2
  local offset = math.floor(camera*0.38) % width
  for x = -offset, 640, width do g.draw(pines,x,0,0,2,2) end
  for i = 1, 26 do
    local x = (i*103 - camera*0.62 + math.sin(time+i)*6) % 640
    local y = 90 + (i*59)%158 + math.sin(time*1.4+i)*7
    g.setColor(1,0.91,0.55,0.5+0.4*math.sin(i+time*2))
    g.rectangle("fill",math.floor(x),math.floor(y),2,2)
  end
end

function scenery.star(x,y,scale)
  g.setColor(1,1,1)
  g.draw(star,x,y,0,scale,scale,8,8)
end

function scenery.world(camera, time, checkpoint)
  g.setColor(1,1,1)
  for i, b in ipairs(trail.platforms) do
    if b[1]+b[3] >= camera and b[1] <= camera+640 then
      for _, part in ipairs(tiles[i]) do
        g.draw(b[4] and ledge or cliff,part.quad,part.x,b[2]-16,0,2,2)
      end
    end
  end
  g.draw(gate,trail.gate-52,114,0,2,2)
  g.draw(cabin,trail.goal-80,70,0,2,2)
  for i, f in ipairs(trail.flags) do
    if i > checkpoint then g.setColor(0.67,0.62,0.82) end
    g.draw(flag,f.x-10,f.y-76,0,2,2)
    g.setColor(1,1,1)
    if i <= checkpoint then g.draw(glow,f.x-36,f.y-106,0,2,2) end
  end
  for _, item in ipairs(trail.stars) do
    if not item.collected and item.x >= camera-36 and item.x <= camera+676 then
      local y = item.y + math.floor(math.sin(3*time+item.x)*3)
      g.draw(glow,item.x-36,y-36,0,2,2)
      scenery.star(item.x,y,2)
    end
  end
end

return scenery
