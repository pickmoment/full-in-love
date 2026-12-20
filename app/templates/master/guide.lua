-- 실전 덱과 난수를 건드리지 않는 고정 예시입니다. 연습 도중에도 저장할 수 있습니다.
local guide={}
local titles={"별 세 장으로 한 줄 만들기","가운데 한 장으로 두 줄 켜기","렌즈 순서 바꾸기","아홉 밤을 보내는 법"}
local gold={1,.82,.45}
local mint={.41,1,.82}
local mist={.72,.81,.99}
local peach={1,.63,.46}
local positions={"가운데 줄 왼쪽","정중앙","가운데 줄 오른쪽"}
local stars={{color=1,n=2},{color=1,n=3},{color=1,n=4},{color=2,n=5},{color=3,n=6},{color=2,n=1}}

local secondHand={{color=2,n=2},stars[2],{color=3,n=4},{color=1,n=5},{color=2,n=6},stars[6]}

local function page(s,n)
  s.guide={page=n,count=0,cursor=n==2 and 5 or 4}
end
function guide.open(s) page(s,1) end

local function nextCard(d)
  if d.page==1 and d.count<3 then return d.count+1 end
  if d.page==2 and d.count==0 then return 2 end
end

-- 처음 배우는 중에는 실습 파일의 점수 함수가 비어 있어도 예시를 끝까지 진행합니다.
local function example(d,clock)
  local board={grid={},hand=d.page==2 and secondHand or stars,pending={},sky=1,clock=clock,cursor=d.cursor}
  local clear={}
  if d.page==1 then
    for i=1,d.count do board.pending[3+i]=i end
  elseif d.page==2 then
    board.grid[2],board.grid[8]=stars[4],stars[5]
    board.grid[4],board.grid[6]=stars[1],stars[3]
    if d.count==1 then board.pending[5]=2 end
  else
    board.grid[4],board.grid[5],board.grid[6]=stars[1],stars[2],stars[3]
  end
  if not nextCard(d) then
    clear[4],clear[5],clear[6]=true,true,true
    if d.page==2 then clear[2],clear[8]=true,true end
    board.cursor=0
  end
  return board,clear
end

local function inside(x,y,a,b,w,h)
  return x>=a and x<a+w and y>=b and y<b+h
end
local function buttons(d,on)
  on("g",512,4,112,33,"G   닫기")
  if d.page<=2 then
    on("backspace",418,229,204,35,d.page==1 and "처음부터" or "이전 연습")
    local ready=not nextCard(d)
    local label=d.page==1 and "관측 +18" or "관측 +43"
    on(ready and "space" or "return",418,273,204,42,ready and "Space  "..label or "Enter  배치",true)
  else
    on("backspace",18,301,128,42,"<   이전")
    if d.page==3 then on("r",155,301,200,42,"R   렌즈 회전",not d.tried) end
    on("space",364,301,258,42,d.page==3 and "Space   다음" or "Space   연습 마치기",d.page==4 or d.tried)
  end
end

function guide.press(s,key,x,y,ui,game)
  local d=s.guide
  local idx=nextCard(d)
  d.note=nil
  if key=="pointer" then
    buttons(d,function(k,a,b,w,h)
      if inside(x,y,a,b,w,h) then key=k end
    end)
    if key=="pointer" and d.page<=2 then
      for i=1,6 do
        if inside(x,y,16+(i-1)*65,232,58,82) then key=tostring(i) end
      end
      for i=1,9 do
        if inside(x,y,20+(i-1)%3*58,45+math.floor((i-1)/3)*58,54,54) then
          d.cursor,key=i,"return"
        end
      end
    end
  end
  if key=="g" then s.guide=nil return end
  if key=="backspace" then page(s,math.max(1,d.page-1)) return end
  if idx then
    local target=idx+3
    if tonumber(key) then
      d.cursor=target
      if tonumber(key)~=idx then d.note="금색 테두리의 "..idx.."번 카드를 골라 보세요."
      else d.note=positions[idx].." 칸을 누르세요." end
    elseif key=="return" then
      if d.cursor~=target then
        d.cursor=target
        d.note="이번에는 "..positions[idx].." 칸이에요."
        return
      end
      d.count=d.count+1
      if nextCard(d) then d.cursor=nextCard(d)+3
      else ui.reward(105,130) end
    elseif key=="space" then d.note="먼저 "..positions[idx].."에 별을 놓으세요."
    elseif key=="left" then d.cursor=(d.cursor-2)%9+1
    elseif key=="right" then d.cursor=d.cursor%9+1
    elseif key=="up" then d.cursor=(d.cursor-4)%9+1
    elseif key=="down" then d.cursor=(d.cursor+2)%9+1 end
    return
  end
  if d.page==3 and key=="r" then
    d.reverse,d.tried=not d.reverse,true
    ui.reward(295,260)
    return
  end
  if d.page>=3 and key=="left" then page(s,d.page-1) return end
  if key=="space" or key=="return" or key=="right" then
    if d.page==3 and not d.tried then d.note="먼저 R로 두 렌즈의 순서를 바꿔 보세요."
    elseif d.page==4 then s.guide=nil
    else page(s,d.page+1) end
  end
end

