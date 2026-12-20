-- 심해 우체국 · 원통과 무관한 장식 전용 시계로 잠수복과 해저 생물을 움직입니다.
-- 인물 하나의 화판은 중심에서 좌우 50, 상하 50입니다.
local art={}
local g
local sin,cos,pi=math.sin,math.cos,math.pi
local ink,plum,deep=0x10142f,0x4b2346,0x14294d
local white,lemon,gold,orange,copper=0xfffbea,0xffef90,0xffbb43,0xe47432,0x9a4331
local ice,mint,sea,blue,navy=0xd4fffa,0x4df6dc,0x13bcbf,0x3289dc,0x264689
local pink,red,ruby=0xff96a6,0xfa4656,0x9e2651
local lilac,violet,purple=0xdebeff,0x9362f6,0x543b9b
local rgb={}
local function channels(c)
  local v=rgb[c]
  if not v then
    v={math.floor(c/65536)/255,math.floor(c/256)%256/255,c%256/255}
    rgb[c]=v
  end
  return v
end
local function color(c,a)
  local v=channels(c)
  g.setColor(v[1],v[2],v[3],a or 1)
end
local function blend(a,b,f)
  local u,v=channels(a),channels(b)
  g.setColor(u[1]+(v[1]-u[1])*f,u[2]+(v[2]-u[2])*f,u[3]+(v[3]-u[3])*f)
end
local function poly(c,...)
  color(c)
  g.polygon("fill",...)
end
local function oval(c,x,y,w,h,a)
  color(c,a)
  g.ellipse("fill",x,y,w,h or w,24)
end
local function rect(c,x,y,w,h,a)
  color(c,a)
  g.rectangle("fill",x,y,w,h)
end
local function line(c,width,...)
  color(c)
  g.setLineWidth(width)
  g.line(...)
end
local function localFrame(x,y,s,r)
  g.push()
  g.translate(x,y)
  if r then g.rotate(r) end
  g.scale(s,s)
end
local function start(x,y,size)
  g=love.graphics
  g.push("all")
  g.setLineJoin("bevel")
  g.translate(x,y)
  g.scale(size/100,size/100)
end
local function glint(x,y,r,c)
  poly(c,x-r,y,x,y-r*.22,x+r,y,x,y+r*.22)
  poly(c,x,y-r,x+r*.2,y,x,y+r,x-r*.2,y)
end
local function jewel(x,y,w,h,c,light)
  poly(c,x-w,y,x,y-h,x+w,y,x,y+h)
  poly(light,x-w,y,x,y-h,x,y+h*.54)
end
local function bolt(x,y,r)
  oval(ink,x,y,r+1)
  oval(gold,x,y,r)
  oval(white,x-r*.27,y-r*.3,r*.39)
end
local function lens(x,y,r,c)
  oval(ink,x,y,r+2)
  oval(c,x,y,r)
  oval(ink,x-r*.24,y+r*.06,r*.4,r*.68)
  oval(white,x-r*.39,y-r*.36,r*.25)
end
local function letter(x,y,w,r)
  localFrame(x,y,w/24,r)
  rect(ink,-13,-9,26,18)
  rect(white,-12,-8,24,16)
  poly(0xefbd88,-12,8,0,-1,12,8)
  poly(white,-11,8,0,0,11,8)
  line(orange,1.6,-12,-7,0,2,12,-7)
  oval(ruby,0,2,3.4)
  oval(red,0,1.4,2.6)
  oval(white,-.5,.4,.8)
  g.pop()
end
local function bubble(x,y,r,c)
  oval(c,x,y,r,r,.23)
  oval(ice,x-r*.32,y-r*.31,r*.32,r*.24,.82)
end

-- 세 해역의 수면, 수중 빛, 해저, 먼 건물, 가까운 절벽, 등불, 물비늘
local zones={
  {0x071d3f,0x116782,0x071429,0x104360,0x0b2843,0xffc75e,0x52ffda},
  {0x150f35,0x45477f,0x0e102b,0x322c5c,0x1d1b40,0xffb074,0x86cfff},
  {0x0f1030,0x662953,0x160e28,0x3c2049,0x27132e,0xff7741,0xfb98be}
}
local function tower(x,y,w,z)
  rect(z[4],x-w,y,w*2,360-y)
  poly(z[4],x-w-4,y+2,x-w,y-10,x+w,y-10,x+w+4,y+2)
  rect(z[4],x-2,y-28,4,21)
  oval(z[6],x,y-28,2,2,.46)
  for i=0,3 do
    oval(z[5],x,y+10+i*20,5)
    oval(z[7],x,y+10+i*20,3,3,.39)
  end
