-- 해류를 건너는 정원 · 100칸짜리 작은 화판에 배와 생물을 그립니다.
-- 장식은 시간에 따라 움직이고 게임의 난수나 저장 상태를 건드리지 않습니다.
local art = {}
local g
local sin, cos, pi = math.sin, math.cos, math.pi
local ink, cream, gold = 0x10233e, 0xfff3cc, 0xffbf52
local mint, jade, leaf = 0x9dffd0, 0x27c9a3, 0x117a76
local rose, peach, wine = 0xed476c, 0xffb294, 0x842755
local sky, blue, navy = 0x81e9ff, 0x328cc8, 0x24467b
local colors = {}
local function rgb(c)
  local v=colors[c]
  if not v then
    v={math.floor(c/65536)/255,math.floor(c/256)%256/255,c%256/255}
    colors[c]=v
  end
  return v
end
local function tint(c,a)
  local v=rgb(c)
  g.setColor(v[1],v[2],v[3],a or 1)
end
local function oval(c,x,y,w,h,a)
  tint(c,a)
  g.ellipse("fill",x,y,w,h or w,18)
end
local function poly(c,...)
  tint(c)
  g.polygon("fill",...)
end
local function stroke(c,w,...)
  tint(c)
  g.setLineWidth(w)
  g.line(...)
end
local function start(x,y,size)
  g=love.graphics
  g.push("all")
  g.setLineJoin("bevel")
  g.translate(x,y)
  g.scale(size/100,size/100)
end
local function star(c,x,y,r)
  poly(c,x-r,y,x,y-r*.24,x+r,y,x,y+r*.24)
  poly(c,x,y-r,x+r*.22,y,x,y+r,x-r*.22,y)
end
local function gem(c,x,y,w,h)
  poly(c,x-w,y,x,y-h,x+w,y,x,y+h)
  poly(cream,x-w*.66,y,x,y-h*.69,x,y+h*.27)
end
-- 물방울 모양 꽃잎. 각도 0이면 위로 뻗습니다.
local function blade(c,light,x,y,len,w,a)
  g.push()
  g.translate(x,y)
  g.rotate(a)
  poly(c,0,0,-w,-len*.41,-w*.76,-len*.69,0,-len,w*.84,-len*.61,w,-len*.4)
  poly(light,0,-len*.05,-w*.85,-len*.43,-w*.67,-len*.68,0,-len)
  g.pop()
end
local function lotus(x,y,r,c,light)
  for i=-2,2 do blade(c,light,x,y,r*(1-math.abs(i)*.10),r*.28,i*.57) end
  oval(c,x,y-1,r*.48,r*.21)
  oval(gold,x,y-2,r*.28,r*.14)
  oval(cream,x-1,y-3,r*.14,r*.07)
end
local function eye(x,y,r)
  oval(ink,x,y,r+1.5,r+1.5)
  oval(gold,x-.4,y-.3,r,r)
  oval(ink,x-r*.24,y,r*.45,r*.75)
  oval(cream,x-r*.3,y-r*.36,r*.26,r*.26)
end
local function ripple(x,y,t)
  oval(0x041934,x,y,41,5,.49)
  for i=0,3 do
    local u=x-53+26*i+sin(t*2+i)*3
    oval(mint,u+12,y+2*sin(i*3+t),6+i*1.5,.7,.7)
  end
end

-- 해역마다 얕은 물빛, 깊은 물빛, 바닥, 바위, 빛나는 산호 색이 다릅니다.
local palettes={
  {0x0b3149,0x258b92,0x09283e,0x145569,0x082a42,0x62ffe1,0xd3ffd8},
  {0x401e52,0xb35a70,0x281b40,0x663255,0x302345,0xff956f,0xffdf93},
  {0x090f37,0x444191,0x0c1236,0x29285d,0x121837,0x9e81ff,0x81e7ff},
}
local function blend(a,b,p)
  local v,w=rgb(a),rgb(b)
  g.setColor(v[1]+(w[1]-v[1])*p,v[2]+(w[2]-v[2])*p,v[3]+(w[3]-v[3])*p)
