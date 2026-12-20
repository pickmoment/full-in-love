-- 유리별 관측소 · 한 번의 관측은 배치, 동시 판정, 보상 순서로 진행합니다.
local game = {}
local catalog = require("assets.catalog").rows
local lenses = {}
for _,row in ipairs(catalog) do lenses[row.id] = row end
local rays = {{1,2,3},{4,5,6},{7,8,9},{1,4,7},{2,5,8},{3,6,9},{1,5,9},{3,5,7}}
local weather = {"맑음","안개 · 대각선 제외","백야 · 색 보너스 교환","식 · 중앙 봉쇄"}
local kits = {"표준 덱","푸른 덱","홀수 덱"}
local items = {"교환권 +2","관측 +1","밝기 +2","렌즈 재발동","색 바꾸기","즉시 +12점"}
local names = {"북극의 편지","푸른 꼬리","유리의 강","저녁 정원","자정 열차","새벽 종","먼지의 섬","물의 날개","깊은 거울","얼음 나침반","은빛 고래","궤도의 끝"}

function game.random(s,n)
  s.seed = (s.seed * 48271) % 2147483647
  return 1 + s.seed % n
end

local function cue(ui,key,step)
  if ui.cue then ui.cue(key,step or 1) end
end

local function shuffle(s,cards)
  for i=#cards,2,-1 do
    local j=game.random(s,i)
    cards[i],cards[j]=cards[j],cards[i]
  end
end

function game.deck(mode)
  local cards = {}
  for i=1,18 do
    local color=math.ceil(i/6)
    local n=1+(i-1)%6
    if mode==2 and i<=4 then color=2 end
    if mode==3 then n=1+2*((i-1)%3) end
    cards[i]={uid=i,color=color,n=n}
  end
  return cards
end

function game.refill(s)
  while #s.hand<6 do
    if #s.deck==0 then
      if #s.discard==0 then break end
      s.deck,s.discard=s.discard,{}
      shuffle(s,s.deck)
    end
    table.insert(s.hand,table.remove(s.deck))
  end
end

function game.bonus(a,b,c,sky)
  if a==b and b==c then return sky==3 and 6 or 9 end
  if a~=b and b~=c and c~=a then return sky==3 and 9 or 6 end
  return 0
end

function game.eligible(ray,sky)
  if sky==2 then return ray<=6 end
  if sky==4 then return ray~=2 and ray~=5 and ray<=6 end
  return true
end

local function used(s,idx)
  for i=1,9 do if s.pending[i]==idx then return i end end
end

function game.stage(s,cell)
  if s.grid[cell] or cell==5 and s.sky==4 then return false end
  if s.pending[cell] then
    s.selected,s.pending[cell]=s.pending[cell],false
    s.placed=s.placed-1
    return true
  end
  if not s.hand[s.selected] or s.placed>=3 or used(s,s.selected) then return false end
  s.pending[cell],s.placed=s.selected,s.placed+1
  for i=1,#s.hand do
    if not used(s,i) then s.selected=i break end
  end
  return true
end

local descriptions={add="항상 +", mono="한 색 ×", mixed="세 색 ×", odd="합이 홀수 +",
 even="합이 짝수 +", high="밝기 합 12 이상 +", low="밝기 합 9 이하 +",
 center="중앙 통과 +", row="가로 +", column="세로 +", diagonal="대각선 ×",
 last="마지막 관측 ×", first="첫 관측 +", blue="파란 별마다 +", red="붉은 별마다 +",
 green="초록 별마다 +", twin="같은 밝기 포함 +", ascending="오름차순 ×",
 orbit="한 색 오름차순 ×",triplet="세 숫자 같음 ×",quasar="현재 60점 이상 ×",
 spectrum="세 색 오름차순 ×",mirror="양끝 숫자 같음 ×",eclipse="이상 기후 ×"}
local legendary={orbit=true,triplet=true,quasar=true}
local rare={mono=true,mixed=true,diagonal=true,last=true,ascending=true,spectrum=true,mirror=true,eclipse=true}
local function rank(l)
  return legendary[l.tag] and "전설" or rare[l.tag] and "희귀" or "일반"
end
local function explain(l)
  return (descriptions[l.tag] or descriptions.add)..l.power
end

function game.lens(points,l,ctx)
  local k,p=l.tag,l.power
  if k=="mono" and ctx.mono or k=="mixed" and ctx.mixed
    or k=="diagonal" and ctx.ray>6 or k=="last" and ctx.left==1
    or k=="ascending" and ctx.up or k=="orbit" and ctx.mono and ctx.up
    or k=="triplet" and ctx.triple or k=="quasar" and points>=60
    or k=="spectrum" and ctx.mixed and ctx.up or k=="mirror" and ctx.ends
    or k=="eclipse" and ctx.sky and ctx.sky>1 then return points*p end
  if k=="blue" or k=="red" or k=="green" then return points+ctx[k]*p end
  if k=="add" or not descriptions[k] or k=="odd" and ctx.sum%2==1
    or k=="even" and ctx.sum%2==0 or k=="high" and ctx.sum>=12
    or k=="low" and ctx.sum<=9 or k=="center" and ctx.center
    or k=="row" and ctx.ray<=3 or k=="column" and ctx.ray>=4 and ctx.ray<=6
    or k=="first" and ctx.first or k=="twin" and ctx.twin then return points+p end
  return points
end

