-- 릴의 판정과 별개로 움직이는 잔광입니다. 연출이 저장 데이터나 추첨 순서를 바꾸지 않습니다.
local fx={}
local owner,events=nil,{}
local min,max,sin,cos,pi=math.min,math.max,math.sin,math.cos,math.pi
local ice={.49,.94,1}
local jade={.43,1,.78}
local gold={1,.73,.25}
local coral={1,.39,.38}
local white={1,.98,.82}
local night={.04,.08,.16}
local times={
  spin=.31,stop=.26,lock=.38,shift=.28,pulse=.46,jackpot=1.03,
  strike=.57,block=.61,hurt=.57,win=1.26,boss=.95,buy=.48,fuse=.79,loss=.86,
}
local notes={1,2,4,6}

local function sweep(s)
  if owner~=s then owner,events=s,{} end
  local now=s.time or 0
  for i=#events,1,-1 do
    local event=events[i]
    if now<event.start or now>=event.start+event.life or event.floor~=s.floor then
      table.remove(events,i)
    end
  end
end

function fx.trigger(s,ui,kind,amount,index)
  if not times[kind] then return end
  local lane=max(1,min(4,index or s.selected or 1))
  local mult=max(1,min(4,amount or 1))
  if ui and ui.cue then ui.cue(kind,kind=="pulse" and notes[mult] or lane) end
  sweep(s)
  if #events>=18 then table.remove(events,1) end
  events[#events+1]={kind=kind,start=s.time or 0,life=times[kind],lane=lane,amount=amount or 0,
    mult=mult,floor=s.floor}
end

local function tint(g,c,a)
  g.setColor(c[1],c[2],c[3],a)
end
local function star(g,x,y,r)
  g.polygon("fill",x,y-r,x+r*.21,y,x,y+r,x-r*.21,y)
  g.polygon("fill",x-r*.8,y,x,y-r*.19,x+r*.8,y,x,y+r*.19)
end
local function coin(g,x,y,r,turn,a)
  local w=r*(.18+.82*math.abs(cos(turn)))
  g.setColor(.9,.39,.1,a)
  g.ellipse("fill",x,y+1,w,r)
  tint(g,gold,a)
  g.ellipse("fill",x,y,w,r)
  tint(g,white,a)
  g.ellipse("line",x,y,w*.71,r*.74)
  g.line(x,y-r*.36,x,y+r*.36)
end
local function envelope(g,x,y,r,turn,a)
  g.push()
  g.translate(x,y)
  g.rotate(turn)
  tint(g,white,a)
  g.rectangle("fill",-r,-r*.7,r*2,r*1.4,1,1)
  g.setColor(.61,.34,.18,a)
  g.line(-r,-r*.6,0,r*.16,r,-r*.6)
  tint(g,coral,a)
  g.circle("fill",0,r*.12,r*.24)
  g.pop()
end

local function flurry(g,k,u)
  local big=k=="jackpot" or k=="win"
  local color=k=="loss" and coral or k=="fuse" and jade or gold
  g.setLineWidth(1)
  for side=-1,1,2 do
    local x=320+side*311
    for i=1,(big and 26 or 12) do
      local v=(u-(i%5)*.052)*1.28
      if v>0 and v<1 then
        local a=sin(pi*v)
        local dx=x-side*((i%5)*6+v*(i%7)*11+cos(i*2.1+v*5)*8)
        local y=big and 290-(468+i%7*33)*v+445*v*v or 57+i%7*42-v*68
        local r=(3+i%5)*a
        if k=="win" and i%5==0 then envelope(g,dx,y,r*1.5,v*3+side,a)
        elseif i%3==0 and k~="loss" then coin(g,dx,y,r,i+v*11,a)
        else
          tint(g,i%4==0 and white or color,a)
          star(g,dx,y,r*1.45)
        end
      end
    end
  end
  if k=="jackpot" or k=="fuse" then
    for j=0,1 do
      local pad=j*6+3
      local pulse=.55+.45*cos(u*13+j)
      tint(g,j==1 and white or color,(1-u)*pulse)
      g.setLineWidth(j==1 and 1.5 or 4)
      g.rectangle("line",pad,pad,640-2*pad,360-2*pad,10,10)
    end
    for j=1,16 do
      local x=(j*42+u*155)%640
      local y=j%2==0 and 8 or 351
      tint(g,white,(1-u)*.95)
      star(g,x,y,5+sin(u*32+j*2)*4)
    end
  end
end

local function streaks(g,s,u)
  for i=1,4 do
    if not (s.lock and s.lock[i]) and i~=s.seal then
      local x=80+(i-1)*160
      for j=1,8 do
        local a=x+(j%2==0 and 1 or -1)*(65-j%4*4)
        local y=96+(u*201+j*37+i*13)%99
        tint(g,j%3==0 and white or ice,.54*(1-u))
        g.setLineWidth(1+j%3*.5)
        g.line(a,y,a,y+9+j%5*4)
      end
    end
  end
end

