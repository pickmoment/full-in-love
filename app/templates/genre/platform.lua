-- 정거장과 레인, 입력 패드가 같은 좌표와 색을 사용해요.
local stage={}
local stops=require("score").stops
local g=love.graphics
local keys={"D","F","J","K"}
local pink={1,0.45,0.66}
local violet={0.73,0.59,1}
local mint={0.29,0.95,0.82}
local gold={1,0.79,0.37}
local colors={pink,violet,mint,gold}
local ink={0.045,0.06,0.13}
local panel={0.10,0.13,0.24}
local soft={0.72,0.79,0.93}
local white={0.96,0.98,1}
local small,large
local function box(x,y,w,h,c,r)
  g.setColor(c)
  g.rectangle("fill",x,y,w,h,r or 3)
end
local function text(value,x,y,c,size)
  if not small then
    small=g.newFont("assets/ko.ttf",13)
    large=g.newFont("assets/ko.ttf",24)
  end
  local f=size=="small" and small or size=="large" and large or g.getFont()
  g.setColor(c)
  local str=tostring(value)
  g.print(str,f,math.floor(x-f:getWidth(str)/2),math.floor(y-f:getHeight()/2))
end
local function shade(c,a)
  return {c[1],c[2],c[3],a}
end
local function city(x,y,w,h,t)
  box(x,y,w,h,{0.14,0.12,0.29},0)
  for i=1,32 do
    box(x+(i*43)%(w-2),y+(i*i*19)%(h-2),2,2,soft,0)
  end
  for i=0,math.floor(w/15)-1 do
    local px=x+i*15
    local height=15+(i*i*7)%math.floor(h/2)
    box(px,y+h-height,16,height,ink,0)
    for row=1,math.floor(height/7) do
      if (i+row)%3~=1 then box(px+4,y+h-row*7,6,2,shade(gold,0.64),0) end
    end
  end
  box(x,y+h-5,w,5,{0.32,0.35,0.56},0)
  local offset=math.floor(t*48)%(w+100)
  for i=0,2 do
    local px=x-100+offset+i*33
    if px>=x and px+31<x+w then
      box(px,y+h-21,31,15,soft,2)
      box(px,y+h-11,31,3,mint,0)
      for j=0,2 do box(px+3+j*9,y+h-18,6,5,ink,1) end
    end
  end
end
local function sound(muted)
  box(547,6,81,33,panel)
  text(muted and "무음 M" or "소리 M",587,22,muted and pink or white)
end

local function tile(i)
  return 14+(i-1)%2*118,154+math.floor((i-1)/2)*54
end

function stage.practiceAt(key,x,y)
  for i=1,#stops do
    local left,top=tile(i)
    if key==tostring(i) or (x and x>=left and x<left+111 and y>=top and y<top+49) then return i end
  end
end

function stage.titleScreen(ui,edition,best,muted,clock,titleFont,fitted)
  g.push("all")
  box(0,0,640,360,ink,0)
  city(0,0,640,129,clock)
  box(142,19,356,82,ink,8)
  text("리듬 급행    /    6개 역    ·    48마디",320,35,mint,"small")
  g.setFont(titleFont)
  fitted(edition.title,150,48,340)
  g.pop()
  g.push("all")
  sound(muted)
  text("자유 연습    ·    숫자 1~6",126,138,gold,"small")
  local labels={"두 패드","엇박","네 패드","긴 음","동시 입력","종합 연주"}
  for i,stop in ipairs(stops) do
    local x,y=tile(i)
    box(x,y,111,49,panel)
    text(i.."  "..stop.name,x+55,y+13,white,"small")
    text(labels[i],x+55,y+34,i<=3 and mint or gold,"small")
  end
  text("D   F   J   K    ·    네 박을 듣고 출발하세요.",420,149,white)
  text("긴 음은 끝까지 유지  ·  연결음은 두 키를 함께",420,177,soft,"small")
  box(254,201,334,39,mint)
  text("처음부터   ·   Enter / 터치",421,220,ink)
  if best>0 then
    box(254,248,334,39,panel)
    text(math.min(6,best+1).."번째 역 이어하기    C",421,267,white)
  else
    text("터치로는 연결음 한쪽만 눌러도 돼요.",421,265,soft,"small")
    text("정확도 70% 이상이면 다음 역으로",421,287,gold,"small")
  end
  fitted(edition.creator.."  ·  "..edition.version,16,324,608)
  g.pop()
end

function stage.header(s,muted,paused)
  box(0,0,640,45,ink,0)
  box(12,6,59,33,panel)
  text(s.practice and "연습" or s.level.." / 6",41,22,mint)
  text(s.stop.name,126,22,white)
  text(s.stop.hint,270,22,soft,"small")
  text(math.floor(60/s.beat+0.5).." BPM",404,22,gold,"small")
  box(456,6,84,33,panel)
  text(paused and "계속 P" or "정지 P",498,22,white)
  sound(muted)
end

function stage.x(lane) return 188+(lane-1)*88 end
function stage.pad(x,y)
  if x and x>=144 and x<496 and y>=218 and y<=359 then return math.floor((x-144)/88)+1 end