-- 예상 점수와 확정 연출은 같은 계산 경로를 씁니다.
local function record(ctx,label,points,index,scale)
  if not ctx.log then return end
  local list=ctx.log
  list[#list+1]={ray=ctx.ray,label=label,points=points,slot=index,mult=scale}
end

local function effect(points,l,ctx,i,again)
  local after=math.min(9999999,game.lens(points,l,ctx))
  if ctx.log and points~=after then
    local scale=rare[l.tag] or legendary[l.tag]
    local change=scale and ("×"..l.power) or ("+"..(after-points))
    record(ctx,(l.name or l.tag)..(again and " 재발동 " or " ")..change,after,i,scale)
  end
  return after
end

function game.apply(points,order,ctx,repeatFirst)
  for i,l in ipairs(order) do
    points=effect(points,l,ctx,i,false)
    if i==1 and repeatFirst then points=effect(points,l,ctx,i,true) end
  end
  return points
end

local function line(s,id,a,b,c,log)
  local counts={0,0,0}
  for _,card in ipairs({a,b,c}) do counts[card.color]=counts[card.color]+1 end
  local sum=a.n+b.n+c.n
  local ctx={sum=sum,ray=id,mono=a.color==b.color and b.color==c.color,
    mixed=counts[1]==1 and counts[2]==1,center=rays[id][2]==5,left=s.left,first=s.turn==0,
    red=counts[1],blue=counts[2],green=counts[3],up=a.n<b.n and b.n<c.n,
    twin=a.n==b.n or a.n==c.n or b.n==c.n,ends=a.n==c.n,triple=a.n==b.n and b.n==c.n,
    sky=s.sky,log=log}
  local bonus=game.bonus(a.color,b.color,c.color,s.sky)
  local points=sum+bonus
  if log then
    log.sample={ray=id,cards={a,b,c},sky=s.sky,left=s.left,turn=s.turn}
    record(ctx,"밝기  "..a.n.." + "..b.n.." + "..c.n,sum)
    if bonus>0 then record(ctx,(ctx.mono and "한 색 " or "세 색 ").."+"..bonus,points) end
  end
  return game.apply(points,s.lenses,ctx,s.echo)
end

function game.preview(s,log)
  local board,clear,values={},{},{}
  for i=1,9 do board[i]=s.grid[i] or s.hand[s.pending[i]] end
  local score=0
  for id,r in ipairs(rays) do
    local a,b,c=board[r[1]],board[r[2]],board[r[3]]
    if a and b and c and game.eligible(id,s.sky) then
      local value=line(s,id,a,b,c,log)
      score=score+value
      values[#values+1]=value
      for _,idx in ipairs(r) do clear[idx]=true end
    end
  end
  if #values>=2 then
    score=score+5
    if log then log[#log+1]={label="완성한 "..#values.."줄 합계 + 교차 5",points=score} end
  end
  return score,clear,values
end

local function clearStage(s)
  s.pending={false,false,false,false,false,false,false,false,false}
  s.placed,s.selected=0,1
end

function game.exchange(s)
  if s.swaps<=0 or s.placed>0 or not s.hand[s.selected] then return false end
  table.insert(s.discard,table.remove(s.hand,s.selected))
  s.swaps=s.swaps-1
  game.refill(s)
  return true
end

function game.settle(s)
  local score,clear=game.preview(s)
  local remove={}
  for i=1,9 do
    local slot=s.pending[i]
    if slot then
      s.grid[i]=s.hand[slot]
      remove[slot]=true
    end
    if clear[i] then
      table.insert(s.discard,s.grid[i])
      s.grid[i]=false
    end
  end
  for i=#s.hand,1,-1 do if remove[i] then table.remove(s.hand,i) end end
  clearStage(s)
  return score
end

function game.payment(left,risk)
  return 5+left+(risk and 4 or 0)
end

function game.pick(s,options)
  local total=0
  for _,v in ipairs(options) do total=total+v.weight end
  if total==0 then return nil end
  local ticket=game.random(s,total)
  for i,v in ipairs(options) do
    ticket=ticket-v.weight
    if ticket<=0 then return i end
  end
end

local function stock(s)
  local cards={}
  for _,l in ipairs(catalog) do
    local owned=false
    for _,v in ipairs(s.lenses) do if v.id==l.id then owned=true end end
    if not owned then cards[#cards+1]=l end
  end
  s.offers={}
  for i=1,3 do
    -- 세 번째 진열대에는 계절마다 한 번 전설 렌즈가 등장합니다.
    local pool=cards
    if i==3 and s.night%3==0 then
      local special={}
      for _,l in ipairs(cards) do
        if legendary[l.tag] and l.weight>0 then special[#special+1]=l end
      end
      if #special>0 then pool=special end
    end
    local j=game.pick(s,pool)
    if not j then break end
    s.offers[i]=pool[j].id
    for k,l in ipairs(cards) do
      if l.id==s.offers[i] then table.remove(cards,k) break end
    end
  end
  s.potion=game.random(s,#items)
  s.star={n=game.random(s,4)+4,color=game.random(s,3)}
end

function game.buy(s,i)
  local l=lenses[s.offers[i]]
  if not l or #s.lenses>=3 or s.money<l.cost then return false end
  s.money=s.money-l.cost
  s.lenses[#s.lenses+1]=l
  s.seen[l.id]=true
  s.offers[i]=false
  return true
end

function game.modify(s,key)
  local c=s.deck[s.edit]
  if not c then return end
  if key=="c" and s.money>=2 then
    c.color=c.color%3+1
    s.money=s.money-2
  elseif key=="u" and s.money>=3 and c.n<12 then
    c.n,s.money=c.n+1,s.money-3
  elseif key=="x" and s.money>=2 and #s.deck>12 then
    table.remove(s.deck,s.edit)
    s.edit,s.money=math.min(s.edit,#s.deck),s.money-2
  elseif key=="d" and s.money>=4 then
    s.uid,s.money=s.uid+1,s.money-4
    table.insert(s.deck,{uid=s.uid,color=c.color,n=c.n})
  end
end

local function goal(s)
  if s.hard then return ({30,48,68,100,148,220,330,500,750})[s.night] end
  return 20+4*(s.night-1)
end

local function invite(s)
  s.phase="invite"
  s.sky=s.night%3==0 and 1+s.night/3 or 1
  s.contract=game.random(s,#names)
  s.goal=goal(s)
end

function game.new(seed,best)
  local s={seed=math.max(1,math.floor(seed or 31)%2147483647),night=1,mode=1,uid=18,score=0,
    total=0,money=4,lenses={},seen={},deck={},hand={},discard={},grid={},cursor=5,flash=0,clock=0,
    best=best or 0,hard=false}
  if love.filesystem then
    for id in (love.filesystem.read("observatory.txt") or ""):gmatch("[^\n]+") do s.seen[id]=true end
  end
  invite(s)
  return s
end

local function specialGoal(s)
  return s.goal+math.max(14,math.floor(s.goal*.6))
end

function game.start(s,risk)
  s.risk=risk
  s.target=risk and specialGoal(s) or s.goal
  if s.night==1 then s.deck=game.deck(s.mode) end
  s.grid={false,false,false,false,false,false,false,false,false}
  s.phase,s.score,s.turn,s.left,s.swaps,s.echo="play",0,0,4,2,false
  s.cursor,s.last,s.sample,s.tip=1,0,nil,nil
  s.hand,s.discard={},{}
  clearStage(s)
  shuffle(s,s.deck)
  game.refill(s)
end

local function finish(s)
  if s.score<s.target then
    if s.left<=0 then s.outcome="lose" s.ending=s.night.."번째 밤 · "..s.score.." / "..s.target.."점" end
    return
  end
  local pay=game.payment(s.left,s.risk)
  s.money,s.earned=s.money+pay,pay
  if s.night>=9 then s.outcome="win" s.ending="아홉 밤 완주  ·  최고 관측 "..(s.peak or 0).."점" return end
  for _,stack in ipairs({s.hand,s.discard,s.grid}) do
    for _,c in ipairs(stack) do if c then table.insert(s.deck,c) end end
  end
  s.hand,s.discard,s.grid={},{},{}
  table.sort(s.deck,function(a,b) return a.uid<b.uid end)
  s.phase,s.edit="shop",1
  stock(s)
end

function game.observe(s,ui)
  if s.phase~="play" or s.placed==0 or s.outcome then return end
  local points=game.settle(s)
  s.left,s.turn,s.echo=s.left-1,s.turn+1,false
  s.score,s.total=s.score+points,s.total+points
  s.last,s.flash=points,0.8
  if points>0 then ui.reward(102,137) else ui.impact(102,137) end
  game.refill(s)
  finish(s)
end

local function use(s)
  local item=s.item
  if not item then return end
  local c=s.hand[s.selected]
  if item==1 then s.swaps=s.swaps+2
  elseif item==2 then s.left=s.left+1
  elseif item==3 and c then c.n=math.min(12,c.n+2)
  elseif item==4 then s.echo=true
  elseif item==5 and c then c.color=c.color%3+1
  elseif item==6 then
    s.score,s.total=s.score+12,s.total+12
    finish(s)
  else return end
  s.item=nil
end

local function rotate(s)
  if #s.lenses>1 then table.insert(s.lenses,table.remove(s.lenses,1)) end
end

function game.total(s)
  return s.total
end

local function hint(s,text)
  s.tip,s.decay=text,2.6
end
local function advance(s,ui)
  local show=s.show
  show.index=show.index+1
  local event=show.events[show.index]
  if not event then
    s.show=nil
    if not s.practice then game.observe(s,ui) end
    return
  end
  show.duration=event.final and .78 or math.max(.11,.38-(show.index-1)*.043)
  show.left=show.duration
  cue(ui,event.final and "jackpot" or event.mult and "multiply" or "count",math.min(8,show.index))
end
local function begin(s,ui)
  if s.placed==0 then hint(s,"아래에서 별을 고르고 왼쪽 빈칸을 눌러 보세요.") return end
  local events={}
  local points,clear,lines=game.preview(s,events)
  if points==0 then
    if s.practice then return end
    game.observe(s,ui)
    hint(s,"아직 완성한 줄이 없어요. 놓은 별은 다음 관측에도 남아요.")
    return
  end
  s.peak=math.max(s.peak or 0,points)
  s.sample=events.sample
  events.sample=nil
  events[#events+1]={points=points,final=true,label=points>=1000 and "초신성 폭발" or
    points>=100 and "별빛 폭발" or #lines>1 and "교차 관측" or "관측 완료"}
  s.show={events=events,index=0,clear=clear}
  advance(s,ui)
end
function game.update(s,dt,ui)
  s.clock=(s.clock+dt)%60
  if s.guide then return end
  if s.lab then game.update(s.lab,dt,ui) return end
  if s.show then
    s.show.left=s.show.left-dt
    if s.show.left<=0 then advance(s,ui) end
    return
  end
  s.flash=math.max(0,s.flash-dt)
  if s.tip then
    s.decay=s.decay-dt
    if s.decay<=0 then s.tip=nil end
  end
end

-- 방금 점수를 낸 줄에 현재 장비와 새 상품을 차례로 넣어 비교합니다.
function game.compare(s,l)
  local sample=s.sample or {ray=1,sky=1,left=4,turn=0,
    cards={{color=1,n=2},{color=1,n=3},{color=1,n=4}}}
  local model={sky=sample.sky,left=sample.left,turn=sample.turn,lenses={}}
  for i,v in ipairs(s.lenses) do model.lenses[i]=v end
  local function score()
    return line(model,sample.ray,unpack(sample.cards))
  end
  local current=score()
  if #model.lenses==3 then table.remove(model.lenses,1) end
  model.lenses[#model.lenses+1]=l
  return current,score()
end

-- 버튼은 그리기와 포인터 판정이 같은 위치표를 사용합니다.
local function buttons(s,on)
  if s.album then
    on("left",20,297,148,40,"<    이전")
    on("l",183,297,274,40,"L    도감 닫기",true)
    on("right",472,297,148,40,"다음    >")
    return
  end
  if s.phase=="invite" then
    on("g",18,184,146,41,"G   규칙 연습",true)
    on("l",172,184,130,41,"L   렌즈 도감")
    if s.night==1 then
      on("d",310,184,157,41,"D   "..kits[s.mode].."   변경")
      on("h",475,184,147,41,s.best<200 and "200점에 심화 열림" or (s.hard and "H   심화" or "H   기본"),s.hard)
    end
    on("f",174,309,292,40,"F   전설 렌즈로 배율 실험")
    on("1",46,240,260,56,"1    일반     "..s.goal.."점  /  5원+",true)
    on("2",334,240,260,56,"2    특별     "..specialGoal(s).."점  /  9원+")
  elseif s.phase=="play" then
    on("g",508,41,110,26,"G  규칙 연습")
    on("r",212,176,126,31,"R  렌즈 회전")
    on("z",345,176,273,31,"Z   "..(items[s.item] or "소모품 없음"))
    on("backspace",414,233,96,33,"취소")
    on("x",516,233,102,33,"X 교환 "..s.swaps)
    local points=game.preview(s)
    on("space",414,273,204,40,s.placed>0 and points==0 and "Space  다음 차례 +0" or "Space  관측 +"..points,s.placed>0)

  else
    on("g",510,6,112,30,"G  규칙 연습")
    for i=1,3 do
      local l=lenses[s.offers[i]]
      local text
      if l then
        local now,with=game.compare(s,l)
        text=now.." → "..with.."점"
      end
      on(tostring(i),18+204*(i-1),42,196,78,l and (i.."  "..rank(l).."  "..l.name.."  "..l.cost.."원") or "판매 종료",
        l and s.money>=l.cost and #s.lenses<3,l and explain(l),text,l and rank(l))
    end
    on("q",18,126,145,32,"Q  재입고 2원")
    on("v",170,126,148,32,"V  첫 렌즈 판매")
    on("r",325,126,101,32,"R  회전")
    on("z",433,126,189,32,s.item and ("보유  "..items[s.item]) or ("Z "..items[s.potion].." 3원"))
    on("left",18,214,42,46,"<")
    on("right",125,214,42,46,">")
    on("c",180,208,101,32,"C  색 2원")
    on("u",288,208,101,32,"U  +1 3원")
    on("x",180,247,101,32,"X 제거 2원")
    on("d",288,247,101,32,"D 복제 4원")
    on("b",461,208,161,71,s.star and "B  별 구입 3원" or "구입 완료")
    on("return",410,299,212,43,"Enter   다음 밤",true)
  end
end

local function inside(x,y,a,b,w,h)
  return x>=a and x<a+w and y>=b and y<b+h
end

local function selectCard(s,i)
  if not s.hand[i] then return end
  local idx=used(s,i)
  if idx then game.stage(s,idx) else s.selected=i end
end

local function place(s,i,ui)
  if game.stage(s,i) then
    cue(ui,"place",s.placed+1)
  elseif i==5 and s.sky==4 then hint(s,"식이 있는 밤에는 가운데 칸을 쓸 수 없어요.")
  elseif s.grid[i] then hint(s,"지난 차례에 놓은 별은 회수할 수 없어요.")
  else hint(s,"한 차례에 세 장까지 놓아요. 배치한 별을 누르면 회수해요.") end
end

local function pointer(s,x,y,ui)
  local hit
  buttons(s,function(key,a,b,w,h)
    if inside(x,y,a,b,w,h) then hit=key end
  end)
  if s.phase=="play" and not s.album then
    for i=1,6 do
      if inside(x,y,16+(i-1)*65,232,58,82) then selectCard(s,i) end
    end
    for i=1,9 do
      if inside(x,y,20+(i-1)%3*58,45+math.floor((i-1)/3)*58,54,54) then
        s.cursor=i
        place(s,i,ui)
      end
    end
  end
  return hit
end

-- 공방에서 얻을 수 있는 장비를 고정된 한 줄에 시험합니다.
local function experiment(s)
  local lab={practice=true,clock=0,flash=0,left=4,score=0,target=54000,sky=1,turn=0,echo=true,
    cursor=0,grid={},pending={[4]=1,[5]=2,[6]=3},placed=3,
    hand={{color=1,n=2},{color=1,n=3},{color=1,n=4}},
    lenses={{name="황금 궤도",tag="orbit",power=10},{name="은빛 계단",tag="ascending",power=3},
      {name="초신성",tag="quasar",power=10}}}
  if game.preview(lab)==54000 then s.lab=lab
  else hint(s,"배율 실험은 완성 게임에서 열거나 관측 실습을 마친 뒤 열어 주세요.") end
end

local function labButtons(lab,on)
  on("f",480,4,141,32,"F  실험 종료")
  on("r",18,290,175,49,"R   렌즈 회전")
  on("z",201,290,182,49,lab.echo and "Z   재발동 끄기" or "Z   재발동 켜기")
  on("space",391,290,231,49,"Space   관측 +"..game.preview(lab))
end

function game.press(s,key,x,y,ui)
  if s.outcome then return end
  if s.lab then
    local lab=s.lab
    if key=="f" then s.lab=nil
    elseif lab.show then
      if key=="space" or key=="pointer" or key=="return" then lab.show=nil end
    else
      if key=="pointer" then
        labButtons(lab,function(k,a,b,w,h) if inside(x,y,a,b,w,h) then key=k end end)
      end
      if key=="f" then s.lab=nil
      elseif key=="r" then rotate(lab) cue(ui,"place",3)
      elseif key=="z" then lab.echo=not lab.echo cue(ui,"place",2)
      elseif key=="space" or key=="return" then begin(lab,ui) end
    end
    return
  end
  if s.guide then require("guide").press(s,key,x,y,ui,game) return end
  if s.show then
    if key=="space" or key=="return" or key=="pointer" then
      s.show=nil
      game.observe(s,ui)
    end
    return
  end
  s.tip=nil
  if key=="pointer" then key=pointer(s,x,y,ui) end
  if key=="g" and not s.album then require("guide").open(s) return end
  if not key then return end
  local i=tonumber(key)
  if s.album then
    if key=="l" then s.album=nil
    elseif key=="left" then s.album=math.max(1,s.album-1)
    elseif key=="right" then s.album=math.min(math.max(1,math.ceil(#catalog/6)),s.album+1) end
    return
  end
  if s.phase=="invite" then
    if key=="f" then experiment(s)
    elseif key=="l" then s.album=1
    elseif key=="h" and s.night==1 and s.best>=200 then s.hard=not s.hard s.goal=goal(s)
    elseif key=="d" and s.night==1 then s.mode=s.mode%3+1
    elseif key=="return" or key=="1" or key=="2" then game.start(s,key=="2") end
    return
  end
  if key=="r" then
    if #s.lenses<2 then hint(s,"렌즈가 두 개 이상일 때 첫 렌즈를 맨 뒤로 보낼 수 있어요.")
    else rotate(s) cue(ui,"place",2) end
    return
  end
  if s.phase=="shop" then
    local money=s.money
    if i and game.buy(s,i) then
      local l=s.lenses[#s.lenses]
      cue(ui,"buy",legendary[l.tag] and 8 or 4)
      hint(s,rank(l).." 렌즈 장착  ·  "..l.name.."  "..explain(l))
      if love.filesystem then
        local ids={}
        for id in pairs(s.seen) do ids[#ids+1]=id end
        table.sort(ids)
        love.filesystem.write("observatory.txt",table.concat(ids,"\n"))
      end
    elseif i then
      hint(s,not s.offers[i] and "이 칸의 상품은 없어요." or #s.lenses>=3 and
        "세 칸이 찼어요. R로 돌리고 V로 첫 렌즈를 판매하세요." or "구입할 돈이 부족해요.")
    elseif key=="return" then s.night=s.night+1 invite(s)
    elseif key=="left" then s.edit=(s.edit-2)%#s.deck+1
    elseif key=="right" then s.edit=s.edit%#s.deck+1
    elseif key=="q" and s.money>=2 then s.money=s.money-2 stock(s)
    elseif key=="v" and #s.lenses>0 then s.money=s.money+math.floor(table.remove(s.lenses,1).cost/2)
    elseif key=="z" and not s.item and s.money>=3 then s.item,s.money=s.potion,s.money-3
    elseif key=="b" and s.star and s.money>=3 then
      s.uid,s.money=s.uid+1,s.money-3
      s.star.uid=s.uid
      table.insert(s.deck,s.star)
      s.star=nil
    else game.modify(s,key) end
    if not i and s.money~=money then cue(ui,"buy",2)
    elseif not i and key~="left" and key~="right" and key~="return" then
      hint(s,"거래할 수 없어요. 가격, 보유 장비와 카드 한도를 확인하세요.")
    end
    return
  end
  if i then selectCard(s,i)
  elseif key=="return" then place(s,s.cursor,ui)
  elseif key=="backspace" then clearStage(s)
  elseif key=="x" then
    if not game.exchange(s) then hint(s,s.swaps==0 and "이번 밤의 교환권을 모두 썼어요." or "별을 모두 회수한 뒤 한 장을 교환하세요.")
    else cue(ui,"place",3) end
  elseif key=="z" then
    if s.item then use(s) else hint(s,"관측에 성공하면 공방에서 소모품을 살 수 있어요.") end
  elseif key=="space" then begin(s,ui)
  elseif key=="left" then s.cursor=(s.cursor-2)%9+1
  elseif key=="right" then s.cursor=s.cursor%9+1
  elseif key=="up" then s.cursor=(s.cursor-4)%9+1
  elseif key=="down" then s.cursor=(s.cursor+2)%9+1 end
end

local g=love.graphics
local shades={{1,.47,.4},{.42,.76,1},{.36,.92,.7}}
local gold={1,.81,.49}
local function tint(c,a) g.setColor(c[1],c[2],c[3],a or 1) end

-- 네 갈래 빛과 그 둘레의 잔광을 그린다.
local function glint(x,y,r)
  g.polygon("fill",x,y-r,x+r*.24,y,x,y+r,x-r*.24,y)
  g.polygon("fill",x-r*.78,y,x,y-r*.2,x+r*.78,y,x,y+r*.2)
end
local function glow(x,y,r,c,a)
  for i=3,1,-1 do
    tint(c,a*(4-i)/6)
    g.circle("fill",x,y,r*i/3)
  end
end

local function star(c,x,y,r)
  local b=shades[c.color]
  glow(x,y,r*1.55,b,.54)
  tint(b)
  if c.color==1 then
    -- 여섯 면으로 쪼개진 석류석. 아래 모서리에 반사광을 남긴다.
    local a,h=r*.84,r*.18
    g.setColor(.76,.06,.24)
    g.polygon("fill",x,y-r,x+a,y,x,y+r,x-a,y)
    g.setColor(1,.3,.35)
    g.polygon("fill",x,y-r,x+a,y,x+h,y+h)
    g.setColor(1,.63,.45)
    g.polygon("fill",x,y-r,x-a,y,x+h,y+h)
    g.setColor(1,.16,.32)
    g.polygon("fill",x-a,y,x+h,y+h,x,y+r)
    g.setColor(1,.8,.53)
    g.polygon("fill",x-a,y,x,y-r,x-h,y-h)
    g.setColor(1,.52,.23)
    g.polygon("fill",x,y+r,x+a,y,x+h,y+r*.53)
    g.setColor(1,.96,.86)
    g.line(x-a,y,x,y-r,x+h,y-r*.81)
    glint(x-h,y-h,r*.34)
  elseif c.color==2 then
    -- 고리의 뒤쪽은 행성에 가려지고 앞쪽은 구름띠를 가로지른다.
    g.push()
    g.translate(x,y)
    g.rotate(-.38)
    g.setColor(.56,.66,1)
    g.ellipse("line",0,0,r*1.36,r*.33)
    g.setColor(.27,.33,.86)
    g.circle("fill",0,0,r*.89)
    g.setColor(.19,.58,1)
    g.circle("fill",-r*.1,-r*.13,r*.72)
    g.setColor(.36,.86,1)
    g.arc("fill","closed",0,0,r*.88,3.25,6.08)
    g.setColor(.87,.99,1)
    g.arc("line","open",0,0,r*.78,3.59,4.86)
    g.line(-r*1.36,0,-r*.98,r*.23,0,r*.34,r*.98,r*.23,r*1.36,0)
    g.setColor(.98,.79,1)
    glint(r*.79,r*.26,r*.29)
    g.pop()
  else
    -- 프리즘 안에 작은 삼각형이 겹쳐 보이는 굴절.
    local v=y+r*.77
    g.polygon("fill",x,y-r,x+r,v,x-r,v)
    g.setColor(.05,.48,.51)
    g.polygon("fill",x,y-r,x+r,v,x,y+r*.22)
    g.setColor(.66,1,.61)
    g.polygon("fill",x-r,v,x,y-r,x,y+r*.22)
    g.setColor(.13,.8,.62)
    g.polygon("fill",x-r,v,x,y+r*.22,x+r,v)
    g.setColor(.79,1,.89,.76)
    g.polygon("line",x-r*.54,y+r*.44,x,y-r*.47,x+r*.54,y+r*.44)
    g.setColor(.95,1,.91)
    g.line(x-r,v,x,y-r,x+r*.25,y-r*.56)
    glint(x-r*.26,y-r*.12,r*.26)
  end
end

local function card(ui,c,x,y,w,h,selected,clock)
  local b=shades[c.color]
  local big=h>=75
  local cx,cy=x+w/2,y+h*.29
  local phase=(clock or 0)*2+c.n*.7
  local rim=selected and gold or b
  if selected then
    ui.box(x-2,y-2,w+4,h+4,1,.79,.32)
  end
  ui.box(x,y,w,h,.06+b[1]*.59,.07+b[2]*.59,.13+b[3]*.59)
  ui.box(x+1,y+1,w-2,h-2,.04+b[1]*.10,.045+b[2]*.09,.12+b[3]*.11)
  if big then
    local base=y+48
    for i=1,10 do
      tint(b,.28+.21*math.sin(phase+i))
      g.rectangle("fill",x+5+(i*13+c.n*7)%(w-10),y+5+i*7%31,1,1)
    end
    tint(b,.27)
    g.circle("line",cx,cy,18)
    g.line(cx,y+4,cx,base)
    if c.color==1 then
      -- 붉은 능선
      g.setColor(.85,.22,.26,.55)
      g.polygon("fill",x+3,base,x+10,base-14,cx+6,base)
      g.polygon("fill",cx-8,base,x+w-14,base-19,x+w-3,base)
      g.setColor(1,.56,.22,.6)
      g.polygon("fill",cx-8,base,x+w-14,base-19,x+w-22,base)
      g.polygon("fill",x+3,base,x+10,base-14,x+11,base)
    elseif c.color==2 then
      -- 궤도와 작은 위성
      g.setColor(.36,.54,1,.68)
      g.ellipse("line",cx,base-4,22,3)
      g.ellipse("line",cx,base-4,15,1.5)
      g.setColor(.98,.87,.55)
      g.circle("fill",cx+18*math.cos(phase),base-4+3*math.sin(phase),1.5)
    else
      -- 지평선에 돋은 수정 기둥
      for i=1,7 do
        local u=x+8+(w-16)*(i-1)/6
        local peak=base-4-math.abs(i-4)*3-math.sin(i*3.7)*3
        g.setColor(.02,.54,.51,.63)
        g.polygon("fill",u-4,base,u,peak,u+4,base)
        g.setColor(.36,.96,.77,.71)
        g.line(u-4,base,u,peak)
      end
    end
    tint(rim,.72)
    g.line(x+4,base,cx-4,base,cx,base+3,cx+4,base,x+w-4,base)
    for _,u in ipairs({x+7,x+w-7}) do
      glint(u,y+8,3.5)
      glint(u,y+h-8,2.5)
    end
  end
  star(c,cx,cy,big and 14 or 10)
  -- 얇은 간섭색 띠와 움직이는 반짝임은 숫자 바깥에만 둔다.
  local sweep=.5+.5*math.sin(phase)
  g.setColor(.63+.37*sweep,.98-.27*sweep,1,.9)
  g.line(x+3,y+13,x+3,y+6,x+6,y+3,x+w-7,y+3)
  g.setColor(1,.72+.24*sweep,.92-.34*sweep,.8)
  g.line(x+w-3,y+h-14,x+w-3,y+h-6,x+w-6,y+h-3,x+8,y+h-3)
  if selected or big then
    g.setColor(1,1,.93,selected and 1 or .7)
    glint(x+8+sweep*(w-16),y+3,selected and 4.5 or 2.5)
  end
  ui.text(c.n,x,y+h-(big and 33 or 26),w,"center",big and 23 or 18)
end

local function node(i)
  return 47+(i-1)%3*58,72+math.floor((i-1)/3)*58
end

local function chart(s,ui,clear)
  ui.box(17,42,176,176,.24,.35,.56)
  ui.box(18,43,174,174,.062,.104,.21)
  local function at(i) return s.grid[i] or s.hand[s.pending[i]] end
  -- 작은 성도 위의 원과 눈금은 배치 칸의 중심을 지난다.
  g.setColor(.37,.56,.88,.23)
  g.circle("line",105,130,58)
  g.circle("line",105,130,82)
  for i=0,31 do
    local a=i*math.pi/16
    local dx,dy=math.cos(a),math.sin(a)
    g.line(105+dx*79,130+dy*79,105+dx*83,130+dy*83)
  end
  for i=1,38 do
    g.setColor(.7,.82,1,.35+.17*math.sin(i+s.clock))
    g.circle("fill",24+i*113%162,49+i*73%162,.8)
  end
  for id,r in ipairs(rays) do
    if game.eligible(id,s.sky) then
      local x,y=node(r[1])
      local u,v=node(r[3])
      local lit=at(r[1]) and at(r[2]) and at(r[3])
      if lit then
        g.setColor(.34,.99,.82,.27)
        g.setLineWidth(6)
        g.line(x,y,u,v)
        g.setLineWidth(1)
        g.setColor(.67,1,.91)
        g.line(x,y,u,v)
      else
        g.setColor(.52,.69,.92,.35)
        g.line(x,y,u,v)
      end
    end
  end
  for i=1,9 do
    local cx,cy=node(i)
    local c=at(i)
    local focus=i==s.cursor
    local sealed=i==5 and s.sky==4
    if c then
      if clear[i] then ui.box(cx-27,cy-27,54,54,.38,1,.83) end
      card(ui,c,cx-24,cy-25,48,50,s.pending[i] and not clear[i],s.clock)
    elseif sealed then
      ui.box(cx-22,cy-16,44,32,.18,.15,.29)
      ui.text("닫힘",cx-22,cy-10,44,"center",14)
    else
      local r=focus and 18 or 12
      g.setColor(.09,.15,.28)
      g.circle("fill",cx,cy,r)
      g.setColor(.46,.71,.96,focus and .96 or .61)
      g.circle("line",cx,cy,r)
      local a=math.sin(s.clock*2+i)
      glow(cx,cy,r,focus and gold or shades[2],.48+a*.16)
      if focus then tint(gold) else g.setColor(.8,.9,1) end
      glint(cx,cy,(focus and 11 or 7)+a)
      g.setColor(1,1,1)
      g.circle("fill",cx,cy,1.6)
    end
    if focus then
      tint(gold)
      for _,dx in ipairs({-1,1}) do
        for _,dy in ipairs({-1,1}) do
          local x,y=cx+dx*26,cy+dy*26
          g.line(x-dx*8,y,x,y,x,y-dy*8)
        end
      end
    end
  end
end

local mint={.46,1,.84}
local mist={.72,.82,1}
local orchid={.83,.66,1}
local function rarity(tier)
  return tier=="전설" and gold or tier=="희귀" and orchid or mint
end
local function lensSlot(s,ui,i,lit)
  local l=s.lenses[i]
  local y=70+(i-1)*34
  local x,cy=233,y+15
  local tone=l and rarity(rank(l)) or shades[2]
  local pulse=lit and (.8+.2*math.sin(s.clock*5+i)) or 0
  ui.box(212,y,406,30,.11+pulse*.09,.17+pulse*.13,.29+pulse*.11)
  g.setColor(.55,.74,.95,.18)
  g.line(246,y+.5,610,y+.5)
  g.setColor(.04,.076,.16)
  g.circle("fill",x,cy,12)
  if l then tint(gold) else g.setColor(.42,.56,.8) end
  g.circle("line",x,cy,11.5)
  if l then
    glow(x,cy,11,tone,.8+pulse)
    tint(tone)
    g.circle("fill",x,cy,6)
    g.setColor(1,1,1)
    glint(x-2,cy-2,3)
    ui.text((lit and "발동  " or "")..explain(l),411,y+5,193,"right",15,lit and mint or mist)
  else
    g.setColor(.4,.55,.79,.64)
    g.circle("line",x,cy,7)
    g.line(320,cy,549,cy)
    glint(560,cy,4)
    g.line(571,cy,603,cy)
  end
  ui.text(i.."   "..(l and rank(l).."  "..l.name or "빈칸"),255,y+5,150,"left",15,tone)
end

local function bar(ui,x,y,w,value)
  ui.box(x,y,w,5,.16,.22,.36)
  if value>0 then ui.box(x,y,math.max(4,math.min(value,1)*w),5,.33,.91,.75) end
end

local function sky(t)
  g.setColor(.04,.06,.135)
  g.rectangle("fill",0,0,640,360)
  for i=1,115 do
    g.setColor(.68,.83,1,.28+.18*math.sin(t+i))
    local x,y=i*157%640,i*59%360
    if i%9==0 then glint(x,y,3+math.sin(i+t))
    else g.circle("fill",x,y,i%3==0 and 1.3 or .7) end
  end
end
-- 제목에서 연습하면 직전 게임의 이어하기 기록을 덮어쓰지 않습니다.
local tutorial={clock=0}
function game.titlePress(key,x,y,ui)
  if tutorial.guide then
    require("guide").press(tutorial,key=="t" and "g" or key,x,y,ui,game)
    return true
  end
  if key=="g" or x and inside(x,y,72,197,496,47) then
    require("guide").open(tutorial)
    return true
  end
  if x and not inside(x,y,72,257,496,47) then return true end
end
function game.title(ui,edition,t,best,muted,resume,warning)
  sky(t)
  if tutorial.guide then
    tutorial.clock=t
    require("guide").draw(tutorial,ui,game,card,chart)
    return
  end
  glow(495,100,121,shades[2],.34)
  for i=1,3 do
    tint(shades[i],.25)
    g.ellipse("line",487,106,102+i*8,36+i*9)
    local a=t*.43+i*2.1
    star({color=i,n=i},487+math.cos(a)*(102+i*8),106+math.sin(a)*(36+i*9),10)
  end
  ui.sprite(489,103+math.sin(t*1.6)*3,127)
  ui.text("최고 기록   "..best.."점      /      "..(muted and "소리 꺼짐" or "소리 켜짐"),57,27,310,"left",14,mint)
  ui.text(edition.title,55,54,321,"left",36,gold)
  ui.text("세 장으로 별을 잇고, 렌즈로 점수를 키워요.",57,117,320,"left",16)
  ui.text("아홉 밤 동안 관측 의뢰를 완수하세요.",57,145,320,"left",16,mist)
  ui.box(72,197,496,47,.39,.29,.20)
  tint(gold) g.rectangle("line",72,197,496,47,6)
  ui.text("G    처음이라면  ·  별 놓기부터 연습",80,207,480,"center",18,gold)
  ui.box(72,257,resume and 239 or 496,47,.05,.4,.44)
  ui.text("Enter    새 게임",72,268,resume and 239 or 496,"center",18)
  if resume then ui.box(330,257,238,47,.24,.27,.46) ui.text("C   이어하기",330,268,238,"center",18) end
  ui.text(warning or "P  일시정지·저장     T  제목으로     M  소리",40,324,560,"center",14,mist)
end

local function rayName(i)
  if i<=3 then return "가로 "..i end
  if i<=6 then return "세로 "..(i-3) end
  return "대각선 "..(i-6)
end
local function tally(s,ui)
  local show=s.show
  local e=show.events[show.index]
  local t=1-show.left/show.duration
  local c=e.final and gold or e.mult and orchid or mint
  local peak=e.final and e.points>=100
  chart(s,ui,show.clear)
  if e.ray then
    local r=rays[e.ray]
    local x,y=node(r[1])
    local u,v=node(r[3])
    tint(c,.34) g.setLineWidth(5) g.line(x,y,u,v) g.setLineWidth(1)
    for _,i in ipairs(r) do
      local a,b=node(i)
      tint(c) g.rectangle("line",a-26,b-26,52,52,6)
      glint(a+21,b-21,6+4*(1-t))
    end
  end
  local title=e.ray and rayName(e.ray) or "이번 관측"
  ui.text(title.."    /    "..show.index.." 단계",18,9,177,"center",15,mist)
  ui.text(s.practice and "배율 실험  ·  기록에 반영되지 않아요" or "이번 밤   "..s.score.." / "..s.target.."점",205,9,408,"right",16)
  ui.box(205,42,417,176,.076,.112,.226)
  glow(411,129,peak and 154 or 97,c,.22+.22*(1-t))
  local n=peak and 55 or e.final and 34 or 14
  for i=1,n do
    local a=i*2.399
    local d=(.48+t*.54)*(.72+(i%7)/22)
    local x,y=411+math.cos(a)*206*d,132+math.sin(a)*89*d
    tint(i%2==0 and gold or c,.9*(1-t))
    if math.abs(x-411)>108 or math.abs(y-132)>36 then
      glint(x,y,(i%4+3)*(1-t*.64))
    end
  end
  ui.text(e.label,215,56,395,"center",21,c)
  if e.final and e.points>=100 then
    for i=1,32 do
      local a=i*2.4
      local r=(.25+.72*t)*(1+(i%4)*.09)
      local x,y=411+math.cos(a)*356*r,124+math.sin(a)*214*r
      tint(i%2==0 and mint or gold,.83*(1-t))
      if math.abs(x-411)>122 or math.abs(y-124)>78 then
        g.line(x,y,x+math.cos(a)*20,y+math.sin(a)*13)
        glint(x,y,5+math.sin(a+t*3)*2)
      end
    end
  end
  local size=(peak and 56 or 45)+math.floor(9*math.max(0,1-4*t))
  ui.text("+"..e.points,217,124-size*.56,392,"center",size)
  local msg=e.final and s.practice and ("기본 18점의 "..(e.points/18).."배") or e.final and (s.score+e.points>=s.target and "목표 달성!" or "목표까지 "..(s.target-s.score-e.points).."점")
    or (e.slot and ("렌즈 "..e.slot.."번 발동") or "별빛 계산 중")
  ui.text(msg,215,180,395,"center",17,c)
  for i=1,3 do
    local l=s.lenses[i]
    local active=e.slot==i
    local x=18+(i-1)*204
    ui.box(x,234,196,59,.11,.17,.29)
    if active then
      tint(c) g.setLineWidth(2) g.rectangle("line",x,234,196,59,6) g.setLineWidth(1)
      glow(x+98,257,40,c,.4)
    end
    if l then
      ui.text(l.name,x+6,239,184,"center",16,rarity(rank(l)))
      ui.text(explain(l),x+6,264,184,"center",14)
    else ui.text("빈 렌즈 칸",x,252,196,"center",15,mist) end
  end
  bar(ui,18,307,604,(show.index-1+t)/#show.events)
  ui.text("Space 또는 화면을 눌러 계산 넘기기",20,323,600,"center",15,mist)
end
local function bonusTip(s)
  return s.sky==3 and "한 색 +6   ·   세 색 +9   ·   두 줄 이상 +5" or "한 색 +9   ·   세 색 +6   ·   두 줄 이상 +5"
end
local function reading(s,ui)
  local log={}
  local _,clear,values=game.preview(s,log)
  chart(s,ui,clear)
  ui.text("렌즈 "..#s.lenses.."/3"..(s.echo and " · 재발동" or ""),212,46,131,"left",14)
  ui.text("덱 "..#s.deck.."   버림 "..#s.discard,347,46,151,"right",14,mist)
  if #s.lenses==0 then
    ui.box(212,71,406,97,.086,.14,.26)
    if #values==0 then
      ui.text("한 줄을 채우면 점수를 얻어요",226,80,378,"left",18,gold)
      ui.text("손패에서 별을 골라 왼쪽 칸에 1~3장 놓아요.",226,110,378,"left",15)
      ui.text("가로·세로·대각선 세 칸을 채우고 관측하세요.",226,136,378,"left",15,mist)
    else
      ui.text(#values.."줄 완성  ·  관측하면 사라져요",226,80,378,"left",18,mint)
      if #values>1 then
        ui.text("완성한 줄은 각각 계산하고",226,109,378,"left",16)
        ui.text("마지막에 교차 보너스 5점을 한 번 더해요.",226,136,378,"left",15,mist)
      else
        for i=1,math.min(2,#log) do
          ui.text(log[i].label.."   →   "..log[i].points.."점",226,83+i*26,378,"left",16)
        end
        if #log==1 then ui.text("두 색은 추가 점수가 없어요.",226,136,378,"left",15,mist) end
      end
    end
  else
    local lit={}
    for _,entry in ipairs(log) do if entry.slot then lit[entry.slot]=true end end
    for i=1,3 do lensSlot(s,ui,i,lit[i]) end
  end
  local preview=#values>0 and ("줄 점수   "..table.concat(values," + ")..(#values>1 and " + 교차 5" or ""))
    or (s.flash>0 and s.last>0 and ("방금 +"..s.last.."점") or bonusTip(s))
  ui.text(preview,212,209,406,"center",14,#values>0 and mint or mist)
  for i,c in ipairs(s.hand) do
    local x=16+(i-1)*65
    if used(s,i) then ui.box(x,232,58,82,.12,.16,.23) ui.text("배치",x,259,58,"center",15,mist)
    else card(ui,c,x,232,58,82,s.selected==i,s.clock) end
    ui.text(i,x,315,58,"center",12)
  end
  local help=s.placed==0 and "1~6 선택  ·  방향키와 Enter로 배치  ·  배치 전에 X로 교환"
    or #values==0 and "아직 0점이에요. 지금 관측하면 별을 남기고 기회 한 번을 써요."
    or "초록 테두리의 별이 점수로 바뀌어요. 확정 전에 다시 누르면 회수해요."
  ui.text(s.tip or help,10,334,620,"center",14,s.tip and gold or mist)
end

local function drawLab(lab,ui)
  if lab.show then tally(lab,ui) return end
  local log={}
  local points,clear=game.preview(lab,log)
  chart(lab,ui,clear)
  ui.text("배율 실험   ·   기록과 소지금은 그대로예요",18,8,450,"left",16,mint)
  ui.text("빨간 별 2, 3, 4   →   기본 18점",209,47,412,"left",20,gold)
  local running=18
  for i,l in ipairs(lab.lenses) do
    local y=85+(i-1)*43
    local line="조건 미달"
    local before=running
    for _,v in ipairs(log) do
      if v.slot==i then
        line=before.." → "..v.points
        running=v.points
      end
    end
    ui.box(206,y,416,39,.11,.16,.29)
    ui.text(i.."  "..l.name..(lab.echo and i==1 and " (두 번)" or ""),216,y+8,164,"left",15,rarity(rank(l)))
    ui.text(explain(l),386,y+9,122,"left",14)
    ui.text(line,510,y+8,102,"right",15,mint)
  end
  ui.text("R로 맨 앞 렌즈를 뒤로 보내고 Z로 첫 렌즈의 재발동을 바꿔 보세요.",15,225,610,"center",16)
  ui.text("초신성은 그 차례에 60점 이상이어야 해요.    지금 "..(points/18).."배",15,253,610,"center",16,gold)
  labButtons(lab,function(k,x,y,w,h,label)
    if k=="space" then ui.box(x,y,w,h,.06,.4,.42) else ui.box(x,y,w,h,.16,.23,.39) end
    ui.text(label,x+6,y+h/2-11,w-12,"center",16)
  end)
end

function game.draw(s,ui)
  sky(s.clock)
  if s.lab then drawLab(s.lab,ui) return end
  if s.guide then require("guide").draw(s,ui,game,card,chart) return end
  if s.show then tally(s,ui) return end
  if s.album then
    local count=0
    for _,l in ipairs(catalog) do if s.seen[l.id] then count=count+1 end end
    ui.text("렌즈 도감   "..count.." / "..#catalog,20,16,400,"left",22)
    ui.text(s.album.." / "..math.max(1,math.ceil(#catalog/6)),434,19,184,"right",17)
    for i=1,6 do
      local l=catalog[(s.album-1)*6+i]
      if l then
        local x,y=20+(i-1)%2*306,59+math.floor((i-1)/2)*74
        ui.box(x,y,294,66,.12,.19,.30)
        ui.text(rank(l).."  "..l.name,x+12,y+7,191,"left",17,rarity(rank(l)))
        ui.text(s.seen[l.id] and "발견" or "미발견",x+207,y+8,75,"right",14)
        ui.text(explain(l).."   /   "..l.cost.."원",x+12,y+36,266,"left",15)
      end
    end
  elseif s.phase=="invite" then
    ui.prop(83,71+math.sin(s.clock*2)*4,52)
    ui.prop(557,71-math.sin(s.clock*2)*4,52)
    ui.text("유리별 관측소      /      "..s.night.."번째 밤",40,16,560,"center",18)
    ui.text(names[s.contract],40,52,560,"center",30)
    ui.text(weather[s.sky],40,97,560,"center",18)
    ui.text("카드 3장으로 한 줄을 켜세요.  네 번 관측해 목표 점수에 도전합니다.",28,137,584,"center",16)
    ui.text(s.tip or bonusTip(s),28,159,584,"center",15,mint)
    if s.night>1 then ui.text("보유 "..s.money.."원     /     렌즈 "..#s.lenses.."개     /     누적 "..s.total.."점",315,193,305,"center",17) end

  elseif s.phase=="play" then
    tint(gold)
    g.circle("fill",28,19,8)
    g.setColor(.045,.073,.146)
    g.circle("fill",31,16,7)
    ui.text(s.night.." / 9 밤      "..s.score.." / "..s.target.."점",43,8,154,"left",17)
    ui.text(weather[s.sky],212,9,197,"left",15)
    for i=1,math.min(5,s.left) do
      tint(gold)
      glint(495-i*13,19,6)
    end
    ui.text("관측 "..s.left.."번   ·   "..s.money.."원",493,8,125,"right",16)
    bar(ui,18,34,599,s.score/s.target)
    reading(s,ui)
  else
    ui.text("별빛 공방   "..s.night.."밤 성공  +"..s.earned.."원",18,6,315,"left",19)
    ui.text("보유 "..s.money.."원",337,7,161,"right",18,gold)
    local equipped={}
    for i,l in ipairs(s.lenses) do equipped[i]=l.name end
    ui.text("장착  "..(#equipped==0 and "없음" or table.concat(equipped,"  /  ")),20,161,596,"left",16)
    local example=s.sample and "직전 "..rayName(s.sample.ray).." 점수" or "예시  ·  빨간 별 2, 3, 4"
    ui.text(example.."   →   "..(#s.lenses==3 and "첫 렌즈를 팔고 구입할 때" or "새 렌즈를 추가할 때"),20,183,596,"left",14,mist)
    card(ui,s.deck[s.edit],71,208,44,58,false,s.clock)
    ui.text(s.edit.." / "..#s.deck,18,268,149,"center",14)
    if s.star then card(ui,s.star,405,212,46,60,false,s.clock) end
    local nextNight=s.night+1
    local forecast=nextNight%3==0 and 1+nextNight/3 or 1
    ui.text("다음 밤     "..weather[forecast],18,298,379,"left",15)
    ui.text(s.tip or "방향키로 별 선택   ·   판매가는 구입가의 절반",18,320,379,"left",14,s.tip and gold or mist)
  end
  buttons(s,function(_,x,y,w,h,label,active,sub,compare,tier)
    if active then
      ui.box(x,y,w,h,.36,.84,.76)
      ui.box(x+1,y+1,w-2,h-2,.066,.37,.39)
    else
      ui.box(x,y,w,h,.27,.36,.55)
      ui.box(x+1,y+1,w-2,h-2,.16,.23,.39)
    end
    if tier then
      tint(rarity(tier)) g.rectangle("line",x,y,w,h,6)
      ui.text(label,x+5,y+4,w-10,"center",15,rarity(tier))
      ui.text(sub,x+5,y+28,w-10,"center",14)
      ui.text(compare,x+5,y+51,w-10,"center",15,mint)
    else
      ui.text(label,x+5,y+h/2-11,w-10,"center",h<30 and 14 or 16)
    end
  end)
end

return game
