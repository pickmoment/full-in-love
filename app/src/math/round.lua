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