end
local function coral(x,y,scale,c,tip)
  g.push()
  g.translate(x,y)
  g.scale(scale,scale)
  stroke(c,5,0,0,-4,-17,2,-28,0,-42)
  stroke(c,4,-3,-15,-16,-20,-18,-33)
  stroke(c,3,-16,-22,-25,-27,-24,-34)
  stroke(c,4,1,-24,12,-30,12,-44)
  stroke(c,3,12,-35,21,-39,23,-49)
  stroke(c,3,-3,-34,-10,-39,-10,-47)
  oval(tip,-18,-33,2) oval(tip,0,-42,2.3) oval(tip,23,-49,2)
  oval(tip,12,-44,2) oval(tip,-10,-47,2) oval(tip,-24,-34,1.8)
  g.pop()
end
function art.background(sea,t)
  g=love.graphics
  g.push("all")
  local p=palettes[sea] or palettes[1]
  t=t or 0
  for i=0,59 do
    if i<22 then blend(p[1],p[2],i/22) else blend(p[2],p[3],math.min(1,(i-22)/23)) end
    g.rectangle("fill",0,i*6,640,6)
  end
  -- 수면에서 사선으로 내려오는 빛과 은은하게 흐르는 물비늘
  for i=1,8 do
    local x=(i-1)*112-14+sin(t*.4+i)*5
    local w=8+(i*17)%49
    tint(p[7],i%2==0 and .048 or .085)
    g.polygon("fill",x,0,x+w,0,x+w-102,235,x-155,235)
  end
  for i=1,13 do
    local x=(i*133+t*9)%755-70
    oval(p[7],x,56+i%6*8+sin(t+i)*2,8+(i*21)%51,1.1,.19)
  end
  if sea==3 then
    for i=0,5 do
      local x=28+i*121
      local y=86+math.sin(i*2)*26
      poly(p[4],x-11,201,x-8,y,x,y-15,x+7,y,x+12,201)
      poly(0x5d549c,x-8,y,x,y-15,x,170)
      gem(sky,x,y+8,2,5)
    end
  end
  for i=0,11 do
    local x=i*59
    local y=166+cos(i*2.7+sea)*18
    poly(p[4],x-39,224,x-29,y+24,x-12,y+3,x+12,y,x+32,y+27,x+39,224)
    poly(p[3],x+12,y,x+32,y+27,x+39,224,x+20,216)
  end
  for i=0,7 do
    local x=i*87+19
    local y=187+sin(i*4)*12
    coral(x,y+16,.48+(i%4)*.18,p[4],p[6])
    oval(p[5],x,y+29,68,33)
  end
  tint(p[5]) g.rectangle("fill",0,222,640,138)
  for side=0,1 do
    g.push()
    if side==1 then g.translate(640,0) g.scale(-1,1) end
    for i=0,4 do
      local x=7+i*10
      blade(p[5],p[4],x,214,110-12*i,11,.14*sin(t+i)+.15*i)
    end
    coral(17,207,.97+side*.33,p[6],p[7])
    g.pop()
  end
  for i=1,47 do
    local x=(i*173+5*sin(t*.6+i))%640
    local y=234-(i*89+t*(4+i%5))%242
    local k=1+.65*sin(i+t*2)
    if i%9==0 then star(p[7],x,y,2+k)
    elseif i%5==0 then
      oval(p[7],x,y,3.2,3.2,.24)
      oval(cream,x-1,y-1,1,1,.7)
    else oval(p[7],x,y,k,k,.67) end
  end
  g.pop()
end

function art.ship(x,y,size,t)
  start(x,y,size)
  t=t or 0
  ripple(0,32,t)
  g.translate(0,sin(t*2)*1.4)
  -- 유리 온실과 황동 골조
  oval(ink,0,-2,26,28)
  oval(leaf,0,-2,24,26)
  oval(0x40d2c3,0,-5,22,21)
  oval(mint,-5,-12,16,12,.45)
  stroke(gold,2,-24,1,-22,-13,-14,-23,0,-29,14,-23,22,-13,24,1)
  stroke(cream,1.4,-12,2,-11,-13,-7,-23,0,-28,7,-23,11,-13,12,2)
  stroke(cream,1.5,-22,-13,-11,-11,0,-10,11,-11,22,-13)
  stroke(ink,2.6,0,-26,0,-38)
  poly(rose,1,-38,16,-36,11,-33,1,-32)
  oval(gold,0,-38,2)
  for i=-3,3 do
    blade(leaf,mint,i*8,8,25-math.abs(i)*1.5,7,i*.44+.045*sin(t*2+i))
  end
  lotus(-20,4,17,rose,peach)
  lotus(21,5,15,0xe67036,gold)
  lotus(1,6,25,0xc93065,0xff8eab)
  oval(ink,1,10,43,6)
  poly(ink,-47,5,-16,10,27,9,49,1,39,23,21,32,-25,32,-39,23)
  poly(0x934043,-43,8,0,13,45,5,35,23,18,29,-23,29,-36,20)
  poly(0xd4713c,-42,9,-1,13,44,6,37,16,-2,21,-37,16)
  stroke(gold,3,-46,6,-20,10,9,11,33,8,47,3)
  stroke(peach,1.6,-33,21,-18,24,16,24,34,19)
  for i=-1,1 do
    oval(ink,18*i,18,5.5)
    oval(gold,18*i,18,4.3)
    oval(sky,18*i,18,2.8)
    oval(cream,18*i-1,17,1)
  end
  gem(gold,42,7,6,9)
  star(cream,12,-15,4)
  g.pop()
