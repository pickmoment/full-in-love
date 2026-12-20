-- 온실 전용 상태 표시와 조작판. 터치 판정도 같은 버튼 좌표를 씁니다.
local hud={}
local g=love.graphics
local ink={0.045,0.085,0.14}
local panel={0.085,0.145,0.22}
local raised={0.15,0.235,0.33}
local white={0.96,0.98,1}
local soft={0.72,0.81,0.89}
local mint={0.43,0.96,0.75}
local gold={1,0.81,0.36}
local coral={1,0.53,0.51}
local blue={0.49,0.82,1}
local small
local function box(x,y,w,h,color,r)
  g.setColor(color)
  g.rectangle("fill",x,y,w,h,r or 4)
end
local function text(value,x,cy,color,tiny,width,align)
  if not small then small=g.newFont("assets/ko.ttf",13) small:setFilter("nearest","nearest") end
  local font=tiny and small or g.getFont()
  local str=tostring(value)
  if width then
    local space=width-font:getWidth(str)
    x=x+math.floor(align=="right" and space or space/2)
  end
  g.setColor(color)
  g.print(str,font,x,cy-math.floor(font:getHeight()/2))
end
local function coin(x,y)
  g.setColor(0.73,0.43,0.14)
  g.circle("fill",x,y+1,7)
  g.setColor(gold)
  g.circle("fill",x,y-1,6)
  g.setColor(1,0.96,0.68)
  g.rectangle("fill",x-2,y-5,3,3)
  g.setColor(0.86,0.54,0.15)
  g.rectangle("fill",x,y-3,2,6)
end

local function keycap(key,x,cy,w)
  box(x,cy-9,w,19,ink,3)
  text(key,x,cy,white,true,w)
end

-- 시작 화면에서는 실제 포탑 그림과 충전 애니메이션을 먼저 보여 줘요.
function hud.titleScreen(ui,edition,best,muted,clock,titleFont,fitted)
  g.push("all")
  box(0,0,640,360,ink,0)
  box(12,12,240,296,{0.065,0.19,0.21},9)
  g.setLineWidth(2)
  for i=0,4 do
    local x=32+i*50
    g.setColor(0.13,0.31,0.32)
    g.line(x,110,x,288)
    g.line(x,110,132,38)
  end
  g.setColor(0.26,0.57,0.48)
  g.line(32,282,32,110,132,38,232,110,232,282)
  g.line(32,110,232,110)
  g.setColor(0.38,1,0.7,0.09)
  g.circle("fill",132,161,80)
  g.circle("fill",132,161,60)
  for i=1,30 do
    g.setColor(0.7,1,0.67,0.5+0.3*math.sin(i+clock*2))
    g.circle("fill",31+i*71%201,229-(i*31+clock*7)%194,1+i%2)
  end
  ui.sprite(132,165,152)
  ui.motion(132,126,66)
  box(20,250,224,42,{0.14,0.31,0.30})
  for i=1,5 do ui.prop(48+(i-1)*42,271+2*math.sin(clock*3+i),i==3 and 44 or 31) end
  text("타워 디펜스    /    온실 6곳",276,26,mint,true)
  box(545,6,83,33,raised)
  text(muted and "무음" or "소리",555,22,muted and coral or white)
  keycap("M",598,22,22)
  g.setFont(titleFont)
  fitted(edition.title,268,46,352)
  g.pop()
  g.push("all")
  text("온실마다 세 물결을 막아 핵을 지키세요.",266,103,soft,false,360)
  box(272,124,346,65,panel)
  keycap("← →",281,141,56)
  text("자리 선택",346,141,white,true)
  keycap("1  2  3",450,141,56)
  text("포탑 선택",515,141,white,true)
  keycap("Space",281,171,56)
  text("설치 · 강화",346,171,white,true)
  keycap("Enter",450,171,56)
  text("시작 · 배속",515,171,white,true)
  box(272,203,346,39,mint)
  text("처음부터   ·   Enter / 터치",272,222,ink,false,346)
  if best>0 then
    box(272,251,346,39,raised)
    text(math.min(best+1,6).."번째 온실 이어하기    C",272,270,white,false,346)
  else
    text("화면에서 자리와 포탑을 직접 눌러도 돼요.",272,269,soft,true,346)
  end
  fitted(edition.creator.."  ·  "..edition.version,16,324,608)
  g.pop()
end

function hud.header(s,muted,paused)
  g.push("all")
  box(0,0,640,45,ink,0)
  box(12,7,58,31,{0.11,0.26,0.27})
  text(s.level.." / 6",12,22,mint,false,58)
  text(s.map.name,80,22,white)
  box(182,6,103,33,panel)
  coin(197,22)
  text("자원",211,22,soft,true)
  text(s.money,240,22,gold,false,35,"right")
  box(291,6,154,33,panel)
  text("방어",300,22,soft,true)
  text(math.max(0,s.lives),330,22,s.lives<=2 and coral or mint)
  for n=1,6 do
    local x=346+(n-1)*15
    local c=n>s.lives and raised or (s.lives<=2 and coral or mint)
    g.setColor(c)
    g.polygon("fill",x,16,x+12,16,x+12,24,x+6,29,x,24)
  end
  box(456,6,82,33,raised)
  text(paused and "계속" or "정지",466,22,white)
  keycap("P",509,22,21)
  box(545,6,83,33,raised)
  text(muted and "무음" or "소리",555,22,muted and coral or white)
  keycap("M",598,22,22)
  g.pop()
end

