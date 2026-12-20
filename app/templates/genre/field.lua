-- 각 길은 입구부터 온실 핵까지의 꼭짓점 목록입니다.
-- N 일반, R 돌진, S 방패, B 여왕. 두 길은 번갈아 사용합니다.
local field = {}
field.maps = {
  {name="새싹 정원", hue={0.08,0.24,0.21},
   paths={{{30,87},{180,87},{180,264},{332,264},{332,135},{440,135}}},
   slots={{66,135},{130,134},{230,218},{231,92},{281,130},{283,211},{382,213},{387,86}},
   waves={"NNNNRNRN","RRRNNRSNRR","SNNRRRSNNRS"}},
  {name="수련 연못", hue={0.06,0.21,0.28},
   paths={{{30,260},{92,260},{92,91},{356,91},{356,183},{191,183},{191,267},{440,267}}},
   slots={{49,139},{142,138},{143,227},{245,138},{298,223},{303,137},{383,223},{405,154}},
   waves={"RRNRRNRRNR","SNRRRNSNRRR","SSRRRNSRRRSN"}},
  {name="유리 회랑", hue={0.16,0.19,0.31},
   paths={{{30,132},{122,132},{122,267},{265,267},{265,83},{390,83},{390,258},{440,258}}},
   slots={{76,199},{169,215},{181,100},{216,150},{216,220},{315,135},{340,228},{437,130}},
   waves={"SNNRRNSNNR","RRRRSRRRRSRRR","NSRRRBNNRRS"}},
  {name="쌍둥이 뜰", hue={0.20,0.22,0.14},
   paths={{{30,83},{146,83},{146,178},{320,178},{320,86},{440,86}},
          {{30,270},{146,270},{146,178},{320,178},{320,86},{440,86}}},
   slots={{97,224},{98,130},{195,135},{201,225},{255,222},{275,130},{336,229},{374,134}},
   waves={"NRRNSRNNRRSN","RSSRRRNNSSRRRR","SSRRRSRRSSRRRSSS"}},
  {name="은빛 수로", hue={0.09,0.22,0.25},
   paths={{{30,84},{204,84},{204,175},{367,175},{367,268},{440,268}},
          {{30,267},{112,267},{112,175},{204,175},{367,175},{367,268},{440,268}}},
   slots={{63,214},{156,130},{167,227},{253,131},{253,219},{303,131},{317,224},{414,128}},
   waves={"NRRRNNRNRRRNS","SSRRRRSNSSRRRR","RSRRSRBSRRRSSRN"}},
  {name="여왕의 돔", hue={0.22,0.15,0.25},
   paths={{{30,86},{138,86},{138,175},{258,175},{258,85},{376,85},{376,266},{440,266}},
          {{30,266},{201,266},{201,175},{258,175},{258,85},{376,85},{376,266},{440,266}}},
   slots={{90,141},{146,221},{211,128},{257,225},{308,131},{324,190},{327,258},{427,134}},
   waves={"RRRNSNRRSRRRNS","SRRSSRRRSSSRRSSSR","SRSBBRRRSSRSRSRSSS"}},
}

for _,map in ipairs(field.maps) do
  for _,path in ipairs(map.paths) do
    path.length=0
    for i=2,#path do
      local a,b=path[i-1],path[i]
      b.span=math.sqrt((b[1]-a[1])^2+(b[2]-a[2])^2)
      path.length=path.length+b.span
    end
  end
end

