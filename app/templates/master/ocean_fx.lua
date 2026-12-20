-- 게임 진행과 독립된 짧은 효과입니다. 이어하기에 잔상이나 난수를 저장하지 않습니다.
local fx={}
local burst,owner={},nil
local sin,cos,pi=math.sin,math.cos,math.pi
local coral={1,.43,.38}
local foam={.61,.97,1}
local pearl={1,.96,.73}
local gold={1,.79,.32}
local mint={.45,1,.72}
local tokens={
  strike={coral,"-"},wave={foam,"-"},guard={foam,"방어 +"},venom={{.82,.62,1},"중독 +"},
  heal={mint,"회복 +"},bud={gold,"꽃눈 +"},draw={pearl,"뽑기 +"},enemy={coral,"-"},
  block={foam,"방어 성공"},win={gold},boss={coral},upgrade={mint},sail={foam},loss={coral}
}
local target={strike=true,wave=true,venom=true,boss=true}
local wide={win=true,upgrade=true,sail=true,loss=true}

local function current(s)
  if s~=owner then owner,burst=s,{} end
  for i=#burst,1,-1 do
    local b=burst[i]
    if s.time>=b.start+b.life or s.time<b.start then table.remove(burst,i) end
  end
end

function fx.trigger(s,ui,kind,amount)
  local token=tokens[kind]
  if not token then return end
  if ui and ui.cue then ui.cue(kind,math.min(5,s.plays or 1)) end
  current(s)
  local side=target[kind] and 526 or 114
  local text=token[2]
  if text and kind~="block" then
    if amount and amount>0 then text=text..amount
    elseif text=="-" then text="막힘"
    else text=nil end
  end
  -- 빠르게 연속으로 쓴 카드의 수치는 서로 다른 높이에 뜹니다.
  local lane=0
  for i=#burst,1,-1 do
    local prev=burst[i]
    if prev.x==side and prev.text and s.time-prev.start<.55 then
      lane=(prev.lane+1)%3
      break
    end
  end
  if #burst>=10 then table.remove(burst,1) end
  local life=kind=="win" and 1.28 or kind=="boss" and 1 or kind=="sail" and .48 or .73
  burst[#burst+1]={kind=kind,x=side,color=token[1],text=text,start=s.time,life=life,lane=lane,
    sea=s.sea,step=s.step}
end

local function tint(g,c,a)
  g.setColor(c[1],c[2],c[3],a)
end

local function star(g,x,y,r)
  g.polygon("fill",x,y-r,x+r*.21,y,x,y+r,x-r*.21,y)
  g.polygon("fill",x-r*.78,y,x,y-r*.18,x+r*.78,y,x,y+r*.18)
end

local function slash(g,x,y,d,u,c)
  if u<0 or u>=1 then return end
  local a=(1-u)^2
  local r=26+u*54
  g.push()
  g.translate(x,y)
  g.rotate(d*.5)
  tint(g,c,.25*a)
  g.ellipse("fill",0,0,r,13*(1-u))
  tint(g,c,a)
  g.polygon("fill",-r,0,3,-8*(1-u),r,0,-4,5*(1-u))
  tint(g,pearl,a)
  g.polygon("fill",-r,0,0,-3*(1-u),r,0,0,2*(1-u))
  for i=1,12 do
    local angle=i*2.4
    local dist=(7+(i%4)*3)+u*(34+i%5*6)
    local dx,dy=cos(angle),sin(angle)*.68
    tint(g,i%3==0 and pearl or c,a)
    g.setLineWidth(1+i%3*.75)
    g.line(dx*dist,dy*dist,dx*(dist+14*(1-u)),dy*(dist+14*(1-u)))
  end
  g.pop()
end

local function shell(g,x,y,u,c)
  local a=(1-u)^2
  for i=1,3 do
    local r=28+i*6+u*17
    tint(g,c,a*(1-i*.15))
    g.setLineWidth(i==1 and 3 or 1)
    g.arc("line","open",x+16,y,r,-1.35,1.35)
  end
  tint(g,c,.24*a)
  g.polygon("fill",x-23,y-18,x,y-26,x+23,y-18,x+19,y+9,x,y+27,x-19,y+9)
  tint(g,pearl,.8*a)
  g.polygon("line",x-23,y-18,x,y-26,x+23,y-18,x+19,y+9,x,y+27,x-19,y+9)
