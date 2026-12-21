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
local function height(x)
  if grade==2 then return a*x+b end
  return b-(x-a)^2
end
local function valid()
  local m=missions[round]
  if grade==1 then return a+b==m[1] and 2*a+5*b==m[2] end
  return height(m[1])==m[2] and height(m[3])==m[4]
end
function love.keypressed(key)
  if travel then return end
  if won then
    if key=='n' and round<3 then round=round+1; begin() end
    return
  end
  if key=='space' or key=='return' then travel=0; return end
  local low = grade==2 and -3 or 0
  local high = grade==1 and 9 or grade==2 and 3 or 8
  if key=='left' then a=math.max(low,a-1)
  elseif key=='right' then a=math.min(high,a+1)
  elseif key=='down' then b=math.max(0,b-1)
  elseif key=='up' then b=math.min(9,b+1)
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
local function island()
  local m=missions[round]
  for i=0,7 do
    g.setColor(.09,.23+i*.011,.37+i*.022)
    g.rectangle('fill',0,223+i*18,640,20)
    for j=0,6 do
      g.setColor(.18,.44,.59)
      local x=(j*115+28*i+24*t)%720-60
      g.line(x,231+i*18,x+32,231+i*18)
    end
  end
  bead(534,88,34,gold)
  color({.15,.42,.39})
  g.polygon('fill',456,229,537,141,570,185,599,160,660,229)
  box(539,164,8,57,ink)
  color(pink)
  g.polygon('fill',547,164,588,175,547,186)
  local x=42+(won and 212 or travel and travel*(valid() and 212 or 74) or 0)
  local y=228+3*math.sin(2*t)
  color(blue)
  g.polygon('fill',x,y,x+307,y,x+271,y+39,x+28,y+39)
  box(x-3,y-5,313,10,ink)
  for i=1,a+b do
    local u=x+8+32*((i-1)%9)
    local v=y-34-32*math.floor((i-1)/9)
    box(u,v,28,28,i<=a and blue or gold)
    color({.08,.12,.19})
    g.print(i<=a and '2' or '5',u+8,v+2)
  end
  color(ink)
  g.print((a+b)..' / '..m[1]..'      '..(2*a+5*b)..' / '..m[2]..' kg',34,74)
end
local function course()
  local m=missions[round]
  local function X(x) return 72+60*x end
  local function Y(y) return 307-25*y end
  g.setLineWidth(1)
  for i=0,9 do
    color({.21,.24,.35})
    g.line(X(i),Y(10),X(i),Y(0))
    g.line(X(0),Y(i),X(9),Y(i))
    color(ink)
    g.print(i,X(i)-6,315)
    g.print(i,41,Y(i)-12)
  end
  g.setScissor(64,49,560,266)
  if round==1 or checked or travel then
    color(won and mint or blue)
    g.setLineWidth(4)
    for i=1,180 do
      local x=i/20
      g.line(X(x-.05),Y(height(x-.05)),X(x),Y(height(x)))
    end
  end
  for i=1,3,2 do
    local x,y=X(m[i]),Y(m[i+1])
    if grade==2 then
      box(x-15,y-15,30,30,gold)
      box(x-9,y-9,18,18,{.19,.16,.3})
    else
      for j=1,6 do bead(x+11*math.sin(j*math.pi/3),y+11*math.cos(j*math.pi/3),6,pink) end
    end
    bead(x,y,6,checked and height(m[i])==m[i+1] and mint or gold)
  end
  local start=grade==3 and math.max(0,a-math.sqrt(b)) or 0
  local x=start+(travel or (won and 1 or 0))*(m[3]-start)
  local u,v=X(x),Y(height(x))
  if grade==2 then
    box(u-17,v-18,34,19,mint)
    box(u+3,v-14,10,8,{.09,.14,.24})
    for i=-1,1,2 do bead(u+10*i,v,5,ink) end
  else
    for j=0,7 do
      local p=x-j*.06
      bead(X(p),Y(height(p)),9-j,blue)
    end
    bead(X(a),Y(b),6,mint)
  end
  g.setScissor()
end
function love.draw()
  g.clear(.068,.086,.16)
  for i=1,48 do bead((i*97)%640,(i*i*37)%290,1+.6*math.sin(t+i),{.25,.32,.48}) end
  if grade==1 then island() else course() end
  color(ink)
  g.print('0'..round..' / 03',25,14)
  g.printf(grade==1 and 'A = '..a..'      B = '..b or grade==2 and 'y = '..a..'x + '..b or 'y = '..b..' - (x - '..a..')^2',0,14,640,'center')
  color(won and mint or checked and pink or gold)
  g.printf(won and 'CLEAR' or travel and '...' or checked and 'RETRY' or 'READY',0,14,615,'right')
end
