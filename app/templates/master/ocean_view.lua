-- 640×360 항해 화면. 지도·카드와 터치 판정이 같은 좌표를 사용합니다.
local art=require("ocean_art")
local fx=require("ocean_fx")
local ink={.035,.105,.163}
local deep={.045,.165,.218}
local jade={.035,.34,.325}
local berry={.39,.15,.31}
local blue={.09,.25,.32}
local mint={.48,1,.81}
local gold={1,.84,.49}
local sky={.68,.86,.91}
local pink={1,.61,.68}
local white={.96,1,.99}
local amber={.52,.30,.12}
local function inked(c,a)
  love.graphics.setColor(c[1],c[2],c[3],a or 1)
end
local function box(x,y,w,h,c,edge,a)
  local g=love.graphics
  inked(c,a)
  g.rectangle("fill",x,y,w,h,7,7)
  if edge then
    inked(edge,.83)
    g.rectangle("line",x+.5,y+.5,w-1,h-1,7,7)
  end
end
local function label(ui,str,x,y,w,size,c,align)
  ui.text(str,x,y,w,align or "center",size or 15,c or white)
end
local function button(ui,str,x,y,w,h,c,edge,color,size)
  size=size or 15
  box(x,y,w,h,c,edge)
  label(ui,str,x+4,y+math.floor((h-size*1.42)/2),w-8,size,color)
end
local function bar(x,y,w,value,total,c)
  inked(blue)
  love.graphics.rectangle("fill",x,y,w,4,2,2)
  inked(c)
  love.graphics.rectangle("fill",x,y,w*math.min(1,math.max(0,value)/math.max(1,total)),4,2,2)
end
local function inside(x,y,l,t,w,h)
  return x and x>=l and x<l+w and y>=t and y<t+h
end
local function handX(i,n) return 10+(i-1)*104+(6-n)*52 end
local function nodeXY(step,lane) return 54+(step-1)*116,104+(lane-1)*81 end
local function entryXY(i) return 12+((i-1)%2)*311,79+math.floor((i-1)/2)*60 end
local function title(c) return c.name..string.rep("+",c.level or 0) end
local function effect(c,short)
  local n=c.power
  local text={
    thorn="공격 "..n,shell="방어 "..n,venom="중독 "..n,
    wave="공격 "..n.." × 2",root="공격 "..n.." · 약화",sap="공격 "..n.." · 흡혈",
    fan="방어 "..n.." · 뽑기",rain=n.."장 뽑기",bud="꽃눈 +"..n,
    reef=n.." + 방어",bloom=n.." + 꽃눈×4",pearl="회복 "..n,
  }
  if not short then
    text.venom="중독 "..n.." · 약화된 적에게 +3"
    text.root="공격 "..n.." · 약화 2턴 · 중독된 적에게 +4"
    text.sap="공격 "..n.." · 준 피해의 절반 회복"
    text.fan="방어 "..n.." · 한 장 뽑기"
    text.reef="공격 "..n.." + 내 방어만큼 추가"
    text.bloom="공격 "..n.." + 꽃눈을 모두 써서 개당 4"
  end
  return text[c.tag] or text.thorn