local function lesson(ui,d)
  local idx=nextCard(d)
  local function row(y,text,color,size) ui.text(text,220,y,392,"left",size or 16,color) end
  if d.page==1 then
    row(51,"카드의 숫자가 별의 밝기예요.",gold,20)
    row(87,"가로·세로·대각선에 별이 세 개면 한 줄이에요.")
    row(114,idx and "먼저 빨간 별 2, 3, 4를 한 줄에 놓아 보세요." or "한 색이면 +9점, 세 색이면 +6점, 두 색이면 +0점.")
    if idx then
      row(151,idx.."번 별  "..stars[idx].n.."   →   "..positions[idx],mint,19)
      row(184,d.note or "선택된 카드를 빈칸에 놓으려면 칸을 누르세요.",d.note and peach or mist)
    else
      row(149,"2 + 3 + 4  +  한 색 9  =  18점",mint,21)
      row(184,"관측을 누르면 점수를 얻고 완성된 줄이 사라져요.",mist)
    end
  else
    row(51,"두 줄이 가운데 별을 같이 써요.",gold,20)
    if idx then
      row(87,"완성되지 않은 줄의 별은 다음 차례까지 남아요.")
      row(114,"두 차례에 걸쳐 두 장씩 놓아 둔 예시예요.")
      row(151,"2번 별  3   →   정중앙",mint,19)
      row(184,d.note or "한 번의 관측으로 가로와 세로를 완성해 보세요.",d.note and peach or mist)
    else
      row(87,"가로   2 + 3 + 4  +  한 색 9  =  18점")
      row(114,"세로   5 + 3 + 6  +  세 색 6  =  20점")
      row(149,"18 + 20  +  두 줄 보너스 5  =  43점",mint,20)
      row(184,"두 줄 이상 보너스는 한 번만 더해요.",mist)
    end
  end
end

function guide.draw(s,ui,game,card,chart)
  local d=s.guide
  local clock=s.clock or 0
  ui.text("연습 "..d.page.." / 4",18,8,91,"left",16,mint)
  ui.text(titles[d.page],112,5,389,"left",20)
  if d.page<=3 then
    local board,clear=example(d,clock)
    chart(board,ui,clear)
    ui.box(204,42,418,176,.078,.13,.24)
    if d.page<=2 then
      lesson(ui,d)
      for i,c in ipairs(board.hand) do
        local x=16+(i-1)*65
        if d.page==1 and i<=d.count or d.page==2 and i==2 and d.count==1 then
          ui.box(x,232,58,82,.11,.16,.25)
          ui.text("배치",x,260,58,"center",14,mist)
        else card(ui,c,x,232,58,82,i==nextCard(d),clock) end
        ui.text(i,x,315,58,"center",13,mist)
      end
      ui.text("실전에서는 1~6으로 선택하고 방향키와 Enter로 놓아요. 연습은 기록에 반영되지 않아요.",16,335,608,"center",14,mist)
    else
      ui.text("먼저 더한 뒤 곱하면 유리해요.",220,53,388,"left",20,gold)
      ui.text("한 색 18점에 렌즈를 장착 순서대로 적용해요.",220,93,387,"left",16)
      ui.text(d.reverse and "쌍성  ×2    →    잔광  +4" or "잔광  +4    →    쌍성  ×2",220,126,387,"left",17,mist)
      ui.text(d.reverse and "18 × 2  +  4  =  40점" or "(18 + 4) × 2  =  44점",220,163,387,"left",23,mint)
      ui.text("잔광은 4점을 더하고, 쌍성은 한 색으로 만든 줄을 두 배로 만들어요.",18,227,604,"center",16)
      ui.text(d.note or (d.tried and "잔광을 먼저 쓰면 44점, 쌍성을 먼저 쓰면 40점이에요." or "R을 누르면 첫 렌즈가 맨 뒤로 가요. 결과를 비교해 보세요."),18,259,604,"center",16,d.note and peach or gold)
    end
  else
    local lines={
      {"의뢰","목표 점수에 닿으면 그 밤은 성공이에요.","처음에는 일반 의뢰를 고르세요. 특별 의뢰는 목표와 보상이 커요."},
      {"관측","한 번에 1~3장씩, 기본 네 번 관측해요.","배치 전 X로 교환해요. 놓은 별은 확정 전에 다시 눌러 회수해요."},
      {"공방","남은 관측 횟수만큼 돈을 더 받아요.","렌즈를 사거나 별의 색과 밝기를 바꿔 다음 밤에 대비하세요."},
      {"기후","세 번째 밤마다 규칙이 달라져요.","안개는 대각선 제외, 백야는 색 보너스 교환, 식은 중앙 봉쇄예요."},
    }
    for i,v in ipairs(lines) do
      local y=42+(i-1)*63
      ui.box(18,y,604,58,.078,.13,.24)
      ui.text(v[1],24,y+15,76,"center",18,gold)
      ui.text(v[2],107,y+4,501,"left",17)
      ui.text(v[3],107,y+31,501,"left",14,mist)
    end
    ui.text("G로 다시 볼 수 있어요.",155,311,200,"center",15,mint)
  end
  buttons(d,function(_,x,y,w,h,label,active)
    if active then ui.box(x,y,w,h,.045,.41,.41) else ui.box(x,y,w,h,.15,.23,.38) end
    ui.text(label,x+5,y+h/2-11,w-10,"center",16)
  end)
end
return guide