end

-- 바늘치, 가오리, 상어의 꼬리와 지느러미
local function tail(x,y,c,light,t)
  g.push()
  g.translate(x,y)
  g.rotate(.14*sin(t*3))
  poly(ink,-8,0,17,-19,15,0,18,16)
  poly(c,-4,0,14,-15,12,0,15,12)
  poly(light,-4,0,14,-15,11,-7)
  g.pop()
end
local function tentacle(c,light,x,y,dx,dy,t)
  local a,b=x+.25*dx+sin(t)*4,y+.49*dy
  local h,k=x+dx,y+dy+cos(t)*3
  stroke(ink,7,x,y,a,b,h,k)
  stroke(c,5,x,y,a,b,h,k)
  oval(c,h,k,2.5)
  oval(light,a,b,1.5)
  oval(light,h,k,1.7)
end
local creatures={}
-- 안개 만
creatures[1]=function(t)
  tail(28,0,blue,sky,t)
  blade(navy,blue,3,-8,20,8,.7)
  blade(navy,blue,4,8,15,7,2.2)
  oval(ink,-1,0,34,16)
  oval(blue,-1,0,32,14)
  oval(sky,-5,-3,27,8)
  oval(cream,-6,7,24,4)
  poly(ink,-24,-5,-50,2,-24,6)
  poly(gold,-25,-2,-48,2,-25,3)
  for i=1,4 do
    poly(navy,2+i*5,-10,6+i*5,-8,1+i*5,2)
  end
  blade(blue,sky,-6,2,21,6,2.08)
  eye(-20,-3,5)
end
creatures[2]=function(t)
  stroke(peach,1.8,-24,-10,-34,-22,-48,-23)
  stroke(peach,1.5,-22,-13,-23,-27,-38,-32)
  for i=1,4 do
    local x=-23+i*8
    stroke(rose,3,x,0,x-3,12,x-11,16+2*sin(t*3+i))
  end
  for i=5,0,-1 do
    local x,y=-8+8*i,-11+.85*i*i
    oval(wine,x,y,13-i,14-i)
    oval(0xff7569,x,y,11-i,12-i)
    oval(cream,x-2,y-5,6-i*.65,2.5)
  end
  blade(rose,peach,32,14,18,6,1.7)
  blade(rose,peach,32,14,19,6,2.75)
  oval(ink,-19,-7,19,17)
  oval(rose,-19,-7,17,15)
  oval(peach,-17,-12,13,8)
  poly(rose,-31,-10,-47,-4,-29,0)
  eye(-27,-9,6)
  oval(wine,-34,12,13,8)
  oval(rose,-34,12,11,6)
  poly(peach,-46,8,-34,12,-46,14)
end
creatures[3]=function(t)
  stroke(ink,4,8,2,31,7,47,-4+sin(t*3)*6)
  stroke(sky,1.5,8,2,31,7,47,-4+sin(t*3)*6)
  for i=-1,1,2 do
    local y=(33+sin(t*3)*4)*i
    poly(ink,-36,0,-17,y*.69,20,y,10,y*.43,27,0)
    poly(navy,-33,0,-15,y*.63,17,y*.92,10,y*.41,25,0)
    poly(blue,-33,0,-15,y*.63,17,y*.92,-7,y*.48)
    for j=0,2 do oval(sky,-11+j*8,(12+j*3)*i,1.8) end
  end
  oval(ink,-13,1,25,12)
  oval(navy,-13,-2,21,8)
  gem(sky,-5,-3,6,7)
  eye(-27,1,5)
