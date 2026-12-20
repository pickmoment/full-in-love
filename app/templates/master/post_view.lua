-- 심해 우체국 · 해저 우편선의 황동 계기판
local art=require("post_art")
local fx=require("post_fx")
local dark={.028,.067,.132}
local ink={.052,.118,.19}
local blue={.095,.22,.31}
local jade={.037,.36,.36}
local red={.46,.16,.22}
local brass={.49,.275,.115}
local white={.98,.974,.91}
local sky={.69,.85,.93}
local mint={.44,1,.86}
local gold={1,.823,.436}
local coral={1,.58,.54}
local lilac={.85,.74,1}
local function tint(c,a) love.graphics.setColor(c[1],c[2],c[3],a or 1) end
local function box(x,y,w,h,c,border,a)
  local g=love.graphics
  tint(c,a)
  g.rectangle("fill",x,y,w,h,7,7)
  if border then
    tint(border,.85)
    g.rectangle("line",x+.5,y+.5,w-1,h-1,7,7)
  end
end
local function text(ui,t,x,y,w,size,c,align)
  ui.text(t,x,y,w,align or "center",size or 15,c or white)
end
local function button(ui,str,x,y,w,h,c,edge,fg,size)
  box(x,y,w,h,c,edge)
  size=size or 15
  text(ui,str,x+5,y+math.floor((h-1.43*size)/2),w-10,size,fg)
end
local function glow(x,y,w,h,t)
  local g=love.graphics
  g.push("all")
  tint(gold,.85+.15*math.cos(t*6))
  g.setLineWidth(3)
  g.rectangle("line",x,y,w,h,7,7)
  g.pop()
end
local function bar(x,y,w,n,total,c)
  tint(blue)
  love.graphics.rectangle("fill",x,y,w,5,2,2)
  tint(c)
  love.graphics.rectangle("fill",x,y,math.min(1,n/math.max(1,total))*w,5,2,2)
end
local kits={"종지기","갑각 기사","항해사"}
local benefits={"연결마다 공격 +3","매 턴 방어 +3","조정 1회 추가"}
local styles={"작살과 메아리로 연쇄 공격","갑판과 독니로 버티기","만능과 한 칸 조정으로 연결"}
local lessons={
  "1번 작살을 눌러 고정하세요. 다시 돌려도 남아요.",
  "R로 나머지 세 릴을 다시 돌리세요.",
  "3번 릴 위쪽 작살을 누르거나 ↑로 한 칸 당기세요.",
  "네 작살이 이어졌어요. Space로 왼쪽부터 발동하세요.",
  "1번 작살을 사세요. 같은 인장이 만나 위력이 합쳐져요.",
}
local manual={
  {"고정과 재회전","남길 가운데 인장을 누른 뒤 R로 나머지를 돌려요. 매 턴 기본 2회예요."},
  {"한 칸 조정","위아래 인장을 터치하거나 ← →로 릴을 고르고 ↑ ↓로 한 칸 당겨요."},
  {"왼쪽부터 발동","같은 종류가 이어지면 1·2·3·4배예요. 만능은 양옆과 연결돼요."},
  {"피해와 반격","관통과 독은 장갑을 뚫어요. 적이 쓰러지면 반격을 받지 않아요."},
  {"교체와 융합","같은 인장을 합쳐요. 앞 칸과 연결되면 융합 한 번마다 관통 +2."},
  {"위험 항로","V로 위험을 감수하면 승리 시 추가 보상과 다음 부두의 희귀 상품을 얻어요."},
}