function field.at(path,distance)
  for i=2,#path do
    local a,b=path[i-1],path[i]
    if distance<=b.span then
      local t=distance/b.span
      return a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t
    end
    distance=distance-b.span
  end
  return path[#path][1],path[#path][2]
end

local g=love.graphics
local function foliage(x,y,flower)
  g.setColor(0.02,0.10,0.11,0.4)
  g.ellipse("fill",x,y+3,10,5)
  g.setColor(0.21,0.57,0.39,0.68)
  g.polygon("fill",x,y+3,x-8,y+1,x-10,y-5,x-3,y-4)
  g.setColor(0.44,0.78,0.43,0.64)
  g.polygon("fill",x,y+3,x+3,y-6,x+9,y-9,x+8,y-1)
  if flower then
    g.setColor(0.99,0.73,0.40,0.88)
    g.rectangle("fill",x-2,y-5,4,4)
    g.setColor(1,0.94,0.64)
    g.rectangle("fill",x-1,y-4,2,2)
  end
end

local function garden(map,x,y,kit)
  g.setColor(map.hue)
  g.rectangle("fill",12,48,448,262)
  g.setColor(0.67,0.94,0.84,0.065)
  for x=12,460,32 do g.line(x,48,x,310) end
  for y=48,310,32 do g.line(12,y,460,y) end
  -- 길과 포탑이 잘 보이도록 식물은 온실 가장자리에 심어요.
  for x=26,450,26 do
    if x%5~=0 then foliage(x,60+x%3,x%3==0) end
    if x%4~=0 then foliage(x,301-x%5,x%3==1) end
  end
  for y=90,286,28 do
    foliage(21,y,y%3==0)
    foliage(453,y+6,y%4==2)
  end
  for i=1,27 do
    local x,y=38+(i*139)%408,70+(i*83)%222
    g.setColor(0.55,0.84,0.55,0.2)
    g.rectangle("fill",x,y,2,4)
    g.rectangle("fill",x+4,y+1,2,3)
  end
  -- 합류 지점이 이어지도록 모든 길의 테두리부터 그려요.
  for _,layer in ipairs({{34,0.055,0.10,0.15},{30,0.40,0.53,0.48},{26,0.22,0.32,0.33}}) do
    g.setLineWidth(layer[1])
    g.setColor(layer[2],layer[3],layer[4])
    for _,path in ipairs(map.paths) do
      for i,p in ipairs(path) do
        if i>1 then g.line(path[i-1][1],path[i-1][2],p[1],p[2]) end
        g.circle("fill",p[1],p[2],layer[1]/2)
      end
    end
  end
  g.setLineWidth(2)
  for _,path in ipairs(map.paths) do
    for i=2,#path do
      local a,b=path[i-1],path[i]
      local dx,dy=(b[1]-a[1])/b.span,(b[2]-a[2])/b.span
      g.setColor(0.07,0.16,0.17,0.27)
      for d=14,b.span-10,16 do
        local x,y=a[1]+dx*d,a[2]+dy*d
        g.line(x-11*dy,y+11*dx,x+11*dy,y-11*dx)
      end
      for k=1,math.floor(b.span/46) do
        local d=b.span*k/(math.floor(b.span/46)+1)
        local px,py=a[1]+dx*d,a[2]+dy*d
        if (px-x)^2+(py-y)^2<=kit.range^2 then g.setColor(kit.color)
        else g.setColor(0.67,0.76,0.72) end
        g.line(px-4*dx+5*dy,py-4*dy-5*dx,px+2*dx,py+2*dy,px-4*dx-5*dy,py-4*dy+5*dx)
      end
    end
    local y=path[1][2]
    g.setColor(0.21,0.11,0.16)
    g.rectangle("fill",12,y-13,29,26,3)
    g.setColor(1,0.52,0.39)
    for x=18,27,9 do
      g.polygon("fill",x,y-8,x+5,y-8,x+11,y,x+5,y+8,x,y+8,x+6,y)
    end
  end
  local path=map.paths[1]
  local x,y=field.at(path,path.length)
  g.setColor(0.02,0.17,0.21)
  g.circle("fill",x,y,18)
  g.setColor(0.24,0.83,0.64)
  g.circle("line",x,y,16)
  g.setColor(0.61,1,0.78)
  g.polygon("fill",x,y-13,x+10,y-2,x,y+13,x-10,y-2)
  g.setColor(0.12,0.76,0.50)
  g.polygon("fill",x-10,y-2,x,y+13,x,y)
  g.setColor(0.29,0.95,0.68)
  g.polygon("fill",x,y-13,x+10,y-2,x,y)
  g.setColor(0.94,1,0.87)
  g.polygon("fill",x-10,y-2,x,y-13,x-3,y-2)
  g.setLineWidth(1)
end

-- 선택한 포탑이 맞힐 수 있는 구간은 길 위의 화살표와 양옆의 점으로 표시해요.
local function coverage(map,x,y,kit)
  local c,r=kit.color,kit.range
  g.setColor(c[1],c[2],c[3],0.09)
  g.circle("fill",x,y,r)
  g.setColor(c[1],c[2],c[3],0.8)
  g.circle("line",x,y,r)
  for _,path in ipairs(map.paths) do
    for i=2,#path do
      local a,b=path[i-1],path[i]
      local dx,dy=(b[1]-a[1])/b.span,(b[2]-a[2])/b.span
      for d=13,b.span-12,9 do
        local px,py=a[1]+dx*d,a[2]+dy*d
        if (px-x)^2+(py-y)^2<=r*r then
          for side=-10,10,20 do
            g.rectangle("fill",px+dy*side-1,py-dx*side-1,3,3)
          end
        end
      end
    end
  end
end

local function crawler(e,ui)
  local x,y=e.x,e.y
  local size=({N=27,R=21,S=31,B=40})[e.kind]
  local r=size/2
  g.setColor(0.05,0.07,0.13,0.6)
  g.ellipse("fill",x,y+5,r,7)
  if e.kind=="R" then
    g.setColor(1,0.77,0.27)
    g.ellipse("fill",x,y,13,5)
  elseif e.kind=="B" then
    g.setColor(1,0.68,0.24)
    g.polygon("fill",x-12,y-6,x-15,y-17,x-6,y-13,x,y-20,x+6,y-13,x+15,y-17,x+12,y-6)
    g.circle("line",x,y,r)
  end
  ui.prop(x,y,size)
  if e.shield>0 then
    g.setColor(0.38,0.82,1,0.25)
    g.circle("fill",x,y,r)
    g.setColor(0.53,0.94,1)
    g.circle("line",x,y,r)
  end
  if e.slow>0 then
    g.setColor(0.42,0.92,1)
    g.ellipse("line",x,y+7,r,5)
  end
  g.setColor(0.08,0.10,0.14)
  g.rectangle("fill",x-r,y-r-6,size,5)
  g.setColor(1,0.40,0.41)
  g.rectangle("fill",x-r,y-r-5,size*e.hp/e.maxHp,3)
  if e.shield>0 then
    g.setColor(0.45,0.89,1)
    g.rectangle("fill",x-r,y-r-8,size*e.shield/e.maxShield,2)
  end
end

function field.draw(s,ui,preview)
  local map=s.map
  g.push("all")
  g.setScissor(12,48,448,262)
  local chosen=map.slots[s.selected]
  local x,y=chosen[1],chosen[2]
  garden(map,x,y,preview)
  coverage(map,x,y,preview)
  for i,p in ipairs(map.slots) do
    local tx,ty=p[1],p[2]
    local t=s.towers[i]
    local selected=i==s.selected
    local c=selected and preview.color or (t and t.color)
    g.setColor(0.03,0.08,0.12,0.8)
    g.rectangle("fill",tx-17,ty-14,34,34,8)
    if c then g.setColor(c) else g.setColor(0.37,0.55,0.56) end
    g.rectangle("fill",tx-16,ty-16,32,32,7)
    g.setColor(0.06,0.14,0.20)
    g.rectangle("fill",tx-14,ty-14,28,28,6)
    if selected then
      g.setColor(1,0.93,0.56)
      g.setLineWidth(3)
      for sx=-1,1,2 do for sy=-1,1,2 do
        g.line(tx+sx*12,ty+sy*20,tx+sx*20,ty+sy*20,tx+sx*20,ty+sy*12)
      end end
      g.setLineWidth(1)
    end
    if t then
      ui.sprite(tx,ty-2,34)
      g.setColor(t.color)
      if t.kind==1 then
        g.polygon("fill",tx+2,ty-15,tx-7,ty-4,tx,ty-4,tx-2,ty+3,tx+7,ty-8,tx,ty-8)
      elseif t.kind==2 then
        g.setLineWidth(2)
        for k=0,2 do
          local dx,dy=8*math.cos(k*math.pi/3),8*math.sin(k*math.pi/3)
          g.line(tx-dx,ty-6-dy,tx+dx,ty-6+dy)
        end
      else
        g.circle("fill",tx,ty-6,8)
        g.setColor(0.36,0.18,0.12)
        g.circle("fill",tx,ty-6,4)
      end
      g.setColor(0.04,0.08,0.12)
      g.rectangle("fill",tx-12,ty+7,24,7,2)
      g.setColor(t.color)
      for n=1,t.rank do g.rectangle("fill",tx-3+(n-(t.rank+1)/2)*7,ty+9,6,3) end
      if t.strong then
        g.setColor(1,0.77,0.29)
        g.polygon("fill",tx+7,ty-16,tx+12,ty-12,tx+17,ty-16,tx+16,ty-8,tx+8,ty-8)
      end
      if t.cool>0 then
        g.setColor(0.04,0.08,0.12)
        g.rectangle("fill",tx-11,ty+16,22,3)
        g.setColor(t.color)
        g.rectangle("fill",tx-11,ty+16,22*(1-t.cool/t.interval),2)
      end
      if t.flash>0 then
        g.setLineWidth(t.kind==3 and 4 or 2)
        g.line(tx,ty-5,t.ax,t.ay)
        if t.kind==3 then
          g.setLineWidth(2)
          g.circle("line",t.ax,t.ay,t.radius*(1-t.flash/0.15))
        end
        ui.motion(tx,ty-5,24)
      end
    else ui.text(i,tx-15,ty-11,30,"center") end
  end
  g.setLineWidth(1)
  for _,e in ipairs(s.enemies) do crawler(e,ui) end
  g.pop()
end

return field
