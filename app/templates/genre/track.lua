-- 트랙 중심선을 따라 잰 거리와 실제 지도 좌표를 서로 변환합니다.
local track={half=64}

local function length(dx,dy)
  return math.sqrt(dx*dx+dy*dy)
end

local function cut(p,q,r)
  local dx,dy=q[1]-p[1],q[2]-p[2]
  local t=math.min(0.47,r/length(dx,dy))
  return p[1]+dx*t,p[2]+dy*t
end

function track.build(layout,corner)
  local route={length=0,path={},segments={},name=layout.name,laps=layout.laps}
  local vx,vy=0,0
  local function line(x,y)
    local dx,dy=x-vx,y-vy
    local size=length(dx,dy)
    if size<0.001 then return end
    local path=route.path
    path[#path+1],path[#path+2]=vx,vy
    local segments=route.segments
    segments[#segments+1]={x=vx,y=vy,dx=dx/size,dy=dy/size,size=size,start=route.length}
    route.length=route.length+size
    vx,vy=x,y
  end
  -- 첫 점은 출발선 중앙입니다. 각 꼭짓점의 진입점과 탈출점 사이만 둥글게 깎아요.
  for i=2,#layout do
    local p=layout[i]
    local radius=p[3] or 165
    local ax,ay=cut(p,layout[i-1],radius)
    local cx,cy=cut(p,layout[i%#layout+1],radius)
    line(ax,ay)
    for j=1,12 do
      local t=j/12
      line(corner(ax,p[1],cx,t),corner(ay,p[2],cy,t))
    end
  end
  line(0,0)
  local path=route.path
  path[#path+1],path[#path+2]=0,0
  return route
end

-- 한 바퀴를 넘어가도 같은 선상의 위치와 단위 방향 벡터를 돌려줍니다.
function track.at(route,distance)
  local d=distance%route.length
  local segments=route.segments
  local lo,hi=1,#segments
  while lo<hi do
    local mid=math.ceil((lo+hi)/2)
    if segments[mid].start<=d then lo=mid else hi=mid-1 end
  end
  local e=segments[lo]
  return e.x+(d-e.start)*e.dx,e.y+(d-e.start)*e.dy,e.dx,e.dy
end

-- 가장 가까운 선분에 수직으로 투영합니다. 출발선을 거꾸로 넘으면 거리가 감소해요.
function track.project(route,x,y,previous)
  local best,along,px,py=math.huge
  for _,e in ipairs(route.segments) do
    local t=math.max(0,math.min(e.size,(x-e.x)*e.dx+(y-e.y)*e.dy))
    local cx,cy=e.x+t*e.dx,e.y+t*e.dy
    local squared=(cx-x)^2+(cy-y)^2
    if squared<best then
      best,along,px,py=squared,e.start+t,cx,cy
    end
  end
  local delta=(along-previous+route.length/2)%route.length-route.length/2
  return previous+delta,math.sqrt(best),px,py
end

local g=love.graphics
local function stroke(path,width,r,green,b)
  g.setLineWidth(width)
  g.setColor(r,green,b)
  g.line(path)
end

-- 도로와 미니맵에 같은 경로를 사용합니다. 장식은 코스 진입 시 한 번만 계산해요.
local function decorate(route)
  local minX,minY,maxX,maxY=0,0,0,0
  for _,e in ipairs(route.segments) do
    minX,minY=math.min(minX,e.x),math.min(minY,e.y)
    maxX,maxY=math.max(maxX,e.x),math.max(maxY,e.y)
  end
  route.scale=math.min(106/(maxX-minX),68/(maxY-minY))
  route.cx,route.cy=(minX+maxX)/2,(minY+maxY)/2
  route.marks={}
  local count=math.ceil(route.length/24)
  for i=0,count-1 do
    local x,y,dx,dy=track.at(route,i*route.length/count)
    route.marks[#route.marks+1]={x=x,y=y,dx=dx,dy=dy,angle=math.atan2(dy,dx)}
  end
end

local function palm(x,y)
  g.setColor(0.08,0.26,0.24)
  g.ellipse("fill",x+4,y+6,14,11)
  for j=1,6 do
    local a=j*math.pi/3+x
    g.setColor(0.12,0.47+0.04*(j%3),0.33)
    g.ellipse("fill",x+math.cos(a)*8,y+math.sin(a)*8,6,6)
  end
  g.setColor(0.5,0.76,0.36)
  g.circle("fill",x-2,y-3,5)
end

local function grid()
  for row=0,1 do
    for col=0,15 do
      local c=(row+col)%2==0 and 0.97 or 0.08
      g.setColor(c,c,c)
      g.rectangle("fill",-64+col*8,row*8-8,8,8)
    end
  end
  g.setLineWidth(2)
  for i=0,5 do
    local x,y=i%2==0 and -40 or 12,32+i*25
    g.setColor(0.79,0.84,0.87)
    g.line(x,y+11,x,y,x+28,y,x+28,y+11)
  end
  -- 메인 직선 옆 피트 건물
  g.setColor(0.1,0.2,0.26)
  g.rectangle("fill",92,-107,53,232)
  for j=0,5 do
    local y=j*38-104
    g.setColor(0.78,0.84,0.85)
    g.rectangle("fill",95,y,43,34)
    g.setColor(j%2==0 and 0.96 or 0.22,0.42,0.35)
    g.rectangle("fill",95,y,9,34)
    g.setColor(0.21,0.34,0.42)
    g.rectangle("fill",113,y+5,16,24)
  end
end

function track.draw(s,ui,carX,carY)
  local route=s.route
  if not route.marks then decorate(route) end
  local zoom=0.62
  g.push("all")
  g.setColor(0.06,0.34,0.43)
  g.rectangle("fill",12,48,616,262)
  g.translate(carX,carY)
  g.scale(zoom)
  g.translate(-s.x,-s.y)
  g.setLineStyle("rough")
  g.setLineWidth(2)
  g.setColor(0.16,0.52,0.56)
  for j=math.floor(s.y/42)-5,math.floor(s.y/42)+5 do
    for i=math.floor(s.x/78)-7,math.floor(s.x/78)+7 do
      local x,y=i*78+(j*31)%70,j*42+(i*17)%32
      g.line(x,y,x+11,y-2,x+23,y)
    end
  end
  local path=route.path
  stroke(path,366,0.17,0.62,0.63)
  stroke(path,332,0.86,0.81,0.58)
  stroke(path,296,0.22,0.49,0.35)
  stroke(path,186,0.33,0.58,0.36)
  stroke(path,154,0.14,0.20,0.23)
  stroke(path,146,0.95,0.94,0.85)
  for i,m in ipairs(route.marks) do
    if math.abs(m.x-s.x)<664 and math.abs(m.y-s.y)<380 then
      if i%4==0 and (math.abs(m.x)>90 or math.abs(m.y)>150) then
        local side=i%8==0 and 118 or -115
        palm(m.x-side*m.dy,m.y+side*m.dx)
      end
      if i%2==0 then
        g.push()
        g.translate(m.x,m.y)
        g.rotate(m.angle)
        g.setColor(0.94,0.29,0.25)
        g.rectangle("fill",-12,-73,24,146)
        g.pop()
      end
    end
  end
  stroke(path,130,0.18,0.22,0.29)
  stroke(path,119,0.84,0.89,0.85)
  stroke(path,114,0.22,0.27,0.33)
  stroke(path,68,0.21,0.25,0.31)
  g.setLineWidth(4)
  for i,m in ipairs(route.marks) do
    if i%5==3 and math.abs(m.x-s.x)<540 and math.abs(m.y-s.y)<255 then
      g.push()
      g.translate(m.x,m.y)
      g.rotate(m.angle)
      g.setColor(0.59,0.82,0.81,0.68)
      g.line(-6,-10,4,0,-6,10)
      g.pop()
    end
  end
  grid()
  for i=1,3 do
    local x,y,dx,dy=track.at(route,route.length*i/4)
    g.push()
    g.translate(x,y)
    g.rotate(math.atan2(dy,dx))
    if i==s.next then g.setColor(1,0.76,0.28)
    elseif i<s.next then g.setColor(0.31,0.86,0.64)
    else g.setColor(0.55,0.64,0.69) end
    g.rectangle("fill",-3,-track.half,6,track.half*2)
    g.pop()
    for _,side in ipairs({-1,1}) do ui.prop(x-dy*side*73,y+dx*side*73,35) end
  end
  g.pop()
end

function track.map(s,ui)
  local r=s.route
  ui.box(485,55,135,105,0.05,0.11,0.18)
  g.push("all")
  g.translate(552,98)
  g.scale(r.scale)
  g.translate(-r.cx,-r.cy)
  stroke(r.path,4/r.scale,0.54,0.72,0.76)
  for i=1,4 do
    local x,y=track.at(r,r.length*i/4)
    if i==s.next then g.setColor(1,0.73,0.18)
    elseif i<s.next then g.setColor(0.25,0.94,0.63)
    else g.setColor(0.96,0.98,1) end
    g.circle("fill",x,y,(i==s.next and 4 or 2.5)/r.scale)
  end
  g.translate(s.x,s.y)
  g.rotate(s.angle)
  g.scale(1/r.scale)
  g.setColor(0.02,0.09,0.16)
  g.circle("fill",0,0,6)
  g.setColor(0.32,1,0.94)
  g.polygon("fill",0,-7,5,5,0,3,-5,5)
  g.pop()
  ui.text(s.next==4 and "결승선" or "게이트 "..s.next.." / 3",485,135,135,"center")
end

return track
