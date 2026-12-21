local function height(x)
  if grade==1 then return x*x-a*x+b end
  return a*x-b
end
local function lights(i) return a+(i-1)*b end
local function total(n) return n*(a+lights(n))/2 end
valid = function()
  local m=missions[round]
  local x,y=m[1],m[2]
  if grade==1 then return height(x)==0 and height(y)==0 end
  if grade==2 then return lights(x)==y and total(x)==m[3] end
  return a==2*x and height(x)==x*x+y
end

local function star(x,y,c)
  for i=0,3 do
    local angle=i*math.pi/4
    local r=i%2==0 and 13 or 8
    local dx,dy=r*math.cos(angle),r*math.sin(angle)
    color(c)
    g.line(x-dx,y-dy,x+dx,y+dy)
  end
  bead(x,y,6,c)
  bead(x,y,3,ink)
end
local function orbit(m,show)
  local roots=grade==1
  local function X(x) return 78+x*(roots and 69 or 102) end
  local function Y(y) return (roots and 180 or 270)-y*(roots and 13 or 17) end
  local last=roots and 7 or 5
  local floor,ceiling=roots and -9 or -3,roots and 9 or 12
  g.setLineWidth(1)
  for i=0,last do
    color({.19,.22,.34})
    g.line(X(i),Y(floor),X(i),Y(ceiling))
    color(ink)
    g.print(i,X(i)-5,325)
  end
  for j=floor,ceiling do
    color(j==0 and {.52,.57,.74} or {.19,.22,.34})
    g.line(X(0),Y(j),X(last),Y(j))
    if j%3==0 then
      color(ink)
      g.printf(j,9,Y(j)-12,54,'right')
    end
  end
  g.setScissor(63,51,557,271)
  local function path(f,c)
    color(c)
    g.setLineWidth(3)
    for i=1,150 do
      local x,u=(i-1)*last/150,i*last/150
      g.line(X(x),Y(f(x)),X(u),Y(f(u)))
    end
  end
  if not roots then path(function(x) return x*x+m[2] end,blue) end
  if show then
    path(height,won and mint or pink)
    local endX=roots and m[2] or m[1]
    local x=endX*(travel or (checked and 1 or 0))
    for i=9,0,-1 do
      local p=x-i*.035
      bead(X(p),Y(height(p)),8-i*.7,i==0 and ink or mint)
    end
  end
  g.setLineWidth(3)
  star(X(m[1]),Y(roots and 0 or m[1]^2+m[2]),won and mint or gold)
  if roots then star(X(m[2]),Y(0),won and mint or gold) end
  g.setScissor()
end
local function stairs(m,show)
  local n=m[1]
  local w=530/n
  local scale=math.min(10,210/math.max(m[2],show and lights(n) or 0))
  for i=1,n do
    local x=55+(i-1)*w
    box(x,65,w-8,235,{.11,.14,.24})
    color(ink)
    g.printf(i,x,310,w-8,'center')
    if show then
      local count=lights(i)
      local active=not travel or travel*n>=i-1
      for j=1,count do
        local y=299-j*scale
        local c=active and (won and mint or gold) or {.25,.28,.4}
        box(x+5,y,w-18,scale-1,c)
        if active and j%2==1 then
          bead(x+w/2+math.sin(t*2+j*i)*w*.28,y+scale/2,2,ink)
        end
      end
      color(ink)
      g.printf(count,x,270-count*scale,w-8,'center')
    end
  end
  g.setLineWidth(2)
  color(pink)
  local goal=299-m[2]*scale
  g.line(55+(n-1)*w-8,goal,589,goal)
  g.print(m[2],593,goal-12)
end
function love.draw()
  g.clear(.063,.075,.15)
  for i=1,60 do bead((i*97)%640,(i*i*37)%360,1+.7*math.sin(t+i),{.31,.34,.53}) end
  local m=missions[round]
  local show=round==1 or travel or checked
  local caption
  if grade==2 then
    stairs(m,show)
    caption='a = '..a..'     d = '..b..'     S = '..(show and total(m[1]) or '?')..' / '..m[3]
  else
    orbit(m,show)
    caption=grade==1 and 'y = x^2 - '..a..'x + '..b or 'y = '..a..'x - '..b
  end
  color(ink)
  g.print('0'..round..' / 03',25,14)
  g.printf(caption,0,14,640,'center')
  color(won and mint or checked and pink or gold)
  g.printf(won and 'CLEAR' or travel and '...' or checked and 'RETRY' or 'READY',0,14,615,'right')
end
