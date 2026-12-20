-- 등대의 창밖 풍경, 조사 지점과 장치. 버튼을 그릴 때와 누를 때 같은 좌표를 써요.
local watch={}
local g=love.graphics
local ink={0.035,0.075,0.13}
local navy={0.07,0.14,0.22}
local raised={0.13,0.24,0.32}
local sea={0.07,0.27,0.34}
local brass={0.72,0.42,0.19}
local gold={1,0.79,0.41}
local mint={0.41,0.94,0.83}
local paper={1,0.95,0.82}
local soft={0.7,0.82,0.88}
local red={1,0.49,0.42}
local fonts={}
local function box(x,y,w,h,c,r)
  g.setColor(c)
  g.rectangle("fill",x,y,w,h,r or 0)
end
local function disk(x,y,r,c)
  g.setColor(c)
  g.circle("fill",x,y,r)
end
local function line(color,width,...)
  g.setColor(color)
  g.setLineWidth(width)
  g.line(...)
end
local function text(str,x,y,c,size,width,left)
  size=size or 15
  if not fonts[size] then fonts[size]=g.newFont("assets/ko.ttf",size) end
  local f=fonts[size]
  local v=tostring(str)
  local w=f:getWidth(v)
  local k=math.min(1,(width or w)/math.max(1,w))
  g.setColor(c)
  g.print(v,f,math.floor(left and x or x-w*k/2),math.floor(y-f:getHeight()*k/2),0,k,k)
end
local function boat(x,y,color)
  box(x-16,y,32,4,color)
  box(x-12,y+4,24,3,color)
  box(x-7,y-8,14,8,paper)
  box(x-5,y-6,8,4,ink)
  box(x+3,y-16,2,9,color)
  disk(x+4,y-16,2,gold)
end

-- 픽셀 단위의 파도와 등대 불빛
local function harbor(w,h,t,level,final)
  local dawn=final~=nil
  box(0,0,w,h,dawn and {0.21,0.20,0.34} or {0.055,0.115,0.215})
  local horizon=math.floor(h*0.69)
  for i=1,6 do
    box(0,horizon-12*i,w,12,dawn and {0.69-i*0.071,0.36-i*0.02,0.34+i*0.016}
        or {0.05+i*0.003,0.29-i*0.025,0.37-i*0.021})
  end
  for i=1,35 do
    box(i*61%w,(i*i*43)%(horizon-15),2,2,{1,0.94,0.75,0.6+0.3*math.sin(t+i)})
  end
  local moon=math.floor(w*0.78)
  disk(moon,37,27,{1,0.84,0.49,0.06})
  disk(moon,37,19,{1,0.84,0.49,0.12})
  disk(moon,37,13,paper)
  for i=0,math.floor(w/10) do
    local top=horizon-14+math.floor(8*math.sin(i*0.38)+4*math.cos(i*0.81))
    box(i*10,top,10,horizon-top,navy)
    if i%3==0 then box(i*10,top+2,3,2,gold) end
  end
  box(0,horizon,w,h-horizon,sea)
  for i=1,47 do
    local x=math.floor((i*59+math.sin(t+i)*7)%w)
    box(x,horizon+2+i*19%(h-horizon),i%10+3,2,math.abs(x-moon)<18 and gold or raised)
  end
  local x=math.floor(w*0.25)
  local y=horizon-59
  if level~=1 then
    local reach=math.cos(t*0.8)*w
    g.setColor(1,0.84,0.44,0.16)
    g.polygon("fill",x,y,x+reach,y-23,x+reach,y+21)
  end
  for i=0,4 do box(x-8-i,y+8+i*10,16+2*i,11,i%2==1 and brass or paper) end
  box(x-14,y+6,28,4,ink)
  box(x-10,y-7,20,13,ink)
  box(x-7,y-5,14,10,level==1 and raised or gold)
  box(x-13,y-10,26,4,brass)
  box(x-7,y-14,14,4,brass)
  box(x-1,y-20,2,7,ink)
  box(x-3,y+41,6,12,ink)
  for i=0,4 do box(x-18-i*7,horizon-6+i*3,36+14*i,4,ink) end
  if final then
    local x=math.floor(w*0.51+8*math.cos(t*0.6))
    local y=horizon+12+math.floor(math.sin(t*2)*2)
    boat(x+66,y+4,paper)
    -- 구조를 맡은 배에 만복의 노란 모자가 보여요.
    box(x+(final.rescue==1 and 55 or -11),y+(final.rescue==1 and -1 or -5),5,4,gold)
    boat(x,y,final.crew==1 and red or mint)
    if final.crew==2 then boat(x-62,y+11,mint) end
  elseif level>=1 then
    local bx=math.floor(w*0.58)
    local by=horizon+9+math.floor(math.sin(t*2)*2)
    boat(bx,by,paper)
    if level>=2 then
      local dx=bx+(level>=5 and 51 or 29)
      local dy=by+(level>=5 and -7 or 5)
      box(dx-9,dy,18,4,brass)
      box(dx-6,dy-2,12,3,brass)
      if math.sin(t*5)>0 then
        disk(dx+4,dy-5,8,{1,0.76,0.2,0.18})
        disk(dx+4,dy-5,3,gold)
      end
    end
  end