local toolbar={
  {x=12,w=102,key="1"},{x=120,w=102,key="2"},{x=228,w=102,key="3"},
  {x=336,w=132,key="space"},{x=474,w=154,key="return"},
}
local target={x=472,y=236,w=148,h=32,key="f"}
local sell={x=472,y=272,w=148,h=32,key="x"}
local before={x=472,y=149,w=30,h=31,key="left"}
local after={x=590,y=149,w=30,h=31,key="right"}
local function inside(b,x,y)
  return x>=b.x and x<b.x+b.w and y>=b.y and y<b.y+b.h
end
function hud.hit(s,x,y)
  if y>=316 and y<355 then
    for _,b in ipairs(toolbar) do if x>=b.x and x<b.x+b.w then return b.key end end
  end
  if s.towers[s.selected] then
    if inside(target,x,y) then return target.key end
    if inside(sell,x,y) then return sell.key end
  end
  if inside(before,x,y) then return before.key end
  if inside(after,x,y) then return after.key end
end

local enemyColor={N=coral,R=gold,S=blue,B={1,0.61,0.92}}
local function wave(s,types)
  box(466,48,162,92,panel)
  text("물결 "..s.index.." / 3",476,64,white)
  local color=s.started and gold or mint
  box(558,54,62,22,ink)
  text(s.started and "방어 중" or "준비 중",558,65,color,true,62)
  if s.started then
    local total=s.wave.count
    local remaining=total-s.sent+#s.enemies
    box(476,83,142,5,ink,2)
    if remaining<total then box(476,83,142*(1-remaining/total),5,mint,2) end
    text("남은 적",476,101,soft,true)
    text(remaining.." / "..total,533,101,white,true,85,"right")
    local nextKind=s.wave.order:sub(s.sent+1,s.sent+1)
    text("다음",476,123,soft,true)
    text(types[nextKind] and types[nextKind].name or "출현 완료",518,122,enemyColor[nextKind] or soft,false,100,"right")
  else
    text("출현 예정",476,87,soft,true)
    text("총 "..s.wave.count.."마리",538,87,soft,true,80,"right")
    local n=0
    for _,kind in ipairs({"N","R","S","B"}) do
      local _,count=s.wave.order:gsub(kind,"")
      if count>0 then
        local x,y=476+n%2*74,105+math.floor(n/2)*19
        box(x,y-3,6,6,enemyColor[kind],1)
        text(types[kind].name,x+11,y,white,true)
        text(count,x+36,y,enemyColor[kind],true,25,"right")
        n=n+1
      end
    end
  end
end

local function sideButton(b,label,color,background,key)
  box(b.x,b.y,b.w,b.h,background)
  local cy=b.y+b.h/2
  if key then keycap(key,b.x+6,cy,22) end
  text(label,b.x+(key and 28 or 0),cy,color,false,b.w-(key and 30 or 0))
end

function hud.sidebar(s,kit,types,prices,refund)
  g.push("all")
  wave(s,types)
  local t=s.towers[s.selected]
  local kind=t and t.kind or s.kind
  box(466,145,162,165,panel)
  sideButton(before,"←",white,raised)
  sideButton(after,"→",white,raised)
  text(kit.name.." "..(t and "Lv."..t.rank or s.selected.."번"),502,164,kit.color,false,88)
  local upgrade=t and prices[t.rank]
  text("위력",476,192,soft,true)
  text(kit.power,506,192,white)
  text("거리",546,192,soft,true)
  text(kit.range,578,192,white)
  if s.noticeTime>0 then
    text(s.notice,471,214,gold,false,152)
  elseif upgrade then
    text("강화  위력 +"..t.gain.."  거리 +8",471,214,mint,true,152)
  else
    text(({"단일 연사","이동 둔화","범위 포격"})[kind].."  ·  "..kit.interval.."초",471,214,soft,true,152)
  end
  if t then
    sideButton(target,t.strong and "강적 우선" or "선두 우선",white,raised,"F")
    sideButton(sell,"판매  +"..refund(t),coral,{0.23,0.16,0.22},"X")
  else
    box(476,230,142,1,raised,0)
    local tips={"선두를 집중 공격","빠른 적을 늦춰요","모인 적을 함께 타격"}
    text(tips[kind],471,249,kit.color,true,152)
    text("점이 찍힌 길이",471,274,soft,true,152)
    text("공격 범위예요.",471,292,soft,true,152)
  end
  g.pop()
end

function hud.toolbar(s,kits,prices)
  g.push("all")
  local t=s.towers[s.selected]
  box(0,311,640,49,ink,0)
  for i,b in ipairs(toolbar) do
    local x,w=b.x,b.w
    if i<=3 then
      local kit=kits[i]
      local active=not t and s.kind==i
      box(x,316,w,39,active and kit.color or raised)
      if active then box(x+2,318,w-4,35,ink,3) end
      keycap(i,x+6,335,18)
      text(kit.name,x+29,335,kit.color)
      coin(x+70,335)
      text(kit.cost,x+77,335,s.money>=kit.cost and gold or soft,true,21)
    elseif i==4 then
      local cost=t and prices[t.rank] or (not t and kits[s.kind].cost)
      local ready=cost and s.money>=cost
      box(x,316,w,39,ready and {0.16,0.37,0.58} or panel)
      if not cost then text("최고 단계",x,335,soft,false,w)
      else
        keycap("Space",x+5,335,47)
        text(t and "강화" or "설치",x+57,335,ready and white or soft)
        coin(x+97,335)
        text(cost,x+104,335,ready and gold or coral,true,25)
      end
    else
      box(x,316,w,39,s.started and raised or mint)
      local color=s.started and white or ink
      g.setColor(color)
      g.polygon("fill",x+16,329,x+24,335,x+16,341)
      if s.started then g.polygon("fill",x+24,329,x+32,335,x+24,341) end
      text(s.started and "배속 ×"..s.speed or "물결 시작",x+34,335,color)
      keycap("Enter",x+106,335,43)
    end
  end
  g.pop()
end

return hud