end

local function spores(g,x,y,u,c,kind)
  for i=1,13 do
    local v=(u-i%4*.047)*1.3
    if v>0 and v<1 then
      local a=sin(pi*v)
      local dx,dy=x+sin(i*37+v*2)*(24+i%6*5),y+27-63*v
      local r=a*(2+i%5)
      tint(g,c,.82*a)
      if kind=="venom" then
        g.setLineWidth(1.4)
        g.circle("line",dx,dy,r)
        g.circle("fill",dx-r*.2,dy-r*.4,r*.25)
      elseif kind=="heal" then
        g.rectangle("fill",dx-r,dy-r*.29,r*2,r*.58)
        g.rectangle("fill",dx-r*.29,dy-r,r*.58,r*2)
      elseif kind=="draw" then
        g.setLineWidth(1)
        g.rectangle("line",dx-r*.65,dy-r,r*1.3,r*2)
      else star(g,dx,dy,r*1.65) end
    end
  end
end

local function edges(g,b,u)
  local win=b.kind=="win"
  for _,dir in ipairs({-1,1}) do
    local x=320+dir*292
    for i=1,(win and 26 or 12) do
      local v=(u-i%5*.055)*1.3
      if v>0 and v<1 then
        local a=sin(pi*v)
        local dx=x+dir*(sin(i*13+v*4)*19-32*v*(i%3))
        local dy=win and 277-v*(410+i%7*28)+v*v*358 or 75+i%7*37-76*v
        local r=(3+i%6)*a
        tint(g,i%3==0 and pearl or win and i%2==0 and mint or b.color,a*.87)
        if win and i%3==0 then
          g.push()
          g.translate(dx,dy)
          g.rotate(v*8+i)
          g.ellipse("fill",0,0,r*.48,r)
          g.pop()
        elseif b.kind=="sail" then g.circle("line",dx,dy,r*.56)
        else star(g,dx,dy,r) end
      end
    end
  end
end

function fx.draw(s,ui)
  current(s)
  if #burst==0 or s.book then return end
  local g=love.graphics
  g.push("all")
  for _,b in ipairs(burst) do
    local k,x,y,c=b.kind,b.x,139,b.color
    local dt=s.time-b.start
    local u=dt/b.life
    if wide[k] then
      -- 출항 직후에는 지도가 전투 화면으로, 접붙이기 후에는 온실이 지도로 바뀝니다.
      if (b.sea==s.sea and b.step==s.step) or (k=="upgrade" and s.phase=="map") then
        g.setLineWidth(1)
        edges(g,b,u)
      end
    elseif s.phase=="fight" and b.sea==s.sea and b.step==s.step then
      if k=="strike" or k=="enemy" or k=="wave" then
        slash(g,x,y,k=="enemy" and 1 or -1,dt/.32,c)
        if k=="wave" then slash(g,x,y,1,(dt-.123)/.32,pearl) end
      elseif k=="guard" or k=="block" then
        shell(g,x,y,u,c)
        if k=="block" then slash(g,x+43,y,1,dt/.28,pearl) end
      elseif k=="boss" then
        g.setLineWidth(2)
        for j=1,4 do
          local v=(u-j*.06)*1.3
          if v>0 and v<1 then
            tint(g,c,(1-v)^2)
            g.ellipse("line",x,y+18,19+65*v,8+22*v)
          end
        end
      else spores(g,x,y,u,c,k) end
      if b.text then
        local h=math.floor(124+b.lane*24-23*(1-(1-u)^3))
        local a=math.min(1,(1-u)*3.2)
        local size=(k=="strike" or k=="wave" or k=="enemy") and 22 or 16
        ui.text(b.text,x-65,h+2,130,"center",size,{.02,.07,.12,a})
        ui.text(b.text,x-65,h,130,"center",size,{c[1],c[2],c[3],a})
      end
    end
  end
  g.pop()
end

return fx