end
creatures[4]=function(t)
  for i=-1,1,2 do
    for j=0,2 do
      local x=(19+j*6)*i
      stroke(wine,5,x,6-j*4,x+i*9,16-j*4,x+11*i,28-j*4+sin(t*4+j)*3)
    end
    local y=-12+sin(t*3+i)*3
    stroke(ink,8,19*i,2,34*i,y)
    oval(ink,33*i,y,14,14)
    oval(rose,33*i,y,12,12)
    oval(peach,33*i,y-5,9,5)
    poly(ink,33*i,y,39*i,y-15,45*i,y-7)
  end
  oval(ink,0,1,30,21)
  oval(0xdd473e,0,1,28,19)
  oval(peach,0,9,19,7)
  for i=-1,1 do
    blade(0xf5893e,gold,i*12,-11,24-5*math.abs(i),5,i*.32)
  end
  eye(-13,-3,5) eye(10,-3,5)
  poly(cream,-6,7,-1,7,-3,12)
  poly(cream,1,7,6,7,3,12)
end
creatures[5]=function(t)
  tail(30,-10,navy,sky,t)
  blade(navy,blue,5,-10,22,9,.52)
  oval(ink,-8,0,40,27)
  oval(navy,-8,0,38,25)
  oval(blue,-13,-6,32,17)
  oval(0xa4e3dc,-14,10,30,12)
  for i=-3,2 do stroke(leaf,1,-13+i*6,9,-11+i*6,16) end
  blade(navy,blue,6,4,25,8,2.3+.12*sin(t*3))
  for i=0,4 do oval(sky,-17+i*8,-17+i*.85,2) end
  eye(-28,-4,6)
  stroke(ink,2,-45,4,-34,7,-17,5)
  -- 고래의 입에 매달린 낡은 닻
  stroke(gold,2.5,-36,6,-32,15,-32,28)
  oval(gold,-32,15,4) oval(ink,-32,15,2)
  stroke(gold,3,-43,21,-40,26,-32,30,-24,26,-21,21)
  poly(gold,-45,20,-38,21,-43,26)
  poly(gold,-26,21,-19,19,-21,26)
end
-- 산호 절벽
creatures[6]=function(t)
  local open=sin(t*2)*.1
  oval(ink,0,2,40,19)
  oval(wine,0,2,36,15)
  oval(rose,-8,3,18,11)
  eye(-12,2,8)
  for i=-1,1,2 do
    g.push()
    g.translate(29,0)
    g.rotate(-i*(.18+open))
    g.scale(1,i)
    for j=0,6 do
      local x=-65+j*10
      poly(cream,x,3,x+5,-6,x+10,3)
    end
    oval(ink,-29,10,43,12)
    oval(0x8e659e,-29,9,41,11)
    oval(0xe5a5cb,-29,12,36,7)
    for j=-3,3 do
      stroke(cream,2,-29+j*10,6,-29+j*8,16)
    end
    g.pop()
  end
end
local function jelly(x,y,k,t)
  g.push()
  g.translate(x,y)
  g.scale(k,k)
  for i=-2,2 do
    local dx=sin(t*3+i)*6
    stroke(0xec85c6,3,i*6,0,i*7+dx,10,i*7-dx,20+cos(i+t)*2)
    oval(cream,i*7-dx,20+cos(i+t)*2,1.7)
  end
  oval(wine,0,-7,23,16)
  oval(0xeb7fbd,0,-8,21,14)
  oval(0xffbdd4,-3,-12,16,8)
  for i=-2,2 do oval(0xb1438c,i*8,0,5,4) end
  eye(-8,-6,4) eye(5,-6,4)
  star(cream,2,-16,4)
  g.pop()
end
creatures[7]=function(t)
  jelly(29,-13,.77,t+1) jelly(-32,10,.65,t+2) jelly(-1,1,1.24,t)