end
local function coral(x,y,s,z,t)
  localFrame(x,y,s,.045*sin(t+x))
  line(z[4],7,0,0,-6,-25,3,-39,4,-62)
  line(z[4],5,-4,-20,-23,-31,-26,-51)
  line(z[4],4,-19,-29,-15,-42)
  line(z[4],5,2,-38,19,-44,22,-61)
  line(z[4],4,20,-49,33,-53,34,-68)
  for i,p in ipairs({{-26,-51},{-15,-42},{4,-62},{22,-61},{34,-68}}) do
    oval(z[7],p[1],p[2],3.5,4,.5+.22*sin(t+i))
  end
  g.pop()
end
local function lantern(x,y,z,t)
  localFrame(x,y,1,.07*sin(t))
  rect(ink,-1,-111,2,100)
  oval(z[6],0,0,25,25,.06)
  oval(z[6],0,0,15,15,.14)
  poly(z[5],-9,-5,0,-14,9,-5,6,9,-6,9)
  poly(z[6],-5,-5,5,-5,4,6,-4,6)
  rect(white,-3,-4,2,8,.6)
  g.pop()
end
function art.background(floor,time)
  local t=time or 0
  local zone=math.min(3,math.max(1,math.ceil((floor or 1)/3)))
  local z=zones[zone]
  start(0,0,100)
  for i=0,59 do
    if i<21 then blend(z[1],z[2],i/21) else blend(z[2],z[3],(i-21)/38) end
    g.rectangle("fill",0,i*6,640,6)
  end
  for i=0,8 do
    local x=44+i*92+8*sin(t*.31+i)
    local w=11+((i*19)%51)
    color(z[7],.035+(i%3)*.017)
    g.polygon("fill",x,0,x+w,0,x+w-71,242,x-153,242)
  end
  for i=1,14 do
    local x=(i*131+t*6)%718-39
    oval(z[7],x,40+i%5*9+sin(i+t),8+(i*19)%50,.8,.13)
  end
  if zone==1 then
    -- 선착장 아래의 우편 관로
    for i=0,7 do tower(i*99,147+(i*47)%83,14+i%3*5,z) end
    line(z[4],9,0,176,122,176,149,204,237,204,273,168,386,168,413,195,640,195)
  elseif zone==2 then
    -- 침몰한 선단의 부서진 돛대와 밧줄
    for i=0,3 do
      localFrame(i*191+38,213+(i%2)*25,.84+.16*(i%3),.21*(i%2*2-1))
      line(z[4],7,0,0,0,-128)
      line(z[4],4,-40,-96,50,-96)
      line(z[4],2,-83,0,0,-127,74,5)
      poly(z[4],-35,-91,41,-91,34,-50,-29,-64)
      poly(z[4],-90,-18,76,-13,43,26,-60,27)
      g.pop()
    end
  else
    -- 심해 열수구와 오르는 불씨
    for i=0,9 do
      local x=i*78-13
      local y=143+(i*57)%79
      poly(z[4],x-37,300,x-16,y,x+8,y-7,x+47,300)
      line(z[6],2,x-14,y,x-6,y+18,x-14,y+39,x-8,y+54)
      oval(z[6],x-4,y-2,11,2,.9)
      for j=1,4 do
        oval(z[6],x+sin(t+j)*7,y-(t*10+i*j*23)%66,1.5,1.5,.64)
      end
    end
  end
  for i=1,9 do
    local x=(t*(5+i%3)+i*81)%730-45
    local y=94+i%4*22+4*sin(i+t*.6)
    oval(z[4],x,y,6+i%4,3)
    poly(z[4],x-5,y,x-11,y-4,x-11,y+4)
  end
  for i=0,10 do
    local x=i*70-31
    local y=238+23*sin(i*3.6)
    poly(z[5],x-65,361,x-26,y+8,x+10,y-7,x+37,y+11,x+73,361)
    if i%2==1 then coral(x,y+26,.66+.12*(i%4),z,t) end
  end
  for side=0,1 do
    g.push()
    if side==1 then g.translate(640,0) g.scale(-1,1) end
    poly(z[5],0,10,16,23,23,93,34,145,47,246,0,295)
    line(z[5],5,0,54,39,55,88,45,133,21,155,-2)
    lantern(45,86,z,t+side)
    coral(18,233,1.13,z,t+side)
    g.pop()
  end
  for i=1,51 do
    local x=(i*131+5*sin(t*.55+i))%640
    local y=360-(i*37+t*(4+i%7))%361
    if i%7==0 then bubble(x,y,2+i%4,z[7])
    else oval(z[7],x,y,.65+i%3*.36,nil,.26+.17*sin(i+t)) end
  end
  g.pop()