return function(game,enemies,actions,relics,colors,effects,icon)
  local view={}
  -- 진행 중인 수업의 미완성 함수가 설명과 다른 수치를 표시하지 않도록 연습 예시를 분리합니다.
  function view.forecast(s)
    if not s.lesson then return game.preview(s) end
    local four=s.lesson==4
    local attack=four and 69 or s.lesson==3 and 27 or 6
    local p={attack=attack,dealt=attack,taken=0,hp=68,guard=four and 0 or 7,slow=0,pierce=0,recover=0,
      venom=0,gold=s.lesson<3 and 2 or 0,links=four and 3 or s.lesson==3 and 1 or 0,lethal=four,line={}}
    for i=1,4 do
      local mult=four and i or s.lesson==3 and i==2 and 2 or 1
      p.line[i]={mult=mult,power=game.at(s,i,0).power*mult}
    end
    return p
  end
  local function drawBook(s,ui)
    local page=s.guide==true and 1 or s.guide
    box(4,4,632,352,dark,sky,.96)
    text(ui,({"인장 도감","유물 도감","잠수 안내서"})[page].."    "..page.." / 3",20,12,494,21,gold,"left")
    button(ui,"I   닫기",530,9,100,36,blue)
    if page==1 then
      for i,item in ipairs(effects) do
        local x,y=11+(i-1)%2*314,53+math.floor((i-1)/2)*39
        box(x,y,304,35,colors[item[1]])
        icon(item[1],x+7,y+4,27)
        text(ui,item[2],x+40,y+6,59,15,white,"left")
        text(ui,item[3],x+102,y+7,196,14,white,"left")
      end
    elseif page==2 then
      for i,r in ipairs(relics) do
        local y=53+(i-1)*39
        local got=s.relic[i]
        box(12,y,616,35,got and jade or ink)
        text(ui,got and "장착" or "미보유",18,y+6,85,15,got and gold or sky)
        text(ui,r[1],107,y+6,147,15,white,"left")
        text(ui,r[2],257,y+6,350,15,sky,"left")
      end
    else
      for i,row in ipairs(manual) do
        local y=52+(i-1)*39
        box(12,y,616,35,ink)
        text(ui,row[1],17,y+7,113,14,mint)
        text(ui,row[2],140,y+7,476,14,white,"left")
      end
    end
    button(ui,"←   이전",10,305,130,43,blue)
    button(ui,"G   첫 배달 연습",178,305,284,43,jade,mint)
    button(ui,"다음   →",500,305,130,43,blue)
  end
  local function kit(s,ui)
    box(20,10,600,62,dark,nil,.79)
    text(ui,"잠수 장비 선택",23,12,594,23,gold)
    text(ui,"장비마다 시작 릴과 유물이 달라요. 1~3 또는 터치로 선택하세요.",23,48,594,14,sky)
    for i=1,3 do
      local x=21+(i-1)*201
      local color=({gold,mint,lilac})[i]
      box(x,82,196,190,ink,color,.91)
      art.hero(i,x+98,134,98,s.time)
      text(ui,i.."    "..kits[i],x+6,181,184,19,color)
      text(ui,benefits[i],x+6,213,184,15,white)
      text(ui,styles[i],x+6,240,184,13,sky)
    end
    button(ui,"G    첫 배달 연습",65,297,240,45,brass,gold)
    button(ui,"I    인장과 규칙",335,297,240,45,blue,sky)
  end
  local function tutorial(s,ui)
    box(4,3,632,40,dark)
    text(ui,"연습 "..s.lesson.."/6",8,11,80,15,gold)
    text(ui,lessons[s.lesson],94,11,440,15,white,"left")
    button(ui,"G   닫기",546,6,86,32,blue)
  end
  local function shop(s,ui)
    if s.lesson then tutorial(s,ui)
    else
      box(5,3,630,40,dark,nil,.9)
      text(ui,"수리 부두    /    "..s.floor.."층 돌파",17,8,246,19,gold,"left")
      text(ui,"체력 "..s.hp.."/"..s.maxHp.."     "..s.gold.."전",267,10,260,17,mint,"right")
      button(ui,"I   도감",545,6,86,32,blue)
    end
    for i=1,4 do
      local on=s.selected==i
      button(ui,i.."번 릴",6+(i-1)*160,47,148,34,on and jade or ink,on and mint or nil,on and mint or sky)
    end
    local current=s.reels[s.selected][s.slot]
    for i,r in ipairs(s.reels[s.selected]) do
      local x=5+(i-1)*640/6
      local active=s.slot==i
      box(x,86,97,38,active and brass or dark,active and gold or nil)
      icon(r.tag,x+4,94,22)
      text(ui,r.name.." "..r.power,x+29,95,64,13,active and gold or sky)
    end
    for i=1,3 do
      local row=s.stock[i]
      local x=6+(i-1)*640/3
      if row then
        local cost=game.price(row.cost,s.floor)
        local fuse=current.id==row.id
        local rare=game.rarity(row)
        local base=rare=="희귀" and gold or rare=="고급" and lilac or sky
        box(x,131,201,63,ink,fuse and mint or base,.97)
        icon(row.tag,x+9,145,35)
        text(ui,i.."   "..row.name.."  "..row.power,x+51,137,96,15,white,"left")
        text(ui,cost.."전",x+148,137,44,15,cost>s.gold and coral or gold,"right")
        text(ui,fuse and "융합 → 위력 "..(row.power+current.power) or rare.."  ·  "..current.name.." 교체",x+51,165,139,14,fuse and mint or base,"left")
      else button(ui,"판매 종료",x,131,201,63,ink,nil,sky) end
    end
    if s.lesson then
      glow(6,131,201,63,s.time)
      box(6,200,628,151,dark,nil,.95)
      text(ui,"2번 릴의 첫 칸에 작살 6이 있어요.",14,214,612,18,gold)
      text(ui,"같은 인장을 구입하면 기존 위력에 새 위력이 더해져요.",14,253,612,16)
      text(ui,"금색 테두리의 1번 상품을 터치하거나 숫자 1을 누르세요.",14,296,612,15,mint)
      return
    end
    local rel=s.artifact and relics[s.artifact]
    box(6,200,302,45,blue)
    text(ui,rel and "A   "..rel[1].."    10전" or "장착 완료",9,201,296,15,gold)
    text(ui,rel and rel[2] or "이 부두에 남은 유물이 없어요.",10,223,294,13,sky)
    button(ui,"H   체력 +15  /  5전",315,200,155,45,blue,nil,white,14)
    button(ui,"R   갱신  2전",477,200,157,45,blue,nil,white,15)
    box(6,250,628,37,dark,nil,.92)
    text(ui,s.note or "",14,257,612,15,mint)
    box(6,293,402,59,s.risk and red or ink,s.risk and coral or sky)
    text(ui,"V   "..(s.risk and "위험 항로 선택됨" or "위험 항로").."    /    "..game.route(s),13,297,388,15,s.risk and gold or white)
    text(ui,"돌파 시 +12전"..(s.floor<8 and "  ·  다음 부두에 희귀 인장" or "  ·  마지막 배달"),13,323,388,14,sky)
    button(ui,"Enter   "..(s.floor+1).."층 "..(s.risk and "위험" or "일반").." 항로",415,293,219,59,s.risk and red or jade,s.risk and coral or mint,white,16)
  end
  -- 회전 중에는 릴에 들어 있는 인장만 원통을 따라 이동시킵니다.
  -- 표시는 남은 시간으로만 계산하므로 회전 연출이 난수 순서를 바꾸지 않습니다.
  local function reel(s,ui,i,p)
    local x=6+(i-1)*160
    local fixed=s.lock[i] or s.seal==i
    local remaining=s.rolling and s.rolling[i]
    local focus=s.selected==i
    local stroke=fixed and gold or focus and mint or blue
    box(x,105,148,128,dark,stroke,.98)
    if remaining then
      local d=remaining*remaining*19+remaining*2.4
      local k=math.floor(d)
      for j=-2,1 do
        local y=166+(j+d-k)*45
        if y>=119 and y<=218 then
          local r=game.at(s,i,j-k)
          local size=math.max(16,42-math.abs(166-y)*.5)
          local q=math.min(1,math.min(232-y,y-106)/18)
          size=size*q
          icon(r.tag,x+74-size/2,y-size/2,size)
        end
      end
      tint(sky,.27)
      love.graphics.rectangle("fill",x+6,133,136,1)
      love.graphics.rectangle("fill",x+6,199,136,1)
      return
    end
    for _,dir in ipairs({-1,1}) do
      local v=game.at(s,i,dir)
      local y=dir==-1 and 106 or 202
      local c=fixed and {.46,.52,.62} or sky
      text(ui,dir==-1 and "↑" or "↓",x+4,y+3,22,14,c)
      icon(v.tag,x+26,y+4,20)
      text(ui,v.name.." "..v.power,x+50,y+3,91,14,c,"left")
    end
    local row=game.at(s,i,0)
    local unit=p.line[i]
    local mult=unit.mult
    local hot=s.cascade and i<=s.cascade.count
    local co=colors[row.tag] or colors.blade
    box(x+4,133,140,68,co,hot and gold or nil)
    box(x+8,137,47,59,dark,nil,.46)
    icon(row.tag,x+11,146,41)
    text(ui,row.name.." "..row.power,x+57,135,83,16)
    if (row.level or 0)>0 then
      button(ui,"+"..row.level,x+19,180,26,16,brass,nil,gold,11)
    end
    local state=i==s.seal and "봉인" or fixed and "고정" or "고정하기"
    text(ui,i.."  "..state,x+56,174,85,13,fixed and gold or white)
    if mult>1 then
      button(ui,"×"..mult,x+65,156,64,20,brass,nil,gold,14)
      tint(gold)
      love.graphics.polygon("fill",x-8,158,x+2,167,x-8,176)
    else
      text(ui,row.tag=="echo" and "복사" or "×1",x+57,156,84,13,sky)
    end
    if fixed or s.lesson==1 and i==1 then glow(x+3,132,142,70,s.time) end
    if s.lesson==3 and i==3 then glow(x+2,105,144,27,s.time) end
  end
  local function fight(s,ui)
    local p=view.forecast(s)
    if s.lesson then
      tutorial(s,ui)
      box(6,48,628,51,ink,nil,.93)
      local hint=({"가운데 네 칸이 발동해요. 작살은 공격, 갑판은 방어예요.",
        "금색 테두리는 고정된 릴이에요. 재회전은 기본 두 번이에요.",
        "위아래 인장을 눌러 가운데로 옮겨요. 기본 한 번만 쓸 수 있어요.",
        "작살 6 × (1 + 2 + 3 + 4)  +  종지기 보너스 9  =  공격 69"})[s.lesson]
      text(ui,hint,15,61,610,16,gold)
    else
      box(5,4,630,69,dark,nil,.84)
      art.hero(s.kit,46,39,72,s.time)
      art.enemy(s.floor,594,39,s.floor%3==0 and 79 or 70,s.time)
      text(ui,kits[s.kit].."   "..s.hp.."/"..s.maxHp,87,6,158,16,white,"left")
      bar(87,32,150,s.hp,s.maxHp,mint)
      text(ui,s.gold.."전   ·   독 "..s.toxin.."   ·   조정 "..s.shifts,87,43,155,14,sky,"left")
      box(246,9,148,57,s.risk and red or blue,nil,.87)
      text(ui,s.floor.." / 9층   ·   "..s.turn.."턴",251,12,138,15,gold)
      local intent=actions[p.action].." "..p.hit
      if p.action=="shell" then intent="장갑 +"..p.armor
      elseif p.action=="poison" then intent="독침 "..p.hit.." + 독 "..p.poison
      elseif p.action=="seal" then intent="타격 "..p.hit..(p.seal>0 and " · "..p.seal.."번 봉인" or "") end
      text(ui,s.rolling and "회전 중" or p.lethal and "반격 없음" or intent,250,38,140,15,p.lethal and mint or white)
      text(ui,enemies[s.floor][1].."   "..s.enemy.."/"..s.maximum,398,6,155,16,white,"right")
      bar(403,32,150,s.enemy,s.maximum,coral)
      text(ui,"장갑 "..s.armor.."   ·   독 "..s.venom,398,43,155,14,sky,"right")
      local hint="가운데를 눌러 고정하고, 위아래 인장으로 한 칸 조정하세요."
      if p.resonance>0 then hint="석회 외투와 고래 종이 함께 울려 관통 +3" end
      if p.charge>0 then hint="마지막 축전 "..p.charge.."은 다음 인장이 없어 사라져요." end
      if s.notice then hint=s.note end
      if p.warning then hint=p.warning end
      if p.lethal then hint="이번 발동으로 적을 쓰러뜨려요. 반격은 없어요." end
      if s.notice and s.notice>1.4 then hint=s.note end
      if s.cascade and s.cascade.count>0 then
        local i=s.cascade.count
        local row=game.at(s,i,0)
        local info=p.line[i]
        hint=s.cascade.struck and (p.links==3 and "네 칸 연쇄!   " or "").."적에게 "..p.dealt.." 피해" or i.."번  "..row.name.."    ×"..info.mult.."    위력 "..info.power
      end
      if s.rolling and not s.cascade then hint=s.notice and s.note or "인장을 뽑고 있어요." end
      box(6,76,628,25,dark,nil,.83)
      text(ui,hint,12,77,616,14,(p.warning or s.cascade) and gold or sky)
    end
    for i=1,4 do reel(s,ui,i,p) end
    box(6,238,628,56,dark,nil,.96)
    if s.rolling then
      text(ui,"릴이 멈추면 예상 피해와 연결 배수가 표시됩니다.",12,253,616,16,sky)
    else
      text(ui,"적 피해  "..p.dealt,12,240,138,17,gold)
      text(ui,"받는 피해  "..p.taken,152,240,154,17,p.taken>0 and coral or mint)
      text(ui,"내 체력  "..s.hp.." → "..p.hp,306,240,190,17,p.hp<=0 and coral or white)
      text(ui,"연결 "..p.links.."회",497,240,125,17,p.links>0 and gold or sky)
      local info="공격 "..p.attack.."    관통 "..p.pierce.."    방어 "..p.guard.."    둔화 "..p.slow.."    회복 "..p.recover.."    독 +"..p.venom.."    동전 +"..p.gold
      text(ui,info,12,269,616,14,sky)
    end
    button(ui,"R   재회전  "..s.spins,8,300,196,52,jade,mint,white,17)
    button(ui,"I   도감·규칙",213,300,155,52,blue,sky,white,16)
    local active=s.cascade
    local call=active and "Space   연출 넘기기" or p.lethal and not s.rolling and "Space   마무리" or "Space   발동"
    button(ui,call,377,300,255,52,brass,gold,gold,18)
    if s.lesson then
      if s.lesson==2 then button(ui,"고정한 첫 칸만 남기고 새로 뽑아요.",213,300,419,52,ink,nil,sky,15)
      elseif s.lesson==4 then button(ui,"연결 3회   ·   작살 네 개",8,300,360,52,ink,nil,sky)
      else
        local tag=s.lesson==1 and "첫 번째 릴의 가운데 작살을 눌러 보세요." or "세 번째 릴 위쪽의 작살을 눌러 보세요."
        button(ui,tag,8,300,624,52,ink,nil,sky,16)
      end
    end
    if s.lesson==2 then glow(8,300,196,52,s.time)
    elseif s.lesson==4 then glow(377,300,255,52,s.time) end
  end
  function view.draw(s,ui)
    art.background(s.floor,s.time)
    if s.guide then drawBook(s,ui) return end
    if s.lesson==6 then
      box(37,21,566,315,dark,mint,.95)
      text(ui,"첫 배달 준비 완료",47,38,546,25,gold)
      for i=1,3 do
        local x=125+(i-1)*152
        icon("blade",x+10,87,60)
        text(ui,"작살 "..(i==3 and 12 or 6),x,153,80,16,i==3 and gold or white)
        if i~=3 then text(ui,i==1 and "+" or "=",x+86,100,62,22,mint) end
      end
      text(ui,"융합한 작살이 앞 인장과 연결되면 관통 피해 2를 더해요.",44,194,552,16,mint)
      text(ui,"실전에서는 I로 도감을 열고 ← →로 유물과 규칙을 확인하세요.",44,225,552,15,sky)
      button(ui,"Enter    연습 마치기",144,270,352,49,jade,mint,white,17)
    elseif s.phase=="kit" then kit(s,ui)
    elseif s.phase=="shop" then shop(s,ui)
    else fight(s,ui) end
    fx.draw(s,ui)
  end
  function view.title(ui,edition,time,best,muted,resume,warning)
    art.background(2,time)
    box(20,15,600,164,dark,nil,.7)
    text(ui,"최고 기록   "..best.."     /     소리 "..(muted and "꺼짐" or "켜짐"),43,26,326,14,sky,"left")
    text(ui,edition.title,40,49,335,38,gold,"left")
    text(ui,"네 릴의 인장을 이어 심해로 잠수하세요.",43,110,332,16,white,"left")
    text(ui,"9층의 우편선에서 편지를 되찾으세요.",43,139,327,16,mint,"left")
    art.enemy(9,519,102,173,time)
    art.hero(1,404,103,110,time)
    button(ui,"G    처음이라면  ·  첫 배달 연습",72,193,496,50,brass,gold,gold,18)
    button(ui,"Enter    새 배달",72,257,resume and 239 or 496,47,jade,mint,white,18)
    if resume then button(ui,"C    이어하기",330,257,238,47,blue,sky,white,18) end
    box(58,316,524,35,dark,nil,.85)
    text(ui,warning or "I   도감과 규칙      P   멈춤·저장      T   제목으로      M   소리",65,323,510,14,sky)
  end
  function view.result(s,ui,time,best)
    local won=s.outcome=="win"
    art.background(s.floor,time)
    box(31,20,578,320,dark,won and gold or coral,.9)
    text(ui,s.ending or "배달 기록",48,35,544,22,won and gold or coral)
    if won then
      ui.prop(387,133+math.sin(time*2)*4,133)
      ui.sprite(247,131,108)
    else
      art.hero(s.kit,320,126,110,time)
    end
    text(ui,"돌파 "..s.cleared.."층    ·    연결 "..s.links.."회    ·    "..s.gold.."전",55,189,530,16,sky)
    text(ui,"이번 기록  "..game.total(s).."      최고 기록  "..best,55,219,530,19,gold)
    button(ui,"Enter    다시 출발",72,257,496,47,jade,mint,white,18)
    text(ui,"T    제목으로",73,310,494,14,sky)
  end
  return view
end
