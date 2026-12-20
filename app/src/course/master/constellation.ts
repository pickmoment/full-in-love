import type { Master } from './types.ts'

export const constellation: Master = {
  title: '유리별 관측소',
  genre: '카드 조합 · 점수 설계',
  pitch: '별 세 장으로 가로·세로·대각선을 켜세요. 렌즈를 조립해 아홉 밤의 관측 의뢰를 해결합니다.',
  controls:
    'G 규칙 연습 · F 의뢰 화면에서 배율 실험 · 1~6 선택 · 방향키와 Enter 배치 · Space 관측/연출 넘기기 · X 교환 · R 회전 · Z 소모품 · 터치',
  play: [
    'G로 규칙 연습 · 일반 의뢰부터 시작해 보세요.',
    '별 세 장을 한 줄로 놓고 관측해 목표 점수를 넘기세요.',
    '공방에서 렌즈를 사고 순서를 바꿔 아홉 번째 밤을 넘기세요.',
  ],
  accent: [0.4, 0.82, 0.86],
  tuning:
    '렌즈의 효과량과 가격, 공방 추첨 가중치를 바꿉니다. mono와 mixed는 배수, add는 고정 점수입니다. 새 태그는 고정 점수로 계산합니다.',
  labels: ['효과량', '가격', '추첨 가중치'],
  rows: [
    { id: 'after', name: '잔광', tag: 'add', power: 4, cost: 4, weight: 10 },
    { id: 'binary', name: '쌍성', tag: 'mono', power: 2, cost: 7, weight: 6 },
    { id: 'halo', name: '무지개', tag: 'mixed', power: 2, cost: 7, weight: 6 },
    { id: 'odd', name: '홀수 파동', tag: 'odd', power: 8, cost: 5, weight: 8 },
    { id: 'even', name: '짝수 파동', tag: 'even', power: 8, cost: 5, weight: 8 },
    { id: 'giant', name: '거성', tag: 'high', power: 9, cost: 6, weight: 7 },
    { id: 'dwarf', name: '작은 불씨', tag: 'low', power: 9, cost: 4, weight: 7 },
    { id: 'axis', name: '자오선', tag: 'center', power: 9, cost: 5, weight: 8 },
    { id: 'horizon', name: '수평선', tag: 'row', power: 7, cost: 5, weight: 9 },
    { id: 'zenith', name: '천정', tag: 'column', power: 7, cost: 5, weight: 9 },
    { id: 'slope', name: '유성우', tag: 'diagonal', power: 2, cost: 6, weight: 7 },
    { id: 'dawn', name: '여명', tag: 'last', power: 3, cost: 6, weight: 6 },
    { id: 'dusk', name: '황혼', tag: 'first', power: 12, cost: 5, weight: 7 },
    { id: 'blue', name: '바다', tag: 'blue', power: 5, cost: 5, weight: 8 },
    { id: 'red', name: '불꽃', tag: 'red', power: 5, cost: 5, weight: 8 },
    { id: 'green', name: '이끼', tag: 'green', power: 5, cost: 5, weight: 8 },
    { id: 'twin', name: '메아리', tag: 'twin', power: 10, cost: 6, weight: 7 },
    { id: 'ladder', name: '은빛 계단', tag: 'ascending', power: 3, cost: 7, weight: 5 },
    { id: 'spectrum', name: '빛의 계단', tag: 'spectrum', power: 5, cost: 8, weight: 4 },
    { id: 'mirror', name: '거울 호수', tag: 'mirror', power: 4, cost: 8, weight: 5 },
    { id: 'eclipse', name: '월식', tag: 'eclipse', power: 5, cost: 8, weight: 5 },
    { id: 'orbit', name: '황금 궤도', tag: 'orbit', power: 10, cost: 11, weight: 2 },
    { id: 'triplet', name: '삼중성', tag: 'triplet', power: 12, cost: 10, weight: 2 },
    { id: 'quasar', name: '초신성', tag: 'quasar', power: 10, cost: 12, weight: 2 },
  ],
  lessons: [
    {
      title: '시드로 같은 밤 재현하기',
      fn: 'game.random',
      why: '같은 의뢰를 반복해 보려면 난수가 재현되어야 해요.',
      task: 'seed에 48271을 곱해 2147483647로 나눈 나머지를 저장하고 1부터 n까지의 번호를 돌려주세요.',
      hint: '나머지에 1을 더해 Lua 배열의 첫 번호와 맞추세요.',
      check: '시드 1의 첫 값은 48271, 여섯 칸 중 두 번째예요.',
      initial: 'return 1',
      code: `s.seed = (s.seed * 48271) % 2147483647
return 1 + s.seed % n`,
      test: `local s={seed=1}
expect("첫 번호",rules.random(s,6),2)
expect("시드 갱신",s.seed,48271)
expect("한 칸",rules.random(s,1),1)`,
    },
    {
      title: '세 종류의 시작 덱',
      fn: 'game.deck',
      why: '중복 카드도 한 장씩 다루려면 발급 번호가 필요해요.',
      task: '세 색에 밝기 1~6을 배치해 18장을 만드세요. 2번 덱은 앞 네 장을 파랑(2)으로, 3번 덱은 1·3·5 반복으로 바꾸세요.',
      hint: '색은 math.ceil(i/6), 밝기는 (i-1)%6+1이에요.',
      check: '파란 덱에는 파란 별이 열 장이에요.',
      initial: 'local t={} for i=1,18 do t[i]={uid=i,color=1,n=3} end return t',
      code: `local cards = {}
for i=1,18 do
  local color=math.ceil(i/6)
  local n=1+(i-1)%6
  if mode==2 and i<=4 then color=2 end
  if mode==3 then n=1+2*((i-1)%3) end
  cards[i]={uid=i,color=color,n=n}
end
return cards`,
      test: `local a,b,c=rules.deck(1),rules.deck(2),rules.deck(3)
expect("카드 수",#a,18) expect("끝 번호",a[18].uid,18)
expect("표준 색",a[13].color,3) expect("표준 밝기",a[6].n,6)
local n=0 for _,v in ipairs(b) do if v.color==2 then n=n+1 end end
expect("파란 별",n,10) expect("홀수 덱",c[6].n,5)`,
    },
    {
      title: '버린 별만 다시 섞기',
      fn: 'game.refill',
      why: '공개된 카드가 다시 손에 들어오면 같은 별이 두 곳에 생겨요.',
      task: '손패를 6장까지 채우고 덱이 비면 버린 카드만 섞으세요. 두 더미가 모두 비면 멈추세요.',
      hint: 's.deck,s.discard=s.discard,{}로 옮기고 shuffle(s,s.deck)을 호출해요.',
      check: '남은 별이 두 장이면 두 장까지만 채워져요.',
      initial: 'while #s.hand<6 and #s.deck>0 do table.insert(s.hand,table.remove(s.deck)) end',
      code: `while #s.hand<6 do
  if #s.deck==0 then
    if #s.discard==0 then break end
    s.deck,s.discard=s.discard,{}
    shuffle(s,s.deck)
  end
  table.insert(s.hand,table.remove(s.deck))
end`,
      test: `local s={seed=3,hand={},deck={1},discard={2,3}}
rules.refill(s) expect("세 장",#s.hand,3) expect("소진",#s.discard,0)
s.deck={4,5,6,7} rules.refill(s) expect("손패 한도",#s.hand,6) expect("남은 덱",#s.deck,1)`,
    },
    {
      title: '별빛 세 색의 보너스',
      fn: 'game.bonus',
      why: '모두 같거나 모두 다른 색에 서로 다른 가치를 부여해요.',
      task: '한 색은 9, 세 색은 6, 두 색은 0점이에요. 백야(sky 3)에는 9와 6을 맞바꾸세요.',
      hint: '세 색은 a와 c까지 서로 달라야 해요.',
      check: '빨강·파랑·빨강에는 보너스가 없어요.',
      initial: 'return 0',
      code: `if a==b and b==c then return sky==3 and 6 or 9 end
if a~=b and b~=c and c~=a then return sky==3 and 9 or 6 end
return 0`,
      test: `expect("한 색",rules.bonus(1,1,1,1),9)
expect("세 색",rules.bonus(3,1,2,1),6)
expect("두 색",rules.bonus(2,1,2,3),0)
expect("백야",rules.bonus(3,2,1,3),9)`,
    },
    {
      title: '기후에 따라 막히는 줄',
      fn: 'game.eligible',
      why: '계절이 끝나면 평소와 다른 배치가 유리해요.',
      task: '가로 1~3, 세로 4~6, 대각선 7~8 중 안개(2)는 대각선을, 식(4)은 중앙을 지나는 줄을 막으세요.',
      hint: '중앙을 지나는 줄은 2·5·7·8번이에요.',
      check: '식에는 바깥 네 줄이 남아요.',
      initial: 'return true',
      code: `if sky==2 then return ray<=6 end
if sky==4 then return ray~=2 and ray~=5 and ray<=6 end
return true`,
      test: `expect("안개",rules.eligible(8,2),false)
expect("맑음",rules.eligible(7,1),true)
local n=0 for i=1,8 do if rules.eligible(i,4) then n=n+1 end end expect("바깥 줄",n,4)
expect("가운데 열",rules.eligible(5,4),false)`,
    },
    {
      title: '세 장까지 배치하고 회수하기',
      fn: 'game.stage',
      why: '확정 전에 여러 배치를 시험할 수 있어야 해요.',
      task: '기존 별과 봉쇄된 중앙을 보호하고 pending에 손패 번호를 세 개까지 넣으세요. 다시 누르면 회수하고, 배치 뒤에는 다음 미사용 별을 고르세요.',
      hint: 'used(s,i)는 이미 배치한 손패의 칸을 찾아요. 빈칸은 false예요.',
      check: '네 번째 배치는 막히고 한 장을 회수하면 다시 놓을 수 있어요.',
      initial:
        'if not s.grid[cell] and not used(s,s.selected) and not s.pending[cell] then s.pending[cell]=s.selected s.placed=s.placed+1 return true end return false',
      code: `if s.grid[cell] or cell==5 and s.sky==4 then return false end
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
return true`,
      test: `local s=rules.new(2) rules.start(s,false) s.sky=4
expect("중앙",rules.stage(s,5),false)
for i=1,3 do rules.stage(s,i) end expect("세 장",s.placed,3)
expect("네 장 금지",rules.stage(s,4),false)
rules.stage(s,2) expect("회수",s.placed,2) expect("선택 복구",s.selected,2)`,
    },
    {
      title: '효과 태그로 렌즈 판정하기',
      fn: 'game.lens',
      why: '공방의 데이터 한 줄이 실제 게임 규칙을 바꾸게 해요.',
      task: 'descriptions 표의 조건에 따라 power를 더하거나 곱하세요. 세 색별 렌즈는 해당 개수에 비례하고, 모르는 태그는 더하기로 처리하세요.',
      hint: 'line 함수의 ctx에서 같은 색 여부, 줄 번호, 밝기 합과 색별 수를 읽어요.',
      check: '쌍성은 한 색에서만 두 배가 돼요.',
      initial: 'return points',
      code: `local k,p=l.tag,l.power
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
return points`,
      test: `expect("쌍성",rules.lens(10,{tag="mono",power=2},{mono=true}),20)
expect("조건 미달",rules.lens(10,{tag="mono",power=2},{mono=false}),10)
expect("색 개수",rules.lens(10,{tag="blue",power=3},{blue=2}),16)
expect("새 태그",rules.lens(10,{tag="test",power=4},{}),14)
if rules.compare then
expect("한 색 오름차순",rules.lens(18,{tag="orbit",power=10},{mono=true,up=true}),180)
expect("초신성 발동",rules.lens(60,{tag="quasar",power=10},{}),600)
end`,
    },
    {
      title: '더하기와 곱하기의 순서',
      fn: 'game.apply',
      why: '같은 렌즈도 배치 순서가 바뀌면 점수가 달라져요.',
      task: '장착 순서대로 effect(points,l,ctx,i,false)를 호출하세요. repeatFirst면 첫 렌즈를 true로 한 번 더 발동하세요. effect가 상한과 연출을 기록해요.',
      hint: 'ipairs로 순서를 유지하고 중첩 반복 대신 인덱스 1을 확인하세요.',
      check: '18점에 +4 후 ×2는 44점, 반대로는 40점이에요.',
      initial: 'return points',
      code: `for i,l in ipairs(order) do
  points=effect(points,l,ctx,i,false)
  if i==1 and repeatFirst then points=effect(points,l,ctx,i,true) end
end
return points`,
      test: `local a,b={tag="add",power=4},{tag="mono",power=2}
expect("먼저 더하기",rules.apply(18,{a,b},{mono=true},false),44)
expect("먼저 곱하기",rules.apply(18,{b,a},{mono=true},false),40)
expect("한 번 더",rules.apply(18,{a,b},{mono=true},true),52)
if rules.compare then local ctx={mono=true,log={}} rules.apply(18,{a,b},ctx,true) expect("연출 기록",#ctx.log,3) end
expect("점수 상한",rules.apply(9000000,{b},{mono=true},true),9999999)`,
    },
    {
      title: '교차한 줄을 동시에 계산하기',
      fn: 'game.preview',
      why: '첫 줄을 지우고 나면 다음 줄의 교차점을 잃어요.',
      task: 'grid와 pending을 새 표에 합치고 rays의 유효한 완성 줄마다 line(s,id,a,b,c,log)으로 점수를 계산하세요. log가 있으면 교차 보너스도 기록하세요. 두 줄 이상이면 5점을 더하고 총점·제거할 칸 집합·줄별 값을 반환하세요.',
      hint: '공유 칸은 clear[idx]=true로 기록해요. 미리보기는 원본을 바꾸지 않아요.',
      check: '1짜리 다섯 별의 십자는 12+12+5점이에요.',
      initial: 'return 0,{},{}',
      code: `local board,clear,values={},{},{}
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
return score,clear,values`,
      test: `local s=rules.new(4) rules.start(s,false)
for _,i in ipairs({2,4,5,6,8}) do s.grid[i]={n=1,color=1} end
local total,clear,lines=rules.preview(s)
expect("교차",total,29) expect("두 줄",#lines,2)
if rules.compare then local log={} rules.preview(s,log) expect("교차 기록",log[#log].points,29) end
local n=0 for _ in pairs(clear) do n=n+1 end expect("다섯 장",n,5)
expect("원본 보존",s.grid[5].n,1)`,
    },
    {
      title: '교환권의 사용 시점',
      fn: 'game.exchange',
      why: '별을 배치한 뒤 손패의 순서를 바꾸면 다른 별로 계산돼요.',
      task: '배치 전, 교환권과 선택한 카드가 있을 때만 한 장을 버리고 다시 채우세요. 성공 여부를 반환하세요.',
      hint: 'table.remove로 빼낸 카드를 s.discard에 넣으세요.',
      check: '배치 중에는 교환권이 줄지 않아요.',
      initial: 'return false',
      code: `if s.swaps<=0 or s.placed>0 or not s.hand[s.selected] then return false end
table.insert(s.discard,table.remove(s.hand,s.selected))
s.swaps=s.swaps-1
game.refill(s)
return true`,
      test: `local s=rules.new(5) rules.start(s,false) local uid=s.hand[1].uid
expect("교환",rules.exchange(s),true) expect("버린 번호",s.discard[1].uid,uid)
expect("손패 수",#s.hand,6) rules.stage(s,1)
expect("배치 중 금지",rules.exchange(s),false) expect("교환권",s.swaps,1)`,
    },
    {
      title: '확정한 별만 더미로 이동하기',
      fn: 'game.settle',
      why: '계산 결과를 실제 카드 위치와 일치시켜야 해요.',
      task: '미리보기 후 예약한 별을 보드에 옮기고, 완성 줄의 별만 버리세요. 사용한 손패 번호를 뒤에서부터 지우고 clearStage를 호출한 뒤 점수를 반환하세요.',
      hint: '앞에서부터 지우면 뒤 카드의 번호가 밀려요.',
      check: '교차점을 한 번만 버리고 보드에 놓은 다른 별은 남겨요.',
      initial: 'local points=game.preview(s) clearStage(s) return points',
      code: `local score,clear=game.preview(s)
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
return score`,
      test: `local s=rules.new(6) rules.start(s,false)
for _,i in ipairs({2,4,6,8}) do s.grid[i]={n=1,color=1} end
s.hand[1]={n=1,color=1} rules.stage(s,5) rules.stage(s,1)
expect("교차 확정",rules.settle(s),29) expect("중복 방지",#s.discard,5)
expect("남은 손패",#s.hand,4) expect("미완성 유지",not not s.grid[1],true)
expect("예약 해제",s.placed,0)`,
    },
    {
      title: '특별 의뢰의 추가 보상',
      fn: 'game.payment',
      why: '높은 목표를 고르거나 관측 기회를 아껴 수입을 늘려요.',
      task: '기본 5원에 남은 기회당 1원, 특별 의뢰면 4원을 더하세요.',
      hint: 'risk가 true일 때만 4원을 보태요.',
      check: '두 번 남긴 특별 의뢰는 11원이에요.',
      initial: 'return 5',
      code: `return 5+left+(risk and 4 or 0)`,
      test: `expect("일반",rules.payment(1,false),6)
expect("특별",rules.payment(2,true),11)
expect("마지막",rules.payment(0,false),5)`,
    },
    {
      title: '가중치로 공방 상품 뽑기',
      fn: 'game.pick',
      why: '상품마다 등장 빈도를 조절하고 판매하지 않을 렌즈를 제외해요.',
      task: 'weight 합이 0이면 nil을 돌려주세요. 그 외에는 game.random으로 표 한 장을 뽑아 누적 구간에 해당하는 번호를 찾으세요.',
      hint: '앞 상품부터 가중치를 빼서 처음 0 이하가 된 곳이 당첨이에요.',
      check: '가중치가 0인 상품은 나오지 않아요.',
      initial: 'if #options>0 then return 1 end',
      code: `local total=0
for _,v in ipairs(options) do total=total+v.weight end
if total==0 then return nil end
local ticket=game.random(s,total)
for i,v in ipairs(options) do
  ticket=ticket-v.weight
  if ticket<=0 then return i end
end`,
      test: `local s={seed=2}
expect("품절",rules.pick(s,{{weight=0}}),nil)
expect("유일한 후보",rules.pick(s,{{weight=0},{weight=3},{weight=0}}),2)
expect("빈 목록",rules.pick(s,{}),nil)`,
    },
    {
      title: '렌즈를 한 번만 구매하기',
      fn: 'game.buy',
      why: '같은 버튼을 두 번 눌러도 보유 금액과 장착 목록이 맞아야 해요.',
      task: '상품·잔액·장착 한도를 확인하고 결제하세요. 성공하면 seen에 ID를 기록하고 해당 칸만 false로 비우세요.',
      hint: 'lenses[s.offers[i]]에서 상품을 읽고 변경 전에 실패 조건을 확인해요.',
      check: '매진된 칸을 눌러도 추가 결제가 없어요.',
      initial: 'return false',
      code: `local l=lenses[s.offers[i]]
if not l or #s.lenses>=3 or s.money<l.cost then return false end
s.money=s.money-l.cost
s.lenses[#s.lenses+1]=l
s.seen[l.id]=true
s.offers[i]=false
return true`,
      test: `local rows=require("assets.catalog").rows
local s=rules.new(1) s.offers={} expect("없는 상품",rules.buy(s,1),false)
if rows[1] then
  s.offers[1]=rows[1].id s.money=rows[1].cost
  expect("구매",rules.buy(s,1),true) expect("재구매",rules.buy(s,1),false)
  expect("잔액",s.money,0) expect("발견",s.seen[rows[1].id],true)
end`,
    },
    {
      title: '원본을 지키며 덱 개조하기',
      fn: 'game.modify',
      why: '색 변경과 복제가 원본과 복제본에 따로 반영되어야 해요.',
      task: '선택한 카드에 C 색 변경 2원, U 밝기 증가 3원(최대 12), X 제거 2원(최소 12장), D 복제 4원을 구현하세요.',
      hint: '새 uid를 발급한 뒤 값만 복사하세요. 제거한 뒤에는 인덱스를 다시 맞춰요.',
      check: '복제한 별의 색을 바꿔도 원본은 그대로예요.',
      initial: 'return',
      code: `local c=s.deck[s.edit]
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
end`,
      test: `local s=rules.new(1) s.deck=rules.deck(1) s.edit=1 s.money=20
rules.modify(s,"d") expect("복제",#s.deck,19) expect("새 번호",s.deck[19].uid,19)
s.edit=19 rules.modify(s,"c") expect("원본 유지",s.deck[1].color,1)
for i=1,9 do rules.modify(s,"x") end expect("최소 크기",#s.deck,12)
expect("잔액",s.money,0)`,
    },
    {
      title: '관측 결과와 밤의 종료 연결하기',
      fn: 'game.observe',
      why: '확정을 단 한 번 처리하고 다음 밤이나 결과 화면으로 넘어가요.',
      task: '플레이 중 별을 놓았을 때만 settle을 호출하세요. 횟수와 점수를 갱신하고 재발동을 끄세요. 효과를 재생한 뒤 refill과 finish로 마무리하세요.',
      hint: '총점과 이번 밤의 점수는 따로 누적해요. finish는 마지막 관측의 점수를 받은 뒤 불러요.',
      check: '마지막 기회에도 목표에 닿으면 공방으로 이동해요.',
      initial:
        'if s.placed>0 then local v=game.settle(s) s.score=s.score+v s.left=s.left-1 game.refill(s) finish(s) end',
      code: `if s.phase~="play" or s.placed==0 or s.outcome then return end
local points=game.settle(s)
s.left,s.turn,s.echo=s.left-1,s.turn+1,false
s.score,s.total=s.score+points,s.total+points
s.last,s.flash=points,0.8
if points>0 then ui.reward(102,137) else ui.impact(102,137) end
game.refill(s)
finish(s)`,
      test: `local s=rules.new(1) rules.start(s,false)
rules.observe(s,ui) expect("빈 관측",s.left,4)
s.target,s.left=12,1
for i=1,3 do s.hand[i]={uid=100+i,n=1,color=1} rules.stage(s,i) end
rules.observe(s,ui) expect("마지막 관측",s.phase,"shop")
expect("누적",s.total,12) expect("수입",s.money,9)
rules.observe(s,ui) expect("한 번만 지급",s.money,9)`,
    },
  ],
  finalTest: `local s=rules.new(42)
for night=1,9 do
  rules.press(s,"1",nil,nil,ui)
  expect("의뢰 "..night,s.night,night)
  local turn=0
  while s.phase=="play" and not s.outcome and turn<4 do
    turn=turn+1
    for i=1,3 do
      s.hand[i].n,s.hand[i].color=6,1
      rules.press(s,"pointer",20+(i-1)*65,250,ui)
      rules.press(s,"pointer",35+(i-1)*58,60,ui)
    end
    rules.press(s,"space",nil,nil,ui)
    if s.show then rules.press(s,"space",nil,nil,ui) end
  end
  if night<9 then
    expect("공방 "..night,s.phase,"shop")
    expect("카드 보존",#s.deck,18)
    rules.press(s,"return",nil,nil,ui)
  end
end
expect("아홉 밤",s.outcome,"win")
local loss=rules.new(17) rules.start(loss,true)
loss.left=1 rules.stage(loss,1) rules.observe(loss,ui)
expect("목표 미달",loss.outcome,"lose")`,
}

// Earlier workbooks have no guide module or effect() helper. Keep the learner's Lua intact.
export function originalObservatoryLessons() {
  return constellation.lessons.map((lesson) =>
    lesson.fn !== 'game.apply'
      ? lesson
      : {
          ...lesson,
          task: '장착 순서대로 game.lens를 호출하세요. repeatFirst가 켜지면 첫 렌즈만 한 번 더 쓰고 매 렌즈 뒤에 9999999점으로 제한하세요.',
          code: `for i,l in ipairs(order) do
  points=game.lens(points,l,ctx)
  if i==1 and repeatFirst then points=game.lens(points,l,ctx) end
  points=math.min(9999999,points)
end
return points`,
        },
  )
}