end

-- 잠수복은 가방·우표·얼굴창을 공유하고 투구와 도구로 장비를 구분합니다.
local function face(x,y,w,h,c)
  oval(ink,x,y,w+2,h+2)
  oval(0x07375a,x,y,w,h)
  oval(0x146085,x-1,y-2,w-2,h-2)
  oval(deep,x+1,y+2,w-2,h-2)
  oval(c,x-w*.55,y-h*.55,w*.21,h*.13,.84)
  for _,i in ipairs({-1,1}) do
    oval(c,x+3+i*6,y+1,2.2,4.8)
    oval(white,x+3+i*6,y-.5,1.3,2.2)
  end
end
local function fin(x,y,c,accent,a)
  localFrame(x,y,1,a)
  poly(ink,-6,-6,6,-6,8,4,15,8,14,13,-8,11)
  poly(c,-4,-3,4,-3,6,5,12,9,-5,9)
  line(accent,2,-5,5,6,5)
  g.pop()
end
local function wing(x,y,c,lit)
  poly(ink,x,y,x-8,y-12,x-25,y-15,x-20,y-5,x-9,y+4)
  poly(c,x-2,y-1,x-9,y-10,x-22,y-13,x-17,y-6,x-8,y+2)
  poly(lit,x-5,y-4,x-10,y-10,x-22,y-13,x-15,y-8)
  poly(c,x-3,y,x-18,y-4,x-14,y+2,x-7,y+5)
end
local function bell(x,y,scale,t)
  localFrame(x,y,scale,.19*sin(t*3))
  oval(ink,0,-10,4,5)
  oval(gold,0,-10,2,3)
  oval(ink,0,9,4)
  oval(lemon,0,9,2.4)
  poly(ink,-12,8,-7,-3,-4,-7,4,-7,7,-3,12,8)
  poly(orange,-9,6,-5,-3,-2,-5,3,-5,6,-2,9,6)
  poly(gold,-9,6,-5,-3,-2,-5,3,-5,3,6)
  line(lemon,2,-4,1,-2,-3)
  line(gold,2,-11,7,11,7)
  g.pop()