local function stamp(g,ui,event,u)
  local x=80+(event.lane-1)*160
  local pulse=event.kind=="pulse"
  local mult=event.mult
  local linked=pulse and mult>1
  local c=linked and gold or event.kind=="lock" and jade or ice
  local a=(1-u)^1.4
  local ext=(pulse and 7 or 4)*(1-(1-u)^3)
  tint(g,c,.16*a)
  g.rectangle("fill",x-71,135,142,62,7,7)
  g.setLineWidth(2.6)
  tint(g,c,a)
  g.rectangle("line",x-71,135,142,62,7,7)
  tint(g,white,.85*a)
  g.setLineWidth(1.2)
  g.rectangle("line",x-71-ext,135-ext,142+2*ext,62+2*ext,8,8)
  if event.kind=="stop" or event.kind=="shift" then
    for side=-1,1,2 do
      local dx=x+side*(66-10*u)
      tint(g,white,a)
      g.polygon("fill",dx,159,dx-side*8,166,dx,173)
    end
    return
  end
  for i=1,(linked and 11 or 6) do
    local dx=x+sin(i*2.3)*(53+15*u)
    local y=166+(i%2==1 and -1 or 1)*(27+(11+i%4*5)*u)
    tint(g,i%2==0 and white or c,a)
    star(g,dx,y,(3+i%4)*sin(pi*u))
  end
  if linked then
    -- A short bridge ties the stamp back to the previous reel.
    if event.lane>1 then
      tint(g,gold,a)
      g.setLineWidth(3)
      g.line(x-94,166,x-68,166)
      tint(g,white,a)
      star(g,x-87+u*19,166,7)
    end
    local y=math.floor(121-9*u)
    local alpha=min(1,(1-u)*3)
    tint(g,night,alpha)
    g.rectangle("fill",x-19,y-2,38,23,7,7)
    tint(g,gold,alpha)
    g.setLineWidth(1.5)
    g.rectangle("line",x-19,y-2,38,23,7,7)
    if ui and ui.text then ui.text("×"..mult,x-18,y-3,36,"center",17,{1,.86,.41,alpha}) end
  end
end

local function impact(g,ui,b,u)
  local foe=b.kind=="strike" or b.kind=="boss"
  local shield=b.kind=="block"
  local x=foe and 594 or 46
  local y=43
  local c=shield and ice or b.kind=="strike" and gold or coral
  local a=(1-u)^2
  if b.kind=="boss" then
    for i=0,3 do
      local v=(u-i*.115)*1.52
      if v>0 and v<1 then
        tint(g,i%2==0 and coral or gold,(1-v)^2)
        g.setLineWidth(2.6)
        g.circle("line",x,y,20+v*39)
      end
    end
    return
  end
  if shield then
    tint(g,c,.55*a)
    g.polygon("fill",x-23,y-14,x,y-26,x+23,y-14,x+19,y+10,x,y+29,x-19,y+10)
    tint(g,white,a)
    g.setLineWidth(2.4)
    g.polygon("line",x-23,y-14,x,y-26,x+23,y-14,x+19,y+10,x,y+29,x-19,y+10)
  else
    g.push()
    g.translate(x,y)
    g.rotate(foe and -.57 or .57)
    local r=38+u*22
    tint(g,c,a)
    g.polygon("fill",-r,0,1,-9*(1-u),r,0,0,7*(1-u))
    tint(g,white,a)
    g.polygon("fill",-r,0,0,-4*(1-u),r,0,0,2*(1-u))
    g.pop()
  end
  for i=1,16 do
    local angle=i*2.4
    local d=9+(i%3)*4+u*(29+9*(i%4))
    local dx,dy=cos(angle),sin(angle)*.77
    tint(g,i%3==0 and white or c,a)
    g.setLineWidth(1+i%3)
    g.line(x+dx*d,y+dy*d,x+dx*(d+12*(1-u)),y+dy*(d+12*(1-u)))
  end
  if ui and ui.text then
    local text=shield and "방어" or b.amount>0 and "-"..b.amount or "차단"
    local ty=math.floor(y-8-22*(1-(1-u)^3))
    local opacity=min(1,(1-u)*3.5)
    for _,off in ipairs({-1,1}) do
      ui.text(text,x-42+off,ty+1,84,"center",21,{.05,.08,.17,opacity})
    end
    ui.text(text,x-42,ty,84,"center",21,{c[1],c[2],c[3],opacity})
  end
end

function fx.draw(s,ui)
  sweep(s)
  if not love or not love.graphics or #events==0 or s.guide then return end
  local g=love.graphics
  g.push("all")
  for _,b in ipairs(events) do
    local k=b.kind
    local t=((s.time or 0)-b.start)/b.life
    if k=="win" or k=="buy" or k=="fuse" then
      if s.phase=="shop" or s.outcome=="win" then flurry(g,k,t) end
    elseif k=="loss" then flurry(g,k,t)
    elseif s.phase=="fight" then
      if k=="jackpot" then flurry(g,k,t)
      elseif k=="spin" then streaks(g,s,t)
      elseif k=="pulse" or k=="lock" or k=="stop" or k=="shift" then stamp(g,ui,b,t)
      else impact(g,ui,b,t) end
    end
  end
  g.pop()
end
return fx