end
creatures[8]=function(t)
  for i=12,0,-1 do
    local x=-29+i*6
    local y=sin(i*.5+t*2)*12
    local r=13-i*.8
    oval(navy,x,y,r+1.5)
    oval(0x81b0d8,x,y,r)
    oval(0xc8f5f5,x-1,y-2,r*.72,r*.5)
    if i%2==1 then oval(gold,x,y+r*.72,1.6) end
  end
  local y=sin(t*2)*12
  blade(blue,sky,-23,y-6,20,7,.7)
  oval(ink,-30,y,18,14)
  oval(0xb1dde5,-30,y,16,12)
  eye(-35,y-3,5)
  stroke(navy,2,-45,y+4,-30,y+5)
  poly(cream,-43,y+5,-39,y+5,-41,y+10)
end
creatures[9]=function(t)
  for side=-1,1,2 do
    g.push()
    g.scale(side,1)
    for i=0,3 do
      local x,y=9+i*11,30-i*i*3
      local curl=sin(t*3+i)*3
      local elbow=x-7+curl
      stroke(ink,11,i*6,2,elbow,y-4,x+3,y,x+5,y-6+curl)
      stroke(0xc33866,8,i*6,2,elbow,y-4,x+3,y,x+5,y-6+curl)
      oval(rose,x+5,y-6+curl,4)
      oval(peach,x+5,y-6+curl,1.7)
      oval(peach,x+1,y,1.4)
    end
    g.pop()
  end
  oval(ink,0,-7,28,25)
  oval(0xaf3054,0,-7,26,23)
  oval(rose,-3,-14,21,13)
  for i=-2,2 do oval(peach,i*7,-22+i*i,2) end
  for i=-1,1,2 do
    eye(12*i,-3,6)
    stroke(wine,4,4*i,-6,19*i,-12)
  end
  oval(wine,0,7,6,5)
  oval(ink,0,7,4,3)
end
creatures[10]=function(t)
  oval(ink,0,1,46,16)
  poly(ink,-44,4,44,4,24,24,0,36,-25,22)
  poly(0x6c4574,-41,4,39,4,21,22,0,33,-23,20)
  poly(0x432e55,-4,9,35,7,20,22,0,33)
  coral(-20,0,.69,rose,peach)
  coral(7,-3,.69,0xff954e,cream)
  coral(26,0,.58,rose,gold)
  oval(0x176766,0,0,43,8)
  oval(jade,0,-2,40,5)
  for i=-1,1,2 do
    eye(15*i,10,5)
    stroke(ink,3,7*i,7,24*i,4)
  end
  gem(gold,0,19,5,10)
end
-- 별의 해구
creatures[11]=function(t)
  for i=-2,2 do
    tentacle(0x8751a9,sky,-9,i*4,-32+math.abs(i)*5,9*i,t*2+i)
  end
  for i=-1,1,2 do
    poly(0xa253c1,7,0,8,25*i,43,4*i)
    poly(0xf19fc3,14,0,12,20*i,43,4*i)
  end
  poly(navy,-11,-14,10,-15,48,0,10,15,-11,14)
  poly(0x8a77cd,-11,-12,11,-13,46,0,10,9,-11,11)
  poly(0xc3afff,-11,-11,11,-12,45,0,0,-4)
  oval(navy,-11,0,15,16)
  oval(0x8a77cd,-12,-1,13,13)
  eye(-15,-2,7)
  for i=0,3 do oval(sky,9+6*i,0,2-i*.25) end
end
creatures[12]=function(t)
  for i=-1,1,2 do
    tentacle(navy,sky,-24,14,-16,10*i,t*2+i)
  end
  oval(ink,-2,13,39,13)
  oval(0x5d4885,-2,13,36,11)
  oval(ink,5,-4,30,28)
  oval(0x8062b1,5,-4,28,26)
  oval(0xab90d7,3,-6,25,22)
  local a,b=5,-4
  for i=1,22 do
    local x,y=5+i*1.15*cos(i*.5),-4+i*sin(i*.5)
    stroke(navy,3,a,b,x,y)
    a,b=x,y
  end
  for i=0,4 do
    oval(sky,8+20*cos(i*1.22),-4+19*sin(i*1.22),1.8)
  end
  oval(navy,-27,8,14,12)
  eye(-30,6,6)