end
function art.hero(kit,x,y,size,time)
  local t=time or 0
  start(x,y,size)
  g.translate(-2,1.2*sin(t*2))
  local armor=kit==2 and blue or kit==3 and violet or orange
  local lit=kit==2 and mint or kit==3 and lilac or gold
  local pale=kit==2 and ice or kit==3 and pink or lemon
  -- 우편 가방과 흔들리는 물갈퀴
  fin(-10,30,armor,lit,.22*sin(t*3)+.24)
  fin(10,30,armor,lit,-.19*sin(t*3)-.15)
  poly(ink,-36,-6,-18,-9,-11,20,-33,26)
  poly(copper,-33,-3,-20,-6,-15,18,-30,22)
  line(gold,3,-32,5,-22,3)
  if kit==3 then
    wing(-16,6,lilac,white)
    line(red,5,-7,3,-31,6,-42,14+3*sin(t*3))
    line(pink,2,-7,2,-31,5,-42,13+3*sin(t*3))
  end
  oval(ink,0,13,21,21)
  oval(armor,0,13,18,18)
  oval(lit,-3,10,14,14)
  line(ink,5,-15,26,16,26)
  line(gold,2,-14,25,15,25)
  oval(ink,-23,13,9,11)
  oval(armor,-23,13,6,8)
  oval(lit,-25,11,4,5)
  -- 투구
  if kit==1 then
    oval(ink,-2,-36,7,9)
    oval(gold,-2,-36,4.4,6)
    oval(ink,-2,-36,2.1,3.8)
    oval(ink,0,-10,30,28)
    oval(orange,0,-10,27,25)
    oval(gold,-3,-13,24,22)
    oval(lemon,-10,-24,11,6)
    for _,i in ipairs({-1,1}) do
      oval(ink,26*i,-8,7,11)
      oval(copper,26*i,-8,5,9)
      line(gold,3,26*i,-14,26*i,-4)
    end
    line(ink,7,-25,5,25,5)
    line(orange,4,-25,5,25,5)
    face(3,-10,20,14,mint)
    bolt(-12,-29,1.6) bolt(11,-29,1.6)
    glint(-20,-23,5,white)
  elseif kit==2 then
    for _,i in ipairs({-1,1}) do
      poly(ink,13*i,-21,36*i,-36,31*i,-12,21*i,-5)
      poly(sea,16*i,-20,33*i,-32,28*i,-13,19*i,-10)
      poly(ice,16*i,-20,33*i,-32,25*i,-19)
    end
    poly(ink,-29,-21,-17,-34,0,-40,21,-33,31,-14,27,4,0,16,-27,3)
    poly(blue,-26,-20,-16,-31,0,-36,19,-30,28,-13,24,2,0,13,-24,1)
    poly(sea,-26,-20,-16,-31,0,-36,0,9,-23,1)
    poly(ice,-26,-20,-16,-31,0,-36,0,-25)
    face(2,-9,20,12,lemon)
    poly(ink,-24,-19,0,-16,26,-21,21,-13,2,-10,-20,-13)
    poly(mint,-24,-21,0,-18,26,-23,21,-17,2,-14,-20,-17)
    jewel(1,-24,7,10,gold,lemon)
  else
    oval(ink,0,-10,26,25)
    oval(purple,0,-10,23,22)
    face(3,-9,18,14,pink)
    wing(-15,-16,lilac,white)
    poly(ink,-27,-16,-31,-32,-8,-42,16,-37,28,-25,26,-16)
    poly(violet,-24,-19,-27,-30,-8,-39,14,-34,25,-24,24,-20)
    poly(lilac,-25,-30,-8,-39,14,-34,-2,-30)
    poly(ink,-22,-21,19,-26,35,-20,32,-15,-16,-13)
    poly(purple,-21,-21,18,-24,32,-19,-15,-16)
    line(gold,2.5,-18,-21,19,-24)
    glint(6,-29,7,lemon)
  end
  letter(-1,16,18,-.12)
  oval(ink,21,14,9,9)
  oval(armor,21,14,6,6)
  if kit==1 then
    line(ink,5,21,17,35,4)
    line(copper,2.6,21,17,35,4)
    bell(36,8,1.12,t)
  elseif kit==2 then
    poly(ink,15,2,31,-5,48,3,45,21,31,35,17,23)
    poly(mint,18,4,31,-2,45,5,42,20,31,31,20,21)
    poly(navy,21,6,31,2,42,7,39,19,31,27,23,19)
    jewel(31,14,7,10,sea,ice)
  else
    oval(ink,31,9,15)
    oval(gold,31,9,12)
    oval(purple,31,9,10)
    jewel(31,9,4,9,red,lemon)
    glint(39,0,4,white)
  end
  g.pop()
end

local foes={}
-- 사라진 우편선은 금빛 봉인과 좌우 날개, 선실의 보름달로 식별합니다.
foes[9]=function(t)
  for i=1,4 do
    local p=(t*.55+i*.27)%1
    oval(violet,21+4*sin(p*6+i),-25-p*15,3+p*3,4+p*3,(1-p)*.6)
  end
  line(ink,4,-9,-13,-9,-42)
  poly(red,-8,-42,13,-40,5,-34,-8,-34)
  poly(lemon,-8,-42,-1,-41,-2,-35,-8,-34)
  bolt(-9,-43,1.3)
  for i=1,2 do
    local x=10*i+2
    rect(ink,x-5,-25,10,22)
    rect(copper,x-3,-25,6,22)
    rect(gold,x-5,-25,10,4)
  end
  poly(ink,-31,3,-29,-14,-10,-29,5,-26,19,-12,31,-7,32,10)
  poly(purple,-28,1,-26,-12,-10,-26,4,-23,17,-9,29,-5,28,8)
  line(gold,3,-29,-11,-10,-27,4,-24,18,-11)
  oval(ink,-6,-9,16)
  oval(gold,-6,-9,13.5)
  oval(purple,-6,-9,11)
  oval(mint,-6,-9,9,9,.92)
  oval(ice,-8,-12,5,4)
  -- 항해 날개
  for _,i in ipairs({-1,1}) do
    g.push()
    g.scale(i,1)
    g.translate(0,1.5*sin(2*t))
    wing(-20,-3,sea,ice)
    wing(-18,4,blue,mint)
    g.pop()
  end
  poly(ink,-21,31,-39,17,-48,-3,-9,5,26,1,47,-7,39,20,23,31)
  poly(copper,-19,28,-36,15,-44,1,-9,8,26,4,43,-2,36,18,22,28)
  poly(ruby,-10,19,-34,13,-43,1,-9,8,26,4,43,-2,30,13)
  poly(ink,-26,19,-7,23,25,17,20,26,-18,26)
  line(gold,3,-45,-1,-9,6,26,2,45,-4)
  line(orange,2,-36,15,-10,20,35,13)
  for i=-1,1 do
    oval(ink,22*i,12,5)
    oval(mint,22*i,12,3)
    oval(white,22*i-1,11,1)
  end
  letter(-1,8,24,-.04)
  jewel(0,28,6,10,gold,lemon)
  glint(26,-10,6,white)