end
local help={
  {"항해의 목표","세 해역에서 각각 다섯 구간을 지나 마지막 수문장을 쓰러뜨리세요.",
   "지도에서 빛나는 두 지점 중 하나를 고르세요. 다른 물길로 가면 꽃눈 +1.",
   "정예는 강하지만 유물을 줘요. 온실에서는 회복하거나 카드를 강화해요.",
   "시장에서 조개로 유물을 사거나 덱에서 자주 안 쓰는 카드를 빼 보세요.",
   "P  멈추고 저장     T  제목으로     C  이어하기     M  소리 전환"},
  {"손패와 행동력","숫자 키나 터치로 카드 한 장을 바로 써요. 비용은 오른쪽 위 숫자예요.",
   "행동력은 매 턴 3이에요. 가시·잎 조류가 번갈아 같은 색 비용을 1 낮춰요.",
   "쓴 카드는 버려요. 뽑기 효과가 있을 때만 턴 도중 새 카드가 들어와요.",
   "E로 턴을 끝내면 남은 손패도 버리고 적이 행동해요. 내 방어는 사라져요.",
   "다음 턴에 5장을 뽑아요. 손에는 최대 6장, 한 턴에 최대 12장을 써요."},
  {"피해를 줄이는 법","가운데에 지금 턴을 끝냈을 때 잃을 체력이 나와요. 방어 후 다시 보세요.",
   "중독은 적이 행동하기 전에 방어를 뚫어요. 매 턴 중독 수치가 1씩 줄어요.",
   "약화는 적의 공격을 40% 낮춰요. 흡혈은 방어를 뚫은 피해만큼 회복해요.",
   "부식은 방어와 무관하게 즉시 2, 다음 두 턴에도 2씩 피해를 줘요.",
   "적의 방어는 다음 행동 때 사라져요. 힘이 오르면 이후 공격이 강해져요."},
  {"순서로 만드는 연계","연잎으로 방어 6을 쌓고 패각산호를 쓰면 공격 5에 6이 더해져요.",
   "닻덩굴로 약화한 뒤 독을 넣으면 중독 +3. 중독 후 닻덩굴은 공격 +4.",
   "새순으로 꽃눈을 모아 밤의 연꽃으로 터뜨리면 꽃눈 하나당 공격 +4.",
   "남은 꽃눈이 3개 이상이면 턴 시작에 3개를 한 번 써서 행동력 +1.",
   "덱에서 카드별 효과와 유물을 확인하세요. 불필요한 보상은 건너뛰세요."},
}
local function helpView(s,ui)
  local rows=help[s.help]
  box(10,44,620,307,ink,sky,.98)
  label(ui,rows[1],26,56,588,22,gold)
  for i=2,#rows do
    local y=98+(i-2)*37
    label(ui,i-1,24,y,28,16,mint)
    label(ui,rows[i],61,y,551,15,white,"left")
  end
  button(ui,"←  이전",25,295,117,40,blue)
  button(ui,"다음  →",498,295,117,40,blue)
  button(ui,"G   첫 전투 연습",168,295,190,40,jade,mint)
  label(ui,s.help.."  /  "..#help,371,302,108,17,sky)
end

return function(game,seas,nodes,marks,green,relics,events,choose,album,chooseEntry,endTurn,notice)
  local function top(s,ui)
    box(0,0,640,40,ink,nil,.95)
    label(ui,s.sea.."해역  "..seas[s.sea].."  "..s.step.."/5",6,9,149,14,sky)
    label(ui,"체력 "..s.hp.."/"..s.maxHp,158,6,107,14,s.hp<=15 and pink or white)
    bar(165,30,93,s.hp,s.maxHp,s.hp<=15 and pink or mint)
    label(ui,"조개 "..s.gold,269,9,79,14,gold)
    label(ui,"꽃눈 "..s.buds.."/6",350,9,90,14,mint)
    button(ui,s.help and "H 닫기" or "H 규칙",443,4,84,32,blue)
    button(ui,s.book and "D 닫기" or "D 덱 "..#s.deck,533,4,98,32,jade)
  end
  local function map(s,ui)
    local g=love.graphics
    box(9,45,622,48,ink,nil,.78)
    if s.age>0 then label(ui,s.note,20,56,600,17,gold)
    else
      label(ui,"물길을 고르세요",20,53,178,21,gold)
      label(ui,"다른 물길로 건너면 꽃눈 +"..(s.relics[6] and 2 or 1).."    ·    꽃눈 3개로 턴 시작 시 행동력 +1",205,59,414,14,sky)
    end
    for k=1,4 do
      for a=1,2 do
        for b=1,2 do
          local x,y=nodeXY(k,a)
          local nx,ny=nodeXY(k+1,b)
          local done=(s.sea-1)*5+k
          local visited=s.history[done]==a and s.history[done+1]==b
          inked(visited and gold or sky,visited and 1 or .48)
          g.line(x+50,y+34,nx+50,ny+34)
        end
      end
    end
    for lane=1,2 do
      local _,y=nodeXY(1,lane)
      button(ui,tostring(lane),9,y+14,36,40,s.lane==lane and amber or ink,s.lane==lane and gold or sky,nil,18)
      for k,stops in ipairs(s.chart) do
        local node=stops[lane]
        local x=nodeXY(k,lane)
        local past=k<s.step and s.history[(s.sea-1)*5+k]==lane
        local now=k==s.step
        if now then
          box(x-3,y-3,106,74,gold,nil,.62+.26*math.sin(s.time*4))
        end
        local color=now and jade or past and amber or node=="boss" and berry or ink
        box(x,y,100,68,color,now and gold or nil,now and 1 or .91)
        local name=nodes[node]
        local sub=marks[node]
        if now and s.step==1 then name,sub=game.route(s,lane) end
        if past then sub="방문 완료"
        elseif now and s.step>1 then sub=lane==s.lane and "선택" or "꽃눈 +"..(s.relics[6] and 2 or 1) end
        label(ui,name,x+5,y+8,90,17,now and white or k<s.step and sky or white)
        label(ui,sub,x+4,y+36,92,13,now and gold or sky)
      end
    end
    box(10,265,620,85,ink,nil,.93)
    if s.step==1 then
      for lane=1,2 do
        local name,benefit,index=game.route(s,lane)
        local x=16+(lane-1)*310
        art.enemy(s.sea,index,x+52,307,89,s.time)
        label(ui,lane.."   "..name,x+99,277,191,17,white,"left")
        label(ui,benefit..(lane~=s.lane and "  ·  꽃눈 +"..(s.relics[6] and 2 or 1) or ""),x+99,309,189,14,mint,"left")
      end
    else
      local hints={fight="카드와 조개 획득",elite="강적 처치 시 유물 획득",boss="해역의 마지막 전투",shop="카드·유물 구매 또는 제거",rest="회복 또는 카드 강화",event="두 가지 선택을 만나요"}
      for lane=1,2 do
        local node=s.chart[s.step][lane]
        local x=15+(lane-1)*310
        label(ui,lane.."   "..nodes[node],x,276,300,17,gold)
        label(ui,hints[node],x,309,300,15,sky)
      end
    end
  end

  local function book(s,ui)
    local action=({view="내 식물",train="강화할 카드",prune="제거할 카드",relic="유물 도감"})[s.book]
    local relic=s.book=="relic"
    local count=math.ceil(#s.deck/6)
    label(ui,action..(relic and "" or "    "..s.page.." / "..count),14,45,612,20,gold)
    for i=1,6 do
      local c=s.deck[(s.page-1)*6+i]
      local x,y=entryXY(i)
      if relic then
        box(x,y,305,55,s.relics[i] and jade or ink)
        label(ui,relics[i][1]..(s.relics[i] and "   ·   보유" or "   ·   미보유"),x+10,y+3,285,16,s.relics[i] and gold or sky)
        label(ui,relics[i][2],x+10,y+28,285,14)
      elseif c then
        box(x,y,305,55,green[c.tag] and jade or berry)
        art.plant(c.tag,x+28,y+28,42,s.time,c.name)
        local nextPower=c.power+((c.tag=="rain" or c.tag=="bud") and 1 or 3)
        local plus=s.book=="train" and (c.level>=2 and "   최대" or "   위력 → "..nextPower) or ""
        label(ui,i.."   "..title(c).."    비용 "..c.cost..plus,x+56,y+3,239,15,white,"left")
        label(ui,effect(c),x+56,y+28,240,13,green[c.tag] and mint or gold,"left")
      end
    end
    if s.book=="view" or relic then
      button(ui,relic and "R   식물 보기" or "R   유물과 효과",203,294,234,43,jade,mint)
    else
      label(ui,"번호나 터치로 선택   ·   D 취소",145,306,350,15)
    end
    if not relic then
      button(ui,"←  이전",14,294,108,43,blue)
      button(ui,"다음  →",518,294,108,43,blue)
      label(ui,"카드에 적힌 기본 비용은 같은 색 조류에서 1 줄어들어요.",12,261,616,14,sky)
    end
  end

  local function choices(s,ui)
    local head,sub,opts
    local reward=s.phase=="reward"
    if reward then
      head,sub,opts=s.node=="boss" and "수문장 격파   ·   새 식물을 고르세요" or "승리   ·   새 식물을 고르세요",s.prize,{}
      for i=1,3 do opts[i]=s.stock[i] or "남은 식물 없음" end
      opts[4]="건너뛰고 다음 항로로"
    elseif s.phase=="shop" then
      head,sub="물결 시장","카드를 사거나 불필요한 식물을 정리하세요."
      opts={s.stock[1] or "식물 판매 완료","조개 14   ·   카드 한 장 제거",
        s.item and "조개 32   ·   "..relics[s.item][1].."   ·   "..relics[s.item][2] or "유물 판매 완료","시장 떠나기"}
    elseif s.phase=="rest" then
      head,sub,opts="바다 온실","한 가지를 고르면 항해가 재개됩니다.",{"잠들기   ·   체력 20 회복","접붙이기   ·   카드 한 장 강화 (최대 두 번)"}
    else
      local e=events[s.event]
      head,sub,opts=e[1],e[2],{e[3],e[4]}
    end
    box(47,44,546,55,ink,nil,.9)
    label(ui,head,54,44,532,20,gold)
    label(ui,sub,54,73,532,14,sky)
    for i,opt in ipairs(opts) do
      local y=102+(i-1)*49
      local card=type(opt)=="table"
      box(48,y,544,43,card and (green[opt.tag] and jade or berry) or i==4 and blue or deep,card and (green[opt.tag] and mint or pink) or nil)
      label(ui,i,54,y+9,29,17,gold)
      if card then
        art.plant(opt.tag,107,y+22,36,s.time,opt.name)
        label(ui,(reward and "" or "조개 12   ")..title(opt).."   비용 "..opt.cost,133,y+10,174,15,white,"left")
        label(ui,effect(opt),311,y+11,271,14,sky,"right")
      else label(ui,opt,89,y+9,484,16) end
    end
    if #opts==2 then art.ship(320,261,125,s.time) end
    label(ui,reward and "필요한 카드만 모으면 원하는 연계가 더 자주 돌아와요." or "숫자 키 또는 터치로 선택   ·   D 덱 확인",10,316,620,14,sky)
  end

  local steps={
    {1,"연잎을 써서 공격 7 중 6을 막아 보세요."},
    {2,"패각산호로 공격하세요. 방어 6이 더해져 피해가 11이에요."},
    {2,"새순을 써서 꽃눈을 1개에서 3개로 늘리세요."},
    {1,"가시 조류라 바늘잎은 비용이 0이에요. 한 장 써 보세요."},
    {"e","턴을 끝내세요. 체력 1을 잃고 남은 손패와 방어가 사라져요."},
    {1,"꽃눈 3개로 행동력이 4가 됐어요. 바늘잎으로 마무리하세요."},
  }
  local actions={hit="공격",burst="강타",drain="흡혈",rot="부식",shell="방어",swell="힘 증가"}
  local function fight(s,ui)
    local f=s.foe
    local p=game.preview(s)
    local leaf=s.tide=="leaf"
    local lesson=steps[s.practice]
    if lesson then
      box(0,0,640,40,ink)
      label(ui,"연습 "..s.practice.."/6",6,8,76,15,gold)
      label(ui,lesson[2],84,8,462,15,white,"left")
      button(ui,"G 닫기",552,4,80,32,blue)
    end
    box(9,45,191,45,ink,nil,.94)
    box(206,45,228,45,leaf and jade or berry,leaf and mint or pink)
    box(440,45,191,45,ink,nil,.94)
    label(ui,"행동력  "..s.mana.."    방어  "..s.guard,14,45,181,16,mint)
    local status=s.rot>0 and "부식 "..s.rot.."턴" or "꽃눈 "..s.buds.."/6"
    label(ui,"체력 "..s.hp.."   ·   "..status,13,69,183,13,s.rot>0 and pink or sky)
    label(ui,s.turn.."턴    "..(leaf and "잎" or "가시").." 조류",211,45,218,16)
    label(ui,(leaf and "초록" or "자주").." 카드 비용 -1",211,68,218,13,leaf and mint or pink)
    label(ui,f.name.."    "..f.hp.."/"..f.maxHp,444,45,183,15)
    label(ui,"방어 "..f.guard.."  중독 "..f.poison.."  약화 "..f.weak,443,65,185,13,sky)
    bar(449,85,173,f.hp,f.maxHp,pink)
    art.ship(114,142,125,s.time)
    art.enemy(s.sea,f.index,526,142,s.node=="boss" and 143 or 118,s.time)
    box(206,95,228,100,ink,p.lost>=s.hp and pink or nil,.9)
    local intent=p.lethal and "중독으로 처치" or "적의 "..actions[p.action].."  "..p.value
    local detail="이번 턴 방어로 "..math.min(s.guard,p.hit).." 차단"
    if p.lethal then detail="적이 행동하지 못해요"
    elseif p.warning then detail=p.warning
    elseif p.rot>0 then detail="부식 피해 "..p.rot.." 포함  ·  방어 무시"
    elseif p.action=="drain" then detail="적 체력 "..p.drain.." 회복"
    elseif p.poison>0 then detail="적이 먼저 중독 피해 "..p.poison
    elseif p.action=="shell" then detail="다음 턴에 공격을 막아요"
    elseif p.action=="swell" then detail="이후 공격이 강해져요"
    elseif s.guard==0 then detail="방어 카드로 피해를 줄이세요" end
    label(ui,intent,211,99,218,16,gold)
    label(ui,"턴 종료 시 체력  "..(p.lost==0 and "유지" or "-"..p.lost),211,124,218,18,p.lost==0 and mint or pink)
    label(ui,detail,212,161,216,13,sky)
    if #s.hand==0 then
      box(91,222,458,62,ink,nil,.92)
      label(ui,"손패를 모두 썼어요. 턴을 끝내면 다섯 장을 뽑아요.",98,239,444,16,sky)
    end
    for i,c in ipairs(s.hand) do
      local x=handX(i,#s.hand)
      local combo=game.combo(s,c)
      local cost=game.price(c,s.tide)
      if lesson then
        local same=leaf==(green[c.tag]==true)
        cost=math.max(0,c.cost-(same and 1 or 0))
      end
      local lit=lesson and lesson[1]==i
      local glow=green[c.tag] and mint or pink
      if lit then box(x-3,201,105,105,gold) end
      box(x,204,99,99,green[c.tag] and jade or berry,combo and gold or glow)
      box(x+4,208,91,46,ink,nil,.55)
      art.plant(c.tag,x+49,231,44,s.time,c.name)
      label(ui,i,x+6,209,16,13,sky)
      button(ui,cost,x+74,208,21,23,cost==0 and jade or blue,nil,cost==0 and mint or gold,15)
      label(ui,title(c),x+4,254,91,15)
      local text=effect(c,true)
      if combo then
        if c.tag=="reef" then text="공격 "..c.power.." + "..s.guard
        elseif c.tag=="bloom" then text="공격 "..c.power.." + "..4*s.buds
        elseif c.tag=="venom" then text="중독 "..c.power.." + 3"
        else text="공격 "..c.power.." + 4" end
      end
      label(ui,text,x+3,278,93,13,combo and gold or glow)
      if cost>s.mana or s.plays>=12 then
        box(x,204,99,99,ink,nil,.63)
        button(ui,s.plays>=12 and "사용 한도" or "행동력 부족",x+4,239,91,28,ink,nil,pink,13)
      end
    end
    local ending=lesson and lesson[1]=="e"
    local tag=lesson and (ending and "E 또는 오른쪽 턴 종료 버튼을 누르세요" or "금색 테두리의 "..lesson[1].."번 카드를 누르세요")
    label(ui,tag or "뽑기 "..#s.pile.."   ·   버림 "..#s.discard.."   ·   사용 "..s.plays.."/12     카드 오른쪽 위는 비용",9,321,472,15,tag and gold or sky)
    button(ui,"E   턴 종료",493,310,137,44,ending and amber or blue,ending and gold or sky,nil,17)
  end

  -- 연습은 완성 규칙의 고정 예시입니다. 학습 도중 수정한 함수나 실제 항해에 영향을 주지 않습니다.
  local function practice()
    local s=game.new(103)
    s.phase,s.node,s.practice,s.turn,s.tide,s.mana,s.buds="fight","fight",1,1,"thorn",3,1
    s.foe={index=1,name="바늘치",strength=7,pattern={"hit"},hp=25,maxHp=25,poison=0,guard=0,weak=0}
    s.plays,s.rot,s.pile,s.discard=0,0,{},{}
    local function card(name,tag,power,cost)
      return {name=name,tag=tag,power=power,cost=cost or 1,level=0}
    end
    local thorn=card("바늘잎","thorn",7)
    local leaf=card("연잎","shell",6)
    s.hand={leaf,thorn,card("패각산호","reef",5,2),card("새순","bud",2),leaf}
    s.pile={thorn,leaf,thorn,leaf,thorn}
    return s
  end
  local function battleInput(s,key,x,y)
    if key=="space" or key=="e" or inside(x,y,493,310,137,44) then return "e" end
    if x then
      for i=1,#s.hand do
        if inside(x,y,handX(i,#s.hand),204,99,99) then return i end
      end
    end
    return tonumber(key)
  end
  local function tutor(s,key,x,y,ui)
    if key=="g" or key=="t" or inside(x,y,552,4,80,32) then return nil end
    local i=s.practice
    if i==7 then
      if key=="space" or key=="return" or inside(x,y,171,257,298,47) then return nil end
      return s
    end
    local cmd=battleInput(s,key,x,y)
    if cmd~=steps[i][1] then return s end
    if cmd=="e" then
      s.turn,s.guard,s.plays,s.tide,s.mana,s.hp,s.buds=2,0,0,"leaf",4,s.hp-1,0
      s.discard[#s.discard+1]=s.hand[1]
      s.hand,s.pile=s.pile,{}
      fx.trigger(s,ui,"enemy",1)
    else
      local c=table.remove(s.hand,cmd)
      s.discard[#s.discard+1]=c
      s.plays=s.plays+1
      s.mana=s.mana-(i==4 and 0 or 1)
      if i==1 then s.guard=6 fx.trigger(s,ui,"guard",6)
      elseif i==3 then s.buds=3 fx.trigger(s,ui,"bud",2)
      else
        local hit=i==2 and 11 or 7
        s.foe.hp=s.foe.hp-hit
        fx.trigger(s,ui,i==6 and "win" or "strike",hit)
      end
    end
    if i==6 then s.phase="reward" end
    s.practice=i+1
    return s
  end
  local function lessonView(s,ui)
    if s.practice==7 then
      box(51,34,538,291,ink,mint,.95)
      art.ship(320,97,135,s.time)
      label(ui,"첫 전투 승리",62,149,516,25,gold)
      label(ui,"피해를 먼저 확인하고, 방어와 공격을 순서대로 연결하세요.",62,196,516,16)
      label(ui,"실전에서 H를 누르면 규칙을 읽고 다시 연습할 수 있어요.",62,224,516,14,sky)
      button(ui,"Enter   연습 마치기",171,257,298,47,jade,mint,white,17)
    else fight(s,ui) end
    fx.draw(s,ui)
  end

  local demo
  function game.practiceActive() return demo~=nil end
  function game.titlePress(key,x,y,ui)
    if demo then demo=tutor(demo,key,x,y,ui) return true end
    if key=="g" or inside(x,y,72,194,496,49) then demo=practice() return true end
    if x and not inside(x,y,72,257,496,47) then return true end
  end
  function game.title(ui,edition,time,best,muted,resume,warning)
    art.background(1,time)
    if demo then demo.time=time lessonView(demo,ui) return end
    box(26,20,588,161,ink,nil,.78)
    label(ui,"최고 기록  "..best.."     /     소리 "..(muted and "꺼짐" or "켜짐"),48,32,350,14,sky,"left")
    label(ui,edition.title,46,53,360,33,gold,"left")
    label(ui,"바다 위 정원에 식물을 모아 덱을 키우세요.",49,111,344,16,white,"left")
    label(ui,"두 물길을 오가며 세 수문장을 물리치세요.",49,139,344,16,mint,"left")
    art.ship(505,100,188,time)
    button(ui,"G    처음이라면  ·  첫 전투 연습",72,194,496,49,amber,gold,gold,18)
    button(ui,"Enter    새 항해",72,257,resume and 239 or 496,47,jade,mint,white,18)
    if resume then button(ui,"C    이어하기",330,257,238,47,blue,sky,white,18) end
    box(52,319,536,34,ink,nil,.8)
    label(ui,warning or "H  규칙     D  덱과 유물     P  멈춤·저장     T  제목     M  소리",57,325,526,14,sky)
  end

  function game.result(s,ui,clock,best)
    local won=s.outcome=="win"
    art.background(s.sea,clock)
    box(37,21,566,310,ink,won and mint or pink,.91)
    label(ui,won and "세 바다에 꽃이 피었습니다" or seas[s.sea].."에서 항해를 마쳤습니다",49,34,542,24,won and gold or pink)
    if won then
      ui.prop(191,126,65)
      ui.prop(449,126,65)
      for i=1,16 do
        local phi=clock*.43+i*math.pi/8
        inked(i%2==0 and mint or gold,.77)
        love.graphics.circle("fill",320+161*math.cos(phi),124+45*math.sin(phi),1.4+i%3)
      end
    end
    ui.sprite(320,123+math.sin(clock*2)*3,132)
    label(ui,s.wins.."승    ·    정예 "..s.elites.."회    ·    덱 "..#s.deck.."장    ·    조개 "..s.gold,62,180,516,16,sky)
    label(ui,"이번 기록  "..game.total(s).."      최고 기록  "..best,62,208,516,19,gold)
    button(ui,"Enter    다시 항해하기",72,257,496,47,jade,mint,white,18)
    label(ui,"T   제목으로",73,306,494,14,sky)
  end

  function game.press(s,key,x,y,ui)
    if s.outcome then return end
    if s.demo then s.demo=tutor(s.demo,key,x,y,ui) return end
    if key=="h" or inside(x,y,443,4,84,32) then
      s.age=0
      s.help=not s.help and 1 or nil
      return
    end
    if key=="g" or s.help and inside(x,y,168,295,190,40) then s.demo=practice() return end
    if s.help then
      if key=="left" or inside(x,y,25,295,117,40) then s.help=(s.help-2)%#help+1
      elseif key=="right" or inside(x,y,498,295,117,40) then s.help=s.help%#help+1 end
      return
    end
    local num=tonumber(key)
    if key=="d" or inside(x,y,533,4,98,32) then
      s.age=0
      if s.book then s.book=nil else album(s,"view") end
      return
    end
    if s.book then
      if (s.book=="view" or s.book=="relic") and (key=="r" or inside(x,y,203,294,234,43)) then
        s.book=s.book=="view" and "relic" or "view"
        return
      end
      if s.book=="relic" then return end
      if key=="left" or inside(x,y,14,294,108,43) then s.page=math.max(1,s.page-1) end
      if key=="right" or inside(x,y,518,294,108,43) then s.page=math.min(math.ceil(#s.deck/6),s.page+1) end
      if x then
        for i=1,6 do
          local a,b=entryXY(i)
          if inside(x,y,a,b,305,55) then num=i end
        end
      end
      if num and num>=1 and num<=6 then chooseEntry(s,num,ui) end
      return
    end
    if s.phase=="fight" then
      num=battleInput(s,key,x,y)
      if num=="e" then s.age=0 endTurn(s,ui) return end
    elseif x and s.phase=="map" then
      for lane=1,2 do
        local a,b=nodeXY(s.step,lane)
        if inside(x,y,a,b,100,68) or inside(x,y,9,b+14,36,40) then num=lane end
      end
      if not num then notice(s,"테두리가 빛나는 "..s.step.."구간에서 선택하세요.") end
    elseif x then
      for i=1,4 do if inside(x,y,48,102+(i-1)*49,544,43) then num=i end end
    end
    if num and num>=1 and num<=6 then s.age=0 choose(s,num,ui) end
  end

  function game.update(s,dt,ui)
    s.age=math.max(0,s.age-dt)
    s.flash=math.max(0,s.flash-dt)
    s.time=s.time+dt
    if s.demo then s.demo.time=s.demo.time+dt end
  end
  function game.draw(s,ui)
    art.background(s.sea,s.time)
    if s.demo then lessonView(s.demo,ui) return end
    top(s,ui)
    if s.help then helpView(s,ui)
    elseif s.book then book(s,ui)
    elseif s.phase=="map" then map(s,ui)
    elseif s.phase=="fight" then fight(s,ui)
    else choices(s,ui) end
    if not s.help then
      fx.draw(s,ui)
      if s.age>0 and s.phase~="map" then
        local x=s.phase=="fight" and 10 or 85
        local y=s.book and 254 or 310
        box(x,y,470,43,ink,sky)
        label(ui,s.note,x+6,y+11,458,15,gold)
      end
    end
    love.graphics.setColor(1,1,1)
  end
end
