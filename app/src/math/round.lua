-- The host supplies grade, round and three numeric missions.
local g = love.graphics
local a,b,t,travel,won,checked
local ink,blue,mint,gold,pink = {.94,.95,1},{.47,.72,1},{.41,.93,.75},{1,.79,.4},{1,.54,.7}
local function report()
  local status = won and 'won' or checked and 'miss' or 'edit'
  print('MATH:'..round..':'..a..':'..b..':'..status)
end
local function begin()
  a,b = 0,0
  travel,won,checked = nil,false,false
  report()
end
function love.load()
  t = 0
  g.setFont(g.newFont(19))
  begin()
end
local valid
function love.keypressed(key)
  if travel then return end
  if won then
    if key=='n' and round<3 then round=round+1; begin() end
    return
  end
  if key=='space' or key=='return' then travel=0; return end
  if key=='left' then a=math.max(minA,a-1)
  elseif key=='right' then a=math.min(maxA,a+1)
  elseif key=='down' then b=math.max(minB,b-1)
  elseif key=='up' then b=math.min(maxB,b+1)
  elseif key=='r' then begin(); return
  else return end
  checked=false
  report()
end
function love.update(dt)
  t=t+dt
  if travel then
    travel=travel+dt*1.15
    if travel>=1 then
      travel=nil
      checked=true
      won=valid()
      report()
    end
  end
end
local function color(c) g.setColor(c[1],c[2],c[3]) end
local function box(x,y,w,h,c)
  color(c)
  g.rectangle('fill',x,y,w,h,4,4)
end
local function bead(x,y,r,c)
  color(c)
  g.circle('fill',x,y,r)
end

-- Use one scale for both axes. The game area leaves room for the HUD and labels.
local function graphGrid(center,low,high)
  local unit=240/(high-low)
  local function X(x) return 320+(x-center)*unit end
  local function Y(y) return 302-(y-low)*unit end
  local left,right=math.ceil(center-252/unit),math.floor(center+252/unit)
  local step=math.ceil(30/unit)
  local function gridColor(i)
    color(i==0 and {.52,.57,.74} or {.19,.22,.34})
  end
  g.setLineWidth(1)
  for i=left,right do
    gridColor(i)
    g.line(X(i),Y(low),X(i),Y(high))
    if i%step==0 then
      color(ink)
      g.printf(i,X(i)-22,324,44,'center')
    end
  end
  for j=low,high do
    gridColor(j)
    g.line(X(left),Y(j),X(right),Y(j))
    if j%step==0 then
      color(ink)
      g.printf(j,X(left)-58,Y(j)-12,36,'right')
    end
  end
  g.setScissor(X(left)-18,Y(high)-19,X(right)-X(left)+36,277)
  local function path(f,c)
    color(c)
    g.setLineWidth(3)
    local x=left
    for i=1,250 do
      local u=left+(right-left)*i/250
      g.line(X(x),Y(f(x)),X(u),Y(f(u)))
      x=u
    end
  end
  return X,Y,path
end