end
function stage.adjustment(key,x,y)
  if key=="up" then return 1 end
  if key=="down" then return -1 end
  if x and x>=509 and x<=622 and y>=260 and y<=303 then return x<565 and -1 or 1 end
end

local function drawNote(n,time,noteY,ui,held)
  local x=stage.x(n.lane)
  local y=held and 246 or noteY(n.at,time)
  if y<42 or y>286 then return end
  local c=colors[n.lane]
  if n.hold>0 then
    local top=math.max(45,math.min(y,noteY(n.at+n.hold,time)))
    box(x-15,top,30,math.max(1,y-top),shade(c,0.55))
    box(x-15,top,30,5,c)
    box(x-2,top,4,math.max(1,y-top),c)
  elseif n.pair then
    local other=n.pair[1]==n.lane and n.pair[2] or n.pair[1]
    local endX=stage.x(other)
    box(math.min(x,endX)+31,y-2,math.abs(endX-x)-62,4,gold)
  end
  box(x-33,y-8,66,19,ink,5)
  box(x-32,y-8,64,15,c,4)
  box(x-27,y-6,54,2,shade(white,0.65))
  if n.pair then text("×2",x,y-1,ink,"small")
  elseif n.hold>0 then text("HOLD",x,y-1,ink,"small")
  else ui.prop(x,y-1,22) end
end

local function lanes(s,ui,noteY,time)
  g.push("all")
  g.setScissor(144,48,352,262)
  for lane=1,4 do
    local x,c=stage.x(lane),colors[lane]
    box(x-43,48,86,262,ink,0)
    box(x-43,48,86,262,shade(c,s.level<=2 and (lane==1 or lane==4) and 0.025 or 0.1),0)
    if s.flash[lane]>0 then box(x-41,48,82,213,shade(c,s.flash[lane]*1.4),0) end
    box(x-41,243,82,6,c)
    if s.level<=2 and (lane==1 or lane==4) then
      text("–",x,282,soft)
    else
      text(keys[lane],x,282,c,"large")
    end
  end
  for i=math.floor(time/s.beat),math.floor(time/s.beat)+6 do
    local y=noteY(i*s.beat,time)
    if y>=48 and y<240 then box(144,y,352,i%4==0 and 3 or 1,shade(soft,i%4==0 and 0.45 or 0.2),0) end
  end
  for i=s.index,#s.notes do
    local n=s.notes[i]
    if not n.used then drawNote(n,time,noteY,ui,false) end
  end
  for _,n in pairs(s.holding) do drawNote(n,time,noteY,ui,true) end
  g.pop()
end

function stage.draw(s,ui,noteY,earned)
  local time=s.elapsed-s.delay/1000
  local beat=math.max(0,time/s.beat)
  local count=s.hits+s.misses
  local accuracy=count>0 and math.floor(earned*50/count) or 0
  box(12,48,126,262,panel)
  city(12,48,126,64,s.elapsed)
  if beat<4 then
    box(44,54,62,51,ink)
    text("준비",75,65,soft,"small")
    text(4-math.floor(beat),75,88,gold,"large")
  end
  text("현재 연속",75,130,soft,"small")
  text(s.combo,75,153,mint,"large")
  text("최고 "..s.best,75,181,white)
  box(19,204,112,95,ink)
  text("판정",75,218,soft,"small")
  local label=s.feedback>0 and s.message or (beat<4 and "준비" or "연주 중")
  local good=label=="정확" or label=="유지"
  text(label,75,248,good and mint or s.feedback>0 and pink or white)
  if s.lastError and s.feedback>0 then text(string.format("%+d ms",s.lastError),75,278,gold,"small") end
  lanes(s,ui,noteY,time)
  box(502,48,126,262,panel)
  text("정확도",565,67,soft,"small")
  text(count==0 and "–" or accuracy.."%",565,93,accuracy>=70 and mint or gold,"large")
  text("통과 70%",565,117,soft,"small")
  text("점수 "..earned,565,145,white)
  text("놓침 "..s.misses,565,173,pink,"small")
  box(512,193,106,1,shade(soft,0.4))
  text("지연 보정",565,209,soft,"small")
  text(s.delay.." ms",565,236,white)
  for i,v in ipairs({"-10","+10"}) do
    local x=509+(i-1)*59
    box(x,260,54,43,ink)
    text(v,x+27,281,white)
  end
end

function stage.buttons(ui,s)
  local beat=math.max(0,(s.elapsed-s.delay/1000)/s.beat)
  box(0,311,640,49,ink,0)
  text(math.min(s.bars,math.floor(beat/4)+1).." / "..s.bars.." 마디",75,334,white)
  for lane=1,4 do
    local x,c=stage.x(lane),colors[lane]
    local active=s.flash[lane]>0
    for _,n in pairs(s.holding) do if n.lane==lane then active=true end end
    box(x-41,315,82,40,active and white or c)
    ui.sprite(x-17,335,28)
    text(keys[lane],x+13,335,ink)
    local lit=(math.floor(beat)%4+1)==lane
    box(506+(lane-1)*30,332,24,7,lit and gold or panel)
  end
  ui.motion(565,322,20,beat%1)
end
return stage