end

local cast={
  keeper={"나  ·  등대지기",soft},
  daughter={"해진  ·  내 딸, 해오름호 선장",gold},
  aunt={"옥자  ·  마을 어선 선장",mint},
  guard={"해경  ·  구조정",red}
}
-- 18칸 초상화. 무전 상대마다 모자와 옷, 머리 모양이 달라요.
local function portrait(role,x,y,t)
  local cap=cast[role][2]
  local hair=role=="keeper" and soft or {0.18,0.11,0.16}
  local skin={0.99,0.76,0.55}
  local shadow={0.78,0.43,0.30}
  local jacket=role=="keeper" and sea or cap
  g.push("all")
  g.translate(x,y)
  g.scale(3)
  box(0,0,18,18,ink,2)
  box(3,4,12,11,hair)
  box(2,16,14,2,jacket)
  box(4,14,10,4,jacket)
  box(7,13,4,3,shadow)
  box(4,6,10,6,shadow)
  box(5,5,8,8,skin)
  box(6,12,6,2,skin)
  box(6,7,2,1,hair)
  box(10,7,2,1,hair)
  local height=(t+x+y)%4<0.15 and 0.4 or 1.5
  box(7,9,1,height,ink)
  box(11,9,1,height,ink)
  box(8,12,3,0.6,shadow)
  if role=="keeper" then
    box(5,11,2,3,hair)
    box(12,11,1,3,hair)
    box(6,13,6,2,hair)
    box(7,11,5,1,hair)
    box(3,3,12,3,sea)
    box(5,2,8,2,sea)
    box(3,5,13,1,gold)
    box(8,3,2,2,paper)
  elseif role=="aunt" then
    box(3,3,12,3,hair)
    box(6,1,6,3,hair)
    box(4,4,10,1,mint)
    box(5,9,8,0.5,brass)
    box(3,12,1,2,gold)
  else
    box(4,2,10,4,cap)
    box(6,1,6,2,cap)
    box(3,4,12,2,cap)
    box(5,5,12,1,role=="guard" and paper or brass)
    if role=="guard" then
      box(8,2,2,3,paper)
      box(3,7,2,4,raised)
      box(11,11,4,1,ink)
    else
      box(3,6,2,9,hair)
      box(2,10,2,5,hair)
      box(6,15,2,3,paper)
    end
  end
  g.pop()
end

local function call(s)
  local t=s.clock
  g.push("all")
  g.setScissor(12,48,184,262)
  g.translate(12,48)
  harbor(184,262,t,s.level)
  for i=1,36 do
    local x=(i*57-t*23)%196
    local y=(i*41+t*85)%270
    line({0.6,0.85,1,0.23},1,x,y,x-2,y+7)
  end
  g.pop()
  box(22,58,99,25,ink,4)
  disk(35,70,3,math.sin(t*4)>0 and mint or sea)
  text("등대 무전",78,70,mint,14)
  box(19,264,170,37,ink,4)
  if s.level<4 then
    text("마지막 야간 근무",104,282,paper,15)
  else
    local left=30-tonumber(s.case.time:sub(-2))
    text("암초까지  "..left.."분",104,282,gold,16)
  end
  for i,row in ipairs(s.case.call) do
    local y=48+(i-1)*89
    local speaker=cast[row[1]]
    box(203,y,425,84,navy,5)
    portrait(row[1],214,y+15,t)
    text(speaker[1],280,y+17,speaker[2],14,331,true)
    for k=1,9 do
      local h=2+math.floor(8*math.abs(math.sin(t*3+i+k*0.7)))
      box(577+4*k,y+17-math.floor(h/2),2,h,speaker[2])
    end
    g.setColor(paper)
    g.printf(row[2],g.getFont(),280,y+29,339)
  end