end

-- 산호 게의 앞집게가 번갈아 열립니다.
foes[1]=function(t)
  for _,i in ipairs({-1,1}) do
    g.push()
    g.scale(i,1)
    for j=0,2 do
      local x=11+j*6
      line(ink,6,x,9,x+12,18-j*4,x+10,29-j*3)
      line(red,3,x,9,x+12,18-j*4,x+10,29-j*3)
    end
    localFrame(34,-6+sin(t*3+i)*3,1,i*.08*sin(t*3))
    oval(ink,0,0,14,15)
    oval(red,0,0,12,12)
    poly(ink,0,-6,4,-21,12,-15,14,0,-13,0,-14,-19,-8,-16)
    poly(red,0,-3,6,-17,10,-12,12,0,-11,0,-12,-15,-7,-12)
    oval(pink,7,-6,2.7,5)
    g.pop()
    g.pop()
  end
  line(ruby,5,-11,-7,-16,-22,-12,-36)
  line(red,4,-13,-16,-6,-24,-6,-33)
  line(orange,5,0,-7,7,-22,7,-39)
  line(gold,4,7,-24,16,-27,18,-35)
  oval(lemon,-12,-36,2.5) oval(lemon,7,-39,2.8) oval(lemon,18,-35,2)
  oval(ink,0,4,29,20)
  oval(ruby,0,4,26,17)
  oval(red,0,1,25,15)
  oval(orange,-1,7,15,9)
  for _,i in ipairs({-1,1}) do
    lens(i*11,-5,6,lemon)
    line(ink,3,i*18,-12,i*5,-8)
  end
  poly(ink,-8,7,0,9,7,7,3,13,-4,13)
  poly(white,-6,8,-1,9,-3,12)
end

foes[2]=function(t)
  for i=-2,2 do
    local x=i*11
    local u=sin(t*2+i)*5
    local v=36-math.abs(i)*5+cos(t*2+i)*4
    line(ink,6,x,1,x-u,14,x+u,21,x+u*.3,v)
    line(i%2==0 and mint or lilac,3.2,x,1,x-u,14,x+u,21,x+u*.3,v)
    oval(ice,x+u*.3,v,2.4)
  end
  oval(ink,0,-9,34,28)
  oval(violet,0,-10,31,25)
  oval(blue,0,-13,30,22)
  oval(mint,0,-15,26,19,.62)
  oval(ice,-8,-26,9,4,.8)
  for i=-1,1 do
    line(lilac,1.7,0,-34,i*12,-26,i*18,-10,i*19,1)
  end
  oval(purple,0,-2,23,14)
  for _,i in ipairs({-1,1}) do lens(i*9,-3,4.5,pink) end
  for i=-3,3 do
    local y=4+4*cos(i*.7)+sin(t*3+i)
    oval(ink,10*i,y,6.7,7)
    oval(mint,10*i,y,5.5,5)
    oval(white,10*i-1,y-1,2.7,2)
  end
  glint(21,-24,7,white)
end