end
creatures[13]=function(t)
  tail(29,0,navy,0x789acf,t)
  blade(ink,0x5272a1,-1,-6,30,13,.38)
  oval(ink,-4,2,42,20)
  oval(0x5272a1,-4,1,40,18)
  poly(0x92badb,-44,0,-22,-14,8,-14,27,-5,-12,2)
  oval(0xc3e1de,-13,10,28,9)
  poly(ink,-44,4,-18,6,-32,14)
  for i=0,3 do
    local x=-43+i*5
    poly(cream,x,4+i*.4,x+5,5+i*.4,x+3,9+i*.4)
  end
  blade(navy,0x6c95c3,0,6,26,10,2.15)
  for i=0,2 do stroke(navy,2,-7+i*4,-3,-9+i*4,5) end
  eye(-27,-4,5)
  stroke(ink,3,-35,-12,-21,-7)
end
creatures[14]=function(t)
  for i=-1,1,2 do
    blade(wine,rose,i*17,7,25,10,pi-i*(.68+.14*sin(t*2)))
  end
  oval(ink,6,1,38,26)
  oval(0x783756,6,1,36,24)
  oval(0xfa633b,6,-3,34,19)
  for i=-1,1 do
    local x=6+i*20
    poly(0x402c50,x-11,-6,x,-19+6*math.abs(i),x+10,-6,x+8,5,x-9,5)
    gem(gold,x,-5,3,5)
  end
  poly(0x462a4e,-8,-15,6,-35,17,-22,24,-11)
  poly(0xff6b35,-1,-25,6,-35,15,-25)
  stroke(gold,2,-23,9,28,9)
  oval(ink,-31,6,17,14)
  oval(0x9a4a63,-31,6,15,12)
  eye(-36,2,5)
  poly(gold,-46,7,-35,9,-46,12)
end
creatures[15]=function(t)
  oval(0x9a69ff,0,0,48,37,.23)
  for i=0,9 do
    local a=i*pi/5+t*.2
    local x,y=cos(a)*35,sin(a)*28
    stroke(0xb38df2,1.3,x,y,cos(a+pi/5)*35,sin(a+pi/5)*28)
    gem(i%2==0 and gold or 0x9671ec,x,y,3,5)
  end
  for i=-1,1,2 do
    tentacle(navy,sky,16*i,0,28*i,-19,t*2+i)
    tentacle(navy,sky,16*i,0,24*i,21,t*2+i+2)
  end
  for i=0,7 do
    blade(navy,0xb069ce,0,0,32+cos(t*3+i)*3,11,i*pi/4)
  end
  oval(ink,0,0,24,22)
  oval(0xe361b6,0,0,21,19)
  oval(0x49296e,0,0,18,17)
  oval(0xffb8c7,0,0,16,9+sin(t*2))
  eye(-2,0,10+sin(t*3))
  star(cream,-11,-8,5)
  star(cream,12,8,3)
end
function art.enemy(sea,index,x,y,size,t)
  start(x,y,size)
  t=t or 0
  ripple(0,32,t)
  g.translate(0,sin(t*2.4+.7)*1.6)
  local draw=creatures[(sea-1)*5+index] or creatures[1]
  draw(t)
  g.pop()
end

-- 카드별 식물 표본. 사용자가 이름을 바꾼 카드도 효과 태그로 그려집니다.
local seeds={}
seeds.thorn=function(name)
  if name=="염생 선인장" then
    stroke(leaf,15,-28,-11,-28,9,0,9,29,9,29,-17)
    stroke(jade,10,-28,-11,-28,9,0,9,29,9,29,-17)
    oval(leaf,0,4,17,38) oval(jade,-3,2,12,35)
    stroke(mint,3,-6,-25,-6,31)
    for j=-2,2 do gem(cream,5,j*12,2,4) end
    lotus(0,-25,20,rose,peach)
  else
    for i=-2,2 do
      blade(i%2==0 and rose or leaf,i%2==0 and peach or jade,0,33,76-12*math.abs(i),10,.39*i)
    end
    gem(gold,0,13,9,19)
  end
end
seeds.shell=function(name)
  oval(leaf,0,8,45,29)
  oval(jade,0,3,45,28)
  oval(mint,-2,2,40,24)
  oval(0x47bf72,0,4,35,21)
  for i=0,6 do
    stroke(mint,2,0,3,33*cos(i*.9),3+19*sin(i*.9))
  end
  poly(leaf,0,3,31,28,46,16)
  if name=="왕수련" then lotus(0,0,40,rose,peach)
  else oval(cream,-16,-6,7,5) oval(sky,-16,-5,5,3) end