end

function watch.result(s,ui,clock,title,summary)
  g.push("all")
  g.setScissor(12,48,616,119)
  g.translate(12,48)
  harbor(616,119,clock,math.max(2,s.level),s.level==6 and s or nil)
  ui.motion(207,23,89)
  g.pop()
  box(12,167,616,143,navy)
  local first,second,epilogue=summary:match("([^\n]+)\n([^\n]+)\n?(.*)")
  if s.level==6 then
    text(title,320,185,gold,20,600)
    text(first,320,211,paper,16,600)
    text(second,320,234,mint,16,600)
    if epilogue~="" then text(epilogue,320,256,gold,15,600) end
  else
    text(first,320,190,gold,19,595)
    text(second,320,220,paper,16,600)
    text(title.."    ·    내 일지 "..s.pages.."/6",320,246,soft,14)
  end
  box(158,270,324,34,gold,5)
  local proceed=s.practice and "이 장 다시 연습" or (s.level==6 and "첫 장부터 다시" or "다음 장으로")
  text(proceed.."    Enter",320,287,ink,16)
end

local function chapter(i) return 18+(i-1)%2*123,207+math.floor((i-1)/2)*42 end
local function hit(x,y,l,t,w,h) return x and x>=l and x<l+w and y>=t and y<t+h end
function watch.practiceAt(key,x,y)
  for i=1,6 do
    local l,t=chapter(i)
    if key==tostring(i) or hit(x,y,l,t,117,37) then return i end
  end
end
local chapters={"등불","암호","시계","해도","무전","반사경"}
function watch.titleScreen(ui,edition,best,muted,clock,titleFont,fitted)
  g.push("all")
  box(0,0,640,360,ink)
  g.setScissor(12,12,258,152)
  g.translate(12,12)
  harbor(258,152,clock,0)
  g.pop()
  text("장면 연습   /   숫자 또는 터치",141,185,mint,14)
  for i=1,6 do
    local x,y=chapter(i)
    box(x,y,117,37,navy,5)
    text(i,x+17,y+18,gold)
    text(chapters[i],x+69,y+18,paper)
  end
  text("등대 무전 기록    /    전 6장",295,27,gold,14,236,true)
  box(545,7,82,33,raised,5)
  text(muted and "무음 M" or "소리 M",586,23,paper)
  text(edition.title,453,77,paper,29,335)
  text("퇴직을 앞둔 내 마지막 밤, 딸에게서 무전이 왔다.",453,123,soft,14,336)
  text("“아빠, 누가 내 배 밑을 두드려.”",453,155,gold,17,333)
  box(290,197,326,41,gold,5)
  text("첫 장 시작    Enter  /  터치",453,217,ink,17)
  if best>0 then
    box(290,250,326,41,raised,5)
    text(math.min(6,best+1).."장 이어하기    C",453,270,paper)
  else text("일지 여섯 장을 모으면 뒷이야기가 열립니다.",453,268,mint,14,328) end
  text(edition.creator.."    ·    "..edition.version,453,326,soft,13,324)
end
function watch.header(s,muted,paused)
  box(0,0,640,45,ink)
  box(12,6,69,33,raised,4)
  text(s.case.time,46,22,gold,17)
  text((s.practice and "연습 " or "")..s.level.."장   "..s.case.name,94,22,paper,17,201,true)
  local route=s.level>=3 and (s.crew==2 and "마을" or "해경") or "재시도 "..s.mistakes
  if s.level==6 then route=route..(s.rescue==2 and " 북" or " 남") end
  text(route,324,22,soft,14,57)
  box(359,6,90,33,s.logOpen and sea or raised,5)
  text("일지 "..s.pages.."/6  L",404,22,gold,14,84)
  box(456,6,82,33,raised,5)
  text(paused and "계속 P" or "정지 P",497,22,paper)
  box(545,6,82,33,raised,5)
  text(muted and "무음 M" or "소리 M",586,22,paper)
end