foes[3]=function(t)
  oval(ink,0,-35,10,12)
  oval(gold,0,-35,7,9)
  oval(ink,0,-35,4,6)
  for _,i in ipairs({-1,1}) do
    localFrame(i*35,-5,1,.1*sin(t*3+i))
    line(ink,7,0,0,0,25)
    line(gold,3,0,0,0,25)
    for j=0,2 do oval(copper,0,5+j*7,4,2) end
    oval(ink,0,26,9,9)
    oval(orange,0,26,7,7)
    jewel(0,26,4,6,red,lemon)
    g.pop()
  end
  oval(ink,0,29,14,14)
  oval(red,0,30,10,10)
  oval(lemon,-3,28,4,4)
  oval(ink,0,-5,32,31)
  oval(copper,0,-5,29,28)
  oval(orange,-2,-8,25,24)
  oval(gold,-5,-13,20,18)
  poly(ink,-29,-8,29,-8,36,23,-36,23)
  poly(copper,-26,-9,26,-9,33,21,-33,21)
  poly(orange,-26,-9,18,-9,24,20,-33,20)
  poly(gold,-18,-10,-11,-10,-15,18,-26,18)
  rect(ink,-40,17,80,12) rect(gold,-37,19,74,7)
  rect(orange,-35,24,70,2)
  oval(ink,-2,-4,20,20)
  oval(copper,-2,-4,17)
  lens(-2,-4,12,red)
  line(ink,4,-21,-16,-2,-11,18,-18)
  for i=-2,2 do bolt(i*15,22,1.5) end
  glint(-17,-23,6,white)
end

-- 닻을 든 유령 갑판장
local function skull(x,y,s)
  localFrame(x,y,s)
  oval(ink,0,-2,17,15)
  oval(ice,0,-2,15,13)
  rect(ink,-11,4,22,11)
  rect(ice,-9,4,18,9)
  for _,i in ipairs({-1,1}) do
    oval(ink,6*i,0,5.3,5.8)
    oval(mint,6*i-1,0,2.1,3.2)
  end
  poly(ink,0,2,-2,6,2,6)
  for i=-1,1 do rect(ink,i*5-.8,9,1.6,5) end
  g.pop()
end
foes[4]=function(t)
  local u=sin(t*2)*4
  poly(ink,-9,-8,24,-4,39,19,39+u,36,22,30,0,41,-20,30,-27,8)
  poly(navy,-7,-6,22,0,33,15,35+u,31,20,25,0,37,-17,28,-24,8)
  poly(sea,8,0,24,2,33,15,35+u,31,20,21)
  poly(blue,-16,7,5,3,8,23,0,35,-14,28)
  for i=1,3 do line(gold,2,-11,10+5*i,6,10+5*i) end
  skull(2,-6,1.25)
  poly(ink,-26,-17,-29,-30,-16,-30,0,-43,18,-36,28,-38,25,-16)
  poly(navy,-24,-20,-26,-28,-14,-27,0,-39,18,-33,24,-35,23,-18)
  line(gold,3,-24,-19,4,-22,24,-17)
  jewel(1,-30,6,8,gold,lemon)
  localFrame(-30,4,1,-.2)
  line(ink,8,0,-19,0,22) line(ice,4,0,-19,0,22)
  oval(ink,0,-19,7) oval(ice,0,-19,5) oval(navy,0,-19,2.5)
  line(ink,7,-13,10,-9,19,0,23,10,19,14,9)
  line(sea,4,-13,10,-9,19,0,23,10,19,14,9)
  line(gold,4,-8,-9,8,-9)
  g.pop()
end

foes[5]=function(t)
  for i=-2,2 do
    local x=i*10
    local u=7*sin(t*2.6+i)
    local y=38-math.abs(i)*4
    line(ink,9,x,4,x-u,17,x+u,y-3,x+u-6,y)
    line(i%2==0 and purple or violet,5.5,x,4,x-u,17,x+u,y-3,x+u-6,y)
    oval(pink,x+u-5,y,2)
  end
  poly(ink,-28,-20,-11,-43,5,-35,31,-25,23,-9,36,4,19,13,-26,8,-37,-2)
  poly(violet,-25,-20,-9,-40,3,-33,28,-24,20,-8,32,2,17,10,-25,5,-33,-2)
  poly(lilac,-25,-20,-9,-40,-3,-28,-19,0,-33,-2)
  oval(ink,0,-5,26,22)
  oval(purple,0,-7,23,18)
  poly(pink,-8,-29,-3,-35,3,-25,-5,-18)
  for _,i in ipairs({-1,1}) do lens(10*i-2,-5,7,lemon) end
  poly(gold,-6,3,3,2,0,10)
  for i=1,3 do
    local f=(t*.57+i*.31)%1
    oval(ink,24+13*f,12-28*f,3+i,3+i,.85-f*.6)
  end