end
seeds.bud=function(name)
  stroke(jade,6,1,40,1,0)
  blade(leaf,mint,0,21,45,13,-1.13)
  blade(jade,mint,0,13,42,14,.93)
  if name=="움트는 봄" then lotus(0,-6,39,0xf48036,gold)
  else blade(jade,mint,0,1,41,13,-.25) end
end
seeds.sap=function()
  for i=-2,2 do
    blade(leaf,mint,0,31,76-math.abs(i)*13,10,i*.47)
  end
  gem(rose,-3,12,13,22) oval(peach,-3,21,11,9)
  oval(cream,-7,17,4,5)
end
seeds.wave=function(name)
  for i=-1,1,2 do
    local x=i*21
    stroke(jade,5,0,39,x,-3+i*10)
    blade(leaf,mint,0,34,37,11,i*1.25)
    local y=-8+i*9
    local c=name=="두송이 꽃" and gold or rose
    for j=1,6 do blade(c,name=="두송이 꽃" and cream or peach,x,y,25,10,j*pi/3) end
    oval(wine,x,y,11) oval(gold,x,y,7)
  end
end
seeds.venom=function(name)
  if name=="포자 주머니" then
    blade(leaf,jade,0,-9,37,11,-.67)
    blade(leaf,mint,0,-9,34,11,.76)
    for i=0,5 do
      local x,y=22*cos(i*pi/3),10+19*sin(i*pi/3)
      oval(0xaa61c6,x,y,14)
      oval(0xffc3f2,x-4,y-3,5)
    end
    gem(gold,0,8,9,15)
  else
    oval(0xc89bdc,0,11,17,29)
    oval(cream,-4,16,10,20)
    oval(wine,0,-7,39,21)
    oval(0x9a4bc0,0,-14,37,23)
    oval(0xd68adf,-6,-21,25,14)
    oval(cream,-19,-22,6) oval(cream,7,-11,7) oval(cream,18,-23,4)
    oval(mint,-35,16,5) oval(mint,28,30,5)
  end
end
seeds.root=function(name)
  if name=="가시 채찍" then
    stroke(rose,10,-24,41,18,19,24,-19,-10,-33,-35,-21)
    for j=-1,1 do poly(peach,21,j*14-5,39,j*14-11,21,j*14+6) end
    blade(wine,rose,-10,-33,32,9,-1.96)
  else
    stroke(gold,7,0,-18,0,33)
    stroke(gold,7,-33,7,-24,24,0,34,24,24,33,7)
    oval(gold,0,-25,15) oval(ink,0,-25,8)
    stroke(jade,5,-26,39,10,12,-10,-4,24,-20)
    blade(leaf,mint,12,10,27,9,1.27)
    blade(leaf,mint,-12,-4,31,9,-1.06)
  end
end
seeds.fan=function()
  stroke(mint,5,-22,41,23,-35)
  for j=-2,2 do
    blade(leaf,jade,j*7,4-j*12,30,8,-.36)
    blade(jade,mint,j*7,4-j*12,29,8,1.52)
  end
end
seeds.rain=function()
  for i=-1,1 do
    local x=18*i
    stroke(i==0 and mint or jade,8,x-7,36,x+3,-32)
    for j=-1,1 do stroke(leaf,3,x-6-j*3,j*20,x+5-j*3,j*20) end
  end
  blade(leaf,mint,5,-4,40,8,1.1)
  blade(leaf,mint,-6,16,39,8,-1.05)
  gem(sky,-33,-23,5,13) gem(sky,31,14,5,13)
end
seeds.reef=function()
  coral(2,34,1.52,rose,peach)
  for i=-2,2 do blade(0xf0a367,cream,0,38,32,9,i*.61) end
  oval(gold,0,34,18,5)
end
seeds.bloom=function()
  oval(jade,0,25,44,11)
  lotus(0,23,64,0x9a4db9,0xff99d7)
  star(cream,0,1,14) star(gold,33,-27,9)
end
seeds.pearl=function()
  for i=-2,2 do blade(0xc275a8,peach,0,29,58,14,i*.5) end
  oval(0x946793,0,2,24)
  oval(sky,0,-1,21)
  oval(cream,-4,-5,16)
  oval(0xffffff,-10,-11,6)
  oval(0xff947e,0,25,38,9)
  star(cream,22,-20,12)
end
function art.plant(tag,x,y,size,t,name)
  start(x,y,size)
  local draw=seeds[tag] or seeds.thorn
  draw(name)
  g.pop()
end
return art