function watch.spot(i) return 74+(i-1)*120,178 end
local function choices(s)
  if s.level~=5 then return s.case.actions end
  return s.claim and s.case.labels or s.case.claims
end
local function button(s,i)
  if s.level==5 then return 26,103+(i-1)*52,336,44 end
  local w=math.floor(348/#choices(s))
  return 22+(i-1)*w,220,w-5,40
end
local function control(s,index)
  if not s.working then
    local x,y=watch.spot(index)
    return x-55,y-32,110,111
  end
  return button(s,index)
end
local points={{93,183},{93,99},{286,99}}
local function coords(i) return 54+(i-1)%5*49,77+math.floor((i-1)/5)*37 end
local function option(i) return 33,120+(i-1)*83,574,73 end
function watch.input(s,key,x,y)
  if hit(x,y,359,6,90,33) then return "l" end
  if s.logOpen then
    if hit(x,y,12,315,616,40) then return "return" end
    return key
  end
  if s.callOpen then
    if hit(x,y,12,315,616,40) then return "return" end
    return key
  end
  if s.decision then
    for i=1,2 do if hit(x,y,option(i)) then return tostring(i) end end
    return key
  end
  if not s.working and hit(x,y,279,315,206,40) then
    if s.practice and s.level>=3 and x>=382 then return "b" end
    return "j"
  end
  if s.working and s.level==4 then
    local dir=({left="1",up="2",down="3",right="4"})[key]
    if dir then return dir end
  end
  if not x then return key end
  if s.working and s.level==6 then
    for i,p in ipairs(points) do
      if hit(x,y,p[1]-25,p[2]-25,50,50) then return tostring(i) end
    end
  elseif s.working and s.level==4 and hit(x,y,30,59,245,148) then
    local px,py=coords(s.route[#s.route])
    for i,d in ipairs({{-49,0},{0,-37},{0,37},{49,0}}) do
      if hit(x,y,px+d[1]-23,py+d[2]-17,46,34) then return tostring(i) end
    end
  end
  if hit(x,y,12,315,261,40) then return "return" end
  if hit(x,y,491,315,137,40) then return "h" end
  if s.working and hit(x,y,279,315,206,40) then return "r" end
  for i=1,s.working and #choices(s) or 3 do
    if hit(x,y,control(s,i)) then return tostring(i) end
    if not s.working and hit(x,y,382,81+(i-1)*61,246,59) then return tostring(i) end
  end
end
function watch.buttons(ui,s)
  box(0,311,640,49,ink)
  if s.logOpen then
    box(12,315,616,40,gold,5)
    text("일지 덮기    Enter  /  L",320,335,ink,16)
    return
  end
  if s.callOpen then
    text(s.case.story,225,335,paper,15,420)
    box(444,315,184,40,gold,5)
    text(s.working and "조작 계속   Enter" or "조사하기   Enter",536,335,ink,16)
    return
  end
  if s.decision then
    text("1 또는 2로 결정   ·   선택한 경로는 다음 장에 반영됩니다",320,335,soft,15)
    return
  end
  box(12,315,261,40,gold,5)
  text((s.working and "조사로 돌아가기" or s.case.task).."    Enter",142,335,ink,16)
  if s.working then
    box(279,315,206,40,raised,5)
    text("장치 초기화   R",382,335,paper)
  elseif s.practice and s.level>=3 then
    box(279,315,98,40,raised,5)
    text("무전 J",328,335,paper)
    box(382,315,103,40,raised,5)
    text("경로 변경 B",433,335,mint)
  else
    box(279,315,206,40,raised,5)
    text("무전 다시 보기   J",382,335,soft)
  end
  box(491,315,137,40,raised,5)
  text("도움   H",559,335,paper)
end

local function dial(x,y,r,minutes)
  disk(x,y,r+3,brass)
  disk(x,y,r,paper)
  for i=0,11 do disk(x+math.cos(i*math.pi/6)*(r-4),y+math.sin(i*math.pi/6)*(r-4),1,ink) end
  local a=minutes*math.pi/30
  local b=minutes*math.pi/360
  line(ink,2,x,y,x+math.sin(a)*r*0.78,y-math.cos(a)*r*0.78)
  line(brass,3,x,y,x+math.sin(b)*r*0.56,y-math.cos(b)*r*0.56)
  disk(x,y,2,ink)
end
local function desk(s,ui)
  g.push("all")
  g.setScissor(12,48,364,219)
  g.translate(12,48)
  harbor(364,151,s.clock,s.level)
  box(0,144,364,75,{0.23,0.16,0.15})
  box(0,144,364,5,brass)
  for j=1,4 do box(0,144+j*17,364,2,{0.17,0.11,0.11}) end
  g.pop()
  for i,label in ipairs(s.case.labels) do
    local x,y=watch.spot(i)
    local color=s.seen[i] and mint or gold
    disk(x,y,29,ink)
    disk(x,y,27,raised)
    if i==3 then ui.prop(x,y,44)
    elseif s.level==1 and i==1 then ui.sprite(x,y,45)
    elseif s.level==1 then
      box(x-12,y-14,24,31,brass,4)
      box(x-9,y-18,12,5,gold)
      box(x-11,y-6,22,14,paper)
      disk(x,y,4,sea)
    elseif s.level==3 and i==1 or s.level==4 and i==2 then dial(x,y,18,700)
    elseif (s.level==2 or s.level==5 or s.level==6) and i==2 then
      box(x-18,y-11,36,27,ink,4)
      line(paper,2,x+10,y-12,x+17,y-21)
      for k=1,4 do box(x-15,y-8+k*4,15,2,soft) end
      disk(x+9,y+2,6,gold)
    else
      box(x-15,y-17,30,34,paper,2)
      for k=1,4 do box(x-11,y-15+k*5,k==4 and 13 or 21,2,brass) end
      box(x+4,y+7,7,6,brass)
    end
    box(x-54,216,108,36,s.seen[i] and sea or ink,5)
    text(i.."  "..label,x,234,color,14,101)
  end
end
local function notes(s,ready)
  box(382,48,246,219,navy,5)
  text("조사 수첩",395,65,gold,15,95,true)
  text(ready and "조작 가능" or "핵심 기록 필요",559,65,ready and mint or soft,14)
  for i,label in ipairs(s.case.labels) do
    local y=81+(i-1)*61
    box(388,y,234,59,ink,4)
    text(i.."  "..label,396,y+13,s.seen[i] and mint or gold,13,210,true)
    if s.seen[i] then
      g.setColor(paper)
      g.printf(s.case.evidence[i],fonts[13],396,y+21,220)
    else
      text(i==3 and (s.journal[s.level] and "수집 완료 · 다시 읽기" or "내가 쓴 옛 일지") or "미조사",396,y+37,soft,14,212,true)
    end
  end
end

function watch.journal(s,cases)
  box(12,48,616,262,navy,5)
  text("내가 쓴 옛 근무 일지",30,69,gold,17,230,true)
  text("각 장에서 3번을 읽고 장을 마치면 저장돼요.",459,69,soft,14,305)
  for i,c in ipairs(cases) do
    local y=90+(i-1)*36
    local seen=s.journal[i] or (i==s.level and s.seen[3])
    box(23,y,594,33,ink,3)
    text(i,44,y+16,seen and gold or soft)
    text(seen and c.evidence[3] or i.."장에서 아직 찾지 못한 기록",67,y+16,seen and paper or raised,15,540,true)
  end
end

local function repair(s,ui)
  if #s.input==3 and s.outcome then ui.motion(242,115,92) end
  ui.sprite(194,113,83)
  for i=1,3 do
    local x=30+(i-1)*112
    box(x,168,104,34,raised,4)
    text(s.case.actions[s.input[i]] or i.."단계",x+52,185,s.input[i] and mint or soft)
  end
end
local function pulses(seq,y,active)
  for j=1,5 do
    local x=114+52*(j-1)
    box(x-23,y-20,46,40,active==j and sea or ink,4)
    if seq[j]==1 then disk(x,y,5,gold)
    elseif seq[j]==2 then box(x-15,y-3,30,6,gold,2) end
  end
end
local function radio(s)
  local tick=s.clock%3.6
  local j=math.floor(tick/0.6)+1
  local on=j<=5 and tick%0.6<(s.case.signal[j]==1 and 0.14 or 0.45)
  disk(60,88,12,on and gold or ink)
  text("수신",60,116,soft)
  pulses(s.case.signal,103,on and j or 0)
  text("답신",60,169,mint)
  pulses(s.input,169)
end
local function digital(n) return string.format("%02d:%02d",math.floor(n/60),n%60) end
local function clock(s)
  dial(107,135,58,s.minutes)
  text("엔진을 끈 시각   "..digital(s.case.logged),265,95,soft,14)
  text("암초 도달 시각",265,134,mint,14)
  text(digital(s.minutes),265,166,paper,29)
end
local function chart(s)
  local c=s.case
  for i=1,20 do
    local x,y=coords(i)
    box(x-23,y-17,46,34,sea,3)
    if c.reefs[i] then
      g.setColor(red)
      g.polygon("fill",x-13,y+8,x-3,y-9,x+2,y-1,x+7,y-6,x+13,y+8)
    elseif i==c.buoy then disk(x,y,10,mint) disk(x,y,5,sea)
    elseif i==c.port then line(paper,2,x-6,y+11,x-6,y-11) box(x-6,y-11,16,11,gold) end
  end
  for i=2,#s.route do
    local x,y=coords(s.route[i-1])
    line(gold,3,x,y,coords(s.route[i]))
  end
  local x,y=coords(s.route[#s.route])
  boat(x,y+4,paper)
  text("남은 연료",320,84,soft,14)
  text(c.fuel+1-#s.route,320,114,gold,28)
  local visited=false
  for _,pos in ipairs(s.route) do if pos==c.buoy then visited=true end end
  text(visited and "부표 통과" or "부표",320,154,mint,14)
  text("→ 깃발",320,180,paper,14)
end
local function testimony(s)
  text(s.claim and "반박할 증거 선택" or "잘못된 무전 선택",194,65,gold)
  if s.claim then text(s.case.claims[s.claim],194,87,paper,14) end
end
local function mirrors(s)
  local dirs={{0,-1},{1,0},{0,1},{-1,0}}
  line(raised,3,30,183,93,183,93,99,286,99,286,184)
  line(raised,3,286,99,286,62)
  line(gold,4,30,183,93,183)
  disk(30,183,8,gold)
  if s.beam>=1 then line(gold,4,93,183,93,99) end
  if s.beam>=2 then line(gold,4,93,99,286,99) end
  if s.beam>=2 and s.turns[3]==3 then line(gold,4,286,99,286,184)
  elseif s.beam>=2 and s.turns[3]==4 then line(gold,4,286,99,286,62) end
  for i,p in ipairs(points) do
    local x,y=p[1],p[2]
    disk(x,y,23,raised)
    disk(x,y,20,ink)
    for n=0,1 do
      local d=dirs[(s.turns[i]+n-1)%4+1]
      line(i<=s.beam and gold or mint,6,x,y,x+d[1]*23,y+d[2]*23)
    end
    text(i,x+(i==2 and -39 or 39),y,paper,16)
  end
  disk(286,62,6,math.sin(s.clock*5)>0 and mint or raised)
  text("북쪽 만복",236,62,s.rescue==2 and gold or soft,13)
  boat(286,185,paper)
  text("남쪽 해진",227,186,s.rescue==1 and gold or soft,13)
end
local devices={repair,radio,clock,chart,testimony,mirrors}
local function decision(s,ui)
  box(12,48,616,262,navy,5)
  portrait("daughter",36,56,s.clock)
  text(s.decision.question,100,82,paper,18,504,true)
  for i=1,2 do
    local x,y,w,h=option(i)
    local color=i==1 and gold or mint
    box(x,y,w,h,raised,6)
    box(x+15,y+16,41,41,ink,5)
    text(i,x+35,y+36,color,20)
    text(s.decision[i][1],x+74,y+21,color,17,480,true)
    text(s.decision[i][2],x+74,y+49,paper,15,480,true)
  end
end
function watch.draw(s,ui,ready)
  g.push("all")
  if s.callOpen then call(s) g.pop() return end
  if s.decision then decision(s,ui) g.pop() return end
  if s.working then
    box(12,48,364,219,navy,5)
    devices[s.level](s,ui)
    for i,label in ipairs(choices(s)) do
      local x,y,w,h=button(s,i)
      box(x,y,w,h,raised,5)
      text(i,x+14,y+h/2,gold,14)
      text(label,x+w/2+8,y+h/2,paper,15,w-32)
    end
  else desk(s,ui) end
  notes(s,ready)
  box(12,271,616,38,navy,4)
  text(s.message,320,290,paper,16,594)
  g.pop()
end
return watch