end

-- 난파선의 유령 관악대
foes[6]=function(t)
  for _,i in ipairs({-1,1}) do
    localFrame(i*28,-8+sin(t*3+i)*3,.89,i*.2)
    oval(ink,0,4,19,21)
    oval(purple,0,4,16,18)
    skull(0,-6,1)
    rect(ink,-16,-27,32,14)
    rect(red,-13,-26,26,13)
    line(gold,3,-16,-15,16,-15)
    g.pop()
  end
  oval(ink,2,9,24,29)
  oval(ruby,2,9,21,26)
  skull(0,0,1.19)
  poly(ink,-18,-11,-17,-37,13,-40,20,-13)
  poly(violet,-15,-12,-14,-34,10,-37,17,-13)
  line(ink,6,-22,-11,21,-13)
  line(gold,3,-21,-13,19,-15)
  jewel(0,-25,5,8,gold,lemon)
  -- 황동 나팔
  localFrame(-11,24,1,.15*sin(t*2.5))
  line(ink,12,-9,-1,18,-1,23,3,21,9,5,9,2,0)
  line(gold,7,-9,-1,18,-1,23,3,21,9,5,9,2,0)
  poly(ink,-11,-6,-31,-16,-31,13,-11,5)
  poly(gold,-10,-4,-30,-12,-30,9,-9,3)
  oval(ink,-30,-1,7,15)
  oval(orange,-30,-1,5,12)
  oval(copper,-29,-1,3,8)
  g.pop()
  local v=2*sin(t*3)
  oval(mint,34,25+v,6,4)
  line(mint,3,38,25+v,38,9+v,45,12+v)
end

foes[7]=function(t)
  local v=5*sin(t*2.4)
  line(ink,6,6,7,20,19,37,16+v,43,28+v)
  line(orange,3,6,7,20,19,37,16+v,43,28+v)
  for _,i in ipairs({-1,1}) do
    g.push()
    g.scale(1,i)
    poly(ink,-34,3,-19,18,18,40+v,42,42+v,26,19,32,0)
    poly(ruby,-30,2,-17,15,19,36+v,37,39+v,22,18,30,0)
    poly(red,-26,3,-11,15,28,33+v,14,15,19,1)
    poly(gold,-17,9,-6,11,23,29+v,1,19)
    g.pop()
  end
  poly(ink,-34,0,-45,-18,-22,-13,-11,-19,37,0,0,19,-26,14,-46,20)
  poly(plum,-31,0,-40,-14,-20,-9,-11,-15,31,0,0,15,-25,10,-41,16)
  poly(red,-28,-4,-12,-10,25,0,-13,9)
  jewel(4,0,14,5,orange,lemon)
  lens(-22,-7,5,gold) lens(-22,7,5,gold)
  glint(-8,1,4,white)
end

foes[8]=function(t)
  for i=-1,1 do
    local y=17+8*i
    line(ink,7,-10,y,-26,y+8,-34,y+10+3*sin(t*3+i))
    line(sea,4,-10,y,-26,y+8,-34,y+10+3*sin(t*3+i))
  end
  for i=0,10 do
    local a=i*2*pi/11+t*.14
    localFrame(8+30*cos(a),-4+30*sin(a),1,a)
    poly(ink,-4,-7,11,-3,1,7,-7,4)
    poly(gold,-3,-5,7,-2,0,4,-7,3)
    g.pop()
  end
  oval(ink,8,-4,34)
  oval(purple,8,-4,31)
  oval(violet,6,-6,28)
  local path={}
  for i=0,34 do
    local a=i*.31+t*.25
    local r=2+i*.74
    local x,y=8+cos(a)*r,-4+sin(a)*r
    path[#path+1],path[#path+2]=x,y
  end
  line(lemon,3.8,unpack(path,1,48))
  line(pink,3.8,unpack(path,47))
  oval(ink,-19,9,21,16)
  oval(sea,-20,9,17,13)
  lens(-25,5,8,lemon)
  line(ink,3,-36,-3,-22,-6,-12,-2)
  poly(gold,-43,9,-33,13,-34,19)
end
function art.enemy(floor,x,y,size,time)
  local t=time or 0
  start(x,y,size)
  g.translate(0,1.2*sin(t*2.3+.7))
  local draw=foes[floor] or foes[1]
  draw(t)
  g.pop()
end
return art
