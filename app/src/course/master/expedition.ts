import type { Master } from './types.ts'

export const expedition: Master = {
  title: '해류를 건너는 정원',
  genre: '덱 구축 · 항로 탐험',
  pitch:
    '바다 위 온실에 식물을 모으세요. 두 물길을 오가며 꽃눈을 비축하고, 적의 다음 행동에 맞춰 덱을 다듬어 세 수문장을 넘습니다.',
  controls:
    '1~6 또는 터치로 항로·카드 선택 · E나 Space로 턴 종료 · D 덱 · R 유물 · ← → 넘기기 · G 연습 · H 규칙',
  play: [
    '1·2로 항로를 골라요. 다른 물길로 건너면 꽃눈을 얻어요.',
    '가시와 잎 조류가 번갈아 와요. 같은 색 카드의 비용이 1 줄어요.',
    'E로 턴을 끝내면 적이 행동해요. 세 해역의 수문장을 이기세요.',
  ],
  accent: [0.26, 0.82, 0.72],
  tuning:
    '에셋의 catalog.lua에서 바늘잎의 위력을 7에서 9로 바꿔 보세요. 가중치 0은 보상에서 제외돼요. 태그는 thorn·shell·venom·wave·root·sap·fan·rain·bud·reef·bloom·pearl 중 하나를 사용하세요.',
  labels: ['위력', '행동 비용', '보상 가중치'],
  rows: [
    { id: 'needle', name: '바늘잎', tag: 'thorn', power: 7, cost: 1, weight: 3 },
    { id: 'lily', name: '연잎', tag: 'shell', power: 6, cost: 1, weight: 3 },
    { id: 'shoot', name: '새순', tag: 'bud', power: 2, cost: 1, weight: 4 },
    { id: 'aloe', name: '바다 알로에', tag: 'sap', power: 8, cost: 2, weight: 3 },
    { id: 'rose', name: '쌍둥이 장미', tag: 'wave', power: 6, cost: 2, weight: 5 },
    { id: 'fog', name: '안개버섯', tag: 'venom', power: 5, cost: 1, weight: 5 },
    { id: 'vine', name: '닻덩굴', tag: 'root', power: 5, cost: 1, weight: 6 },
    { id: 'fern', name: '부채고사리', tag: 'fan', power: 5, cost: 1, weight: 6 },
    { id: 'bamboo', name: '소나기 대숲', tag: 'rain', power: 2, cost: 1, weight: 4 },
    { id: 'coral', name: '패각산호', tag: 'reef', power: 5, cost: 2, weight: 5 },
    { id: 'lotus', name: '밤의 연꽃', tag: 'bloom', power: 9, cost: 2, weight: 4 },
    { id: 'shell', name: '진주꽃', tag: 'pearl', power: 4, cost: 2, weight: 3 },
    { id: 'salt', name: '염생 선인장', tag: 'thorn', power: 15, cost: 2, weight: 5 },
    { id: 'crown', name: '왕수련', tag: 'shell', power: 14, cost: 2, weight: 5 },
    { id: 'spore', name: '포자 주머니', tag: 'venom', power: 9, cost: 2, weight: 3 },
    { id: 'pair', name: '두송이 꽃', tag: 'wave', power: 4, cost: 1, weight: 4 },
    { id: 'sprout', name: '움트는 봄', tag: 'bud', power: 3, cost: 1, weight: 3 },
    { id: 'whip', name: '가시 채찍', tag: 'root', power: 12, cost: 2, weight: 4 },
  ],
  lessons: [
    {
      fn: 'game.chart',
      title: '두 물길로 해역을 설계해요',
      why: '다음 구간을 먼저 보여 주면 체력과 덱에 맞춰 위험을 선택할 수 있어요.',
      task: '기본 지도에서 첫 해역의 2·3구간은 위아래 순으로 event/fight, elite/shop으로 두세요. 둘째는 shop/elite, fight/event, 셋째는 elite/fight, event/shop으로 바꾸세요. 1·4·5구간은 그대로 둬요.',
      hint: '구간마다 두 칸짜리 표를 두세요. 최상위 표의 2와 3을 sea에 따라 교체해요.',
      check:
        '세 해역 모두 4구간에 온실, 5구간에 수문장이 있어요. 실제 항해에서는 game.layout이 2~4구간의 위아래를 섞어요.',
      initial:
        'return {{"fight","fight"},{"fight","fight"},{"fight","fight"},{"rest","event"},{"boss","boss"}}',
      code: `local stops={{"fight","fight"},{"event","fight"},{"elite","shop"},{"rest","event"},{"boss","boss"}}
if sea==2 then stops[2],stops[3]={"shop","elite"},{"fight","event"} end
if sea==3 then stops[2],stops[3]={"elite","fight"},{"event","shop"} end
return stops`,
      test: 'local a,b,c=rules.chart(1),rules.chart(2),rules.chart(3) expect("첫 해역의 정예",a[3][1],"elite") expect("두 번째 시장",b[2][1],"shop") expect("세 번째 표류물",c[3][1],"event") expect("바다의 끝",c[5][2],"boss")',
    },
    {
      fn: 'game.cross',
      title: '물길을 옮길 때 꽃눈을 모아요',
      why: '항로를 바꾸면 전투에 쓸 자원을 얻어요. 현재 물길을 갱신하는 순서가 중요해요.',
      task: '이전 lane과 다르면 꽃눈 buds를 1 늘리세요. 6번 유물이 있으면 2 늘려요. 상한은 6이에요. 새 lane을 기록하고 바뀌었는지 반환하세요.',
      hint: '먼저 switched를 구한 뒤 s.lane을 바꿔요. 수량은 math.min으로 제한해요.',
      check: '아래로 갔다가 같은 물길로 가면 첫 이동에만 꽃눈이 생겨요.',
      initial: 's.lane=lane\nreturn false',
      code: `local switched=s.lane~=lane
s.lane=lane
if switched then s.buds=math.min(6,s.buds+(s.relics[6] and 2 or 1)) end
return switched`,
      test: 'local s=rules.new(7) expect("물길 변경",rules.cross(s,2),true) expect("같은 길",rules.cross(s,2),false) expect("꽃눈",s.buds,1) s.relics[6]=true rules.cross(s,1) expect("달 항아리",s.buds,3) s.buds=5 rules.cross(s,2) expect("상한",s.buds,6)',
    },
    {
      fn: 'game.drawOne',
      title: '버린 카드를 다시 섞어 뽑아요',
      why: '덱이 한 바퀴 돌아도 전투가 계속돼요. 방금 낸 카드는 효과가 끝난 뒤에 버려요.',
      task: '손패 hand가 6장이면 false예요. pile이 비면 shuffle(s,s.discard)로 섞은 표를 pile로 옮기고 discard를 비우세요. 뽑을 것이 없으면 false, 있으면 마지막 한 장을 손으로 옮기고 true예요.',
      hint: 'table.remove(s.pile)은 마지막 카드를 꺼내요. discard={}로 두 묶음이 같은 표를 가리키지 않게 하세요.',
      check: '카드가 한 묶음에서만 발견되고, 이미 여섯 장일 때는 뽑기 더미가 줄지 않아요.',
      initial:
        'if #s.hand>=6 then return false end\nlocal pile=#s.pile>0 and s.pile or s.discard\nif #pile==0 then return false end\ntable.insert(s.hand,table.remove(pile))\nreturn true',
      code: `if #s.hand>=6 then return false end
if #s.pile==0 then
  s.pile=shuffle(s,s.discard)
  s.discard={}
end
if #s.pile==0 then return false end
table.insert(s.hand,table.remove(s.pile))
return true`,
      test: 'local s={seed=2,hand={},pile={},discard={1,2}} expect("다시 섞기",rules.drawOne(s),true) expect("버린 카드",#s.discard,0) expect("뽑기",#s.pile,1) s.hand={1,2,3,4,5,6} expect("가득 찬 손",rules.drawOne(s),false) expect("카드 보존",#s.pile,1) s.hand={} s.pile={} expect("빈 덱",rules.drawOne(s),false)',
    },
    {
      fn: 'game.energy',
      title: '턴이 시작될 때 자원을 바꿔요',
      why: '꽃눈을 바로 쓰지 않고 쌓아 두면 강한 카드를 한 장 더 낼 수 있어요.',
      task: '기본 행동력은 3이에요. 첫 턴에 5번 유물이 있으면 1을 더하세요. 꽃눈이 3개 이상이면 매 턴 딱 한 번 3개를 쓰고 행동력 1을 더해 반환하세요.',
      hint: '유물 조건과 꽃눈 조건은 동시에 적용해요. 꽃눈이 여섯이어도 한 번만 교환해요.',
      check: '첫 턴에 물개 인장과 꽃눈 6개가 있으면 행동력 5, 남은 꽃눈은 3개예요.',
      initial: 'return 3',
      code: `local n=3
if s.turn==1 and s.relics[5] then n=n+1 end
if s.buds>=3 then s.buds=s.buds-3 n=n+1 end
return n`,
      test: 'local s=rules.new(9) s.turn=1 s.relics[5]=true s.buds=6 expect("첫 턴",rules.energy(s),5) expect("남은 꽃눈",s.buds,3) s.turn=2 expect("둘째 턴",rules.energy(s),4) expect("교환 종료",rules.energy(s),3)',
    },
    {
      fn: 'game.price',
      title: '조류와 카드 색을 맞춰요',
      why: '비용을 원본에서 빼면 다음 턴에도 할인이 남아요. 이번에 낼 값만 계산해요.',
      task: 'green[c.tag]가 참이면 잎 조류 leaf, 그 밖에는 가시 조류 thorn에서 비용 c.cost를 1 깎으세요. 값은 0 이상이어야 해요.',
      hint: '같은 조류인지 먼저 계산하세요. 할인한 값을 c.cost에 다시 저장하지 않아요.',
      check: '가시 조류에서 바늘잎은 0, 연잎은 1이에요. 다음 턴에는 둘이 바뀌어요.',
      initial: 'return c.cost',
      code: `local same=(green[c.tag] and "leaf" or "thorn")==tide
return math.max(0,c.cost-(same and 1 or 0))`,
      test: 'local c={tag="thorn",cost=1} expect("가시 할인",rules.price(c,"thorn"),0) expect("원가 유지",rules.price(c,"leaf"),1) expect("잎 할인",rules.price({tag="fan",cost=2},"leaf"),1) expect("하한",rules.price({tag="shell",cost=0},"leaf"),0)',
    },
    {
      fn: 'game.absorb',
      title: '방어를 먼저 깎고 실제 피해를 돌려줘요',
      why: '공격력이 남은 체력보다 높아도 흡혈에는 실제로 잃은 체력만 써요.',
      task: 'unit.guard에서 공격 n만큼 막을 수 있는 양을 빼고 남은 피해를 unit.hp에 적용하세요. 체력을 0 아래로 내리지 말고 실제 체력 감소량을 반환하세요.',
      hint: 'math.min을 두 번 써요. 첫 번째는 방어와 공격, 두 번째는 남은 피해와 체력을 비교해요.',
      check: '방어 5, 체력 3인 적이 2와 10을 차례로 맞으면 실제 피해는 0과 3이에요.',
      initial: 'local lost=math.min(unit.hp,n)\nunit.hp=unit.hp-lost\nreturn lost',
      code: `local blocked=math.min(unit.guard,n)
unit.guard=unit.guard-blocked
local lost=math.min(unit.hp,n-blocked)
unit.hp=unit.hp-lost
return lost`,
      test: 'local u={hp=3,guard=5} expect("방어",rules.absorb(u,2),0) expect("남은 방어",u.guard,3) expect("초과 피해",rules.absorb(u,10),3) expect("체력",u.hp,0)',
    },
    {
      fn: 'game.forecast',
      title: '적의 행동을 한 턴 앞서 읽어요',
      why: '화면 예고와 실제 공격이 같아야 방어 카드를 얼마나 쓸지 판단할 수 있어요.',
      task: 'foe.pattern을 turn 1부터 순환하세요. 기본 피해는 strength예요. burst는 5 추가, shell과 swell은 0이에요. weak가 양수면 피해의 60%를 내림하세요. 행동 이름과 피해를 반환해요.',
      hint: '시작 인덱스는 (turn-1)%#foe.pattern+1이에요. 약화는 모든 보정을 마친 뒤 적용해요.',
      check: '힘 8에 약화가 있는 적의 강타는 7이에요. 방어 턴에는 공격하지 않아요.',
      initial: 'return "hit",foe.strength',
      code: `local action=foe.pattern[(turn-1)%#foe.pattern+1]
local hit=foe.strength
if action=="burst" then hit=hit+5 end
if action=="shell" or action=="swell" then hit=0 end
if foe.weak>0 then hit=math.floor(hit*0.6) end
return action,hit`,
      test: 'local f={pattern={"burst","shell","swell"},strength=8,weak=1} local a,n=rules.forecast(f,4) expect("주기",a,"burst") expect("약화",n,7) local _,b=rules.forecast(f,2) expect("갑각",b,0) f.weak=0 local _,h=rules.forecast(f,1) expect("강타",h,13)',
    },
    {
      fn: 'game.poison',
      title: '적이 공격하기 전에 중독을 처리해요',
      why: '적이 이번 중독으로 쓰러지면 예고한 공격은 발생하지 않아요.',
      task: 'foe.poison만큼 방어를 무시하고 hp를 줄인 다음 poison을 1 줄이세요. 둘 다 0 아래로 내려가면 안 돼요.',
      hint: '두 값의 하한을 math.max로 고정하세요. endTurn에서 쓰러진 적을 처리하는 순서도 확인해요.',
      check: '중독 3은 3, 2, 1 순서로 피해를 주고 사라져요.',
      initial: 'return',
      code: `foe.hp=math.max(0,foe.hp-foe.poison)
foe.poison=math.max(0,foe.poison-1)`,
      test: 'local f={hp=9,poison=3,guard=5} for i=1,4 do rules.poison(f) end expect("누적 독",f.hp,3) expect("남은 중독",f.poison,0) expect("방어 보존",f.guard,5) f.poison=6 rules.poison(f) expect("체력 하한",f.hp,0)',
    },
    {
      fn: 'game.strike',
      title: '공격 카드에 서로 다른 연계를 붙여요',
      why: '같은 공격이라도 방어, 꽃눈, 약화를 어떤 순서로 쓰느냐에 따라 덱의 성격이 달라져요.',
      task: '기본 power에 reef는 내 방어, bloom은 꽃눈당 4를 더하고 꽃눈을 비워요. game.absorb로 공격하되 wave는 두 번, sap은 실제 피해 절반을 올림해 heal, root는 이미 중독된 적이면 공격에 4를 더하고, 중독과 관계없이 약화 2를 걸어요. 총 피해를 반환하세요.',
      hint: '먼저 위력을 정하고 공격별 실제 피해를 더해요. 내 체력에는 heal(s,n)을 쓰세요.',
      check: '적의 방어는 첫 타에만 남아 있을 수 있어요. 꽃눈을 쓴 뒤에는 0이 돼요.',
      initial: 'return game.absorb(s.foe,c.power)',
      code: `local n=c.power
if c.tag=="reef" then n=n+s.guard end
if c.tag=="bloom" then n=n+4*s.buds s.buds=0 end
if c.tag=="root" and (s.foe.poison or 0)>0 then n=n+4 end
local lost=game.absorb(s.foe,n)
if c.tag=="wave" then lost=lost+game.absorb(s.foe,n) end
if c.tag=="sap" then heal(s,math.ceil(lost/2)) end
if c.tag=="root" then s.foe.weak=2 end
return lost`,
      test: 'local s=rules.new(8) s.hp=25 s.buds=3 s.guard=4 s.foe={guard=3,hp=100} local function play(t) return rules.strike(s,{tag=t,power=5}) end expect("두 번",play("wave"),7) expect("패각",play("reef"),9) expect("만개",play("bloom"),17) expect("꽃눈 사용",s.buds,0) play("sap") expect("흡혈",s.hp,28) play("root") expect("약화",s.foe.weak,2) if rules.combo then s.foe.poison=2 expect("독 뿌리 연계",play("root"),9) end',
    },
    {
      fn: 'game.resolve',
      title: '지원 카드 효과를 분배해요',
      why: '태그를 보고 공통 규칙을 호출하면 에셋 표에 식물을 더해도 코드를 다시 쓸 필요가 없어요.',
      task: 'shell과 fan은 방어를 늘리고 fan은 한 장 더 뽑아요. venom은 중독 누적(약화된 적은 3 추가), pearl은 회복, bud는 꽃눈 최대 6, rain은 위력만큼 최대 6장 뽑기예요. 나머지는 game.strike를 호출하세요.',
      hint: 'c.tag와 c.power를 지역 변수에 담으세요. game.drawOne이 false를 돌려주면 반복을 끝내요.',
      check: '부채고사리로 방어와 손패가 함께 늘어요. 중독은 여러 번 더할 수 있어요.',
      initial: 'if c.tag=="shell" then s.guard=s.guard+c.power else game.strike(s,c) end',
      code: `local tag,n=c.tag,c.power
if tag=="shell" or tag=="fan" then
  s.guard=s.guard+n
  if tag=="fan" then game.drawOne(s) end
elseif tag=="venom" then s.foe.poison=s.foe.poison+n+((s.foe.weak or 0)>0 and 3 or 0)
elseif tag=="pearl" then heal(s,n)
elseif tag=="bud" then s.buds=math.min(6,s.buds+n)
elseif tag=="rain" then
  for i=1,math.min(6,n) do if not game.drawOne(s) then break end end
else game.strike(s,c) end`,
      test: 'local s=rules.new(11) s.hand={} s.pile={1,2,3} s.discard={} s.foe={hp=30,guard=0,poison=1} local function use(t,n) rules.resolve(s,{tag=t,power=n}) end use("fan",4) expect("부채 방어",s.guard,4) expect("추가 뽑기",#s.hand,1) use("venom",3) expect("중독 누적",s.foe.poison,4) use("bud",8) expect("꽃눈 상한",s.buds,6) use("rain",8) expect("남은 덱",#s.hand,3) use("thorn",5) expect("공격",s.foe.hp,25) if rules.combo then s.foe.weak=1 use("venom",3) expect("약화 연계",s.foe.poison,10) end',
    },
    {
      fn: 'game.pick',
      title: '보상 가중치에 따라 식물을 뽑아요',
      why: '매번 같은 보상이 나오면 덱을 새로 짤 이유가 없어요. 티켓 하나가 어느 카드 구간에 속하는지 찾아요.',
      task: '양의 ticket에서 pool의 weight를 차례로 빼세요. 처음으로 0 이하가 되면 그 순번을 반환하고 범위를 벗어나면 nil을 반환하세요.',
      hint: '가중치 0은 구간을 차지하지 않아요. 선택한 카드는 offers가 후보에서 빼 주므로 여기서는 배열을 바꾸지 않아요.',
      check: '가중치가 2, 0, 3이면 티켓 1·2는 첫 카드, 3~5는 셋째 카드예요.',
      initial: 'return 1',
      code: `for i,c in ipairs(pool) do
  ticket=ticket-c.weight
  if ticket<=0 then return i end
end
return nil`,
      test: 'local p={{weight=2},{weight=0},{weight=3}} expect("첫 구간 끝",rules.pick(p,2),1) expect("빈 구간 건너뛰기",rules.pick(p,3),3) expect("마지막",rules.pick(p,5),3) expect("범위 밖",rules.pick(p,6),nil)',
    },
    {
      fn: 'game.improve',
      title: '온실에서 카드를 두 번까지 접붙여요',
      why: '뽑기와 자원 생산을 공격과 똑같이 올리면 한 턴에 카드를 지나치게 많이 쓸 수 있어요.',
      task: 'level 2 이상이면 false예요. 아니면 level을 하나 올리고 rain과 bud의 power는 1, 나머지는 3 늘린 뒤 true를 반환하세요.',
      hint: '같은 종류가 여럿이어도 고른 카드 c만 바꿔요.',
      check: '새순은 두 번 강화해도 +2, 바늘잎은 +6이에요.',
      initial: 'return false',
      code: `if c.level>=2 then return false end
c.level=c.level+1
c.power=c.power+((c.tag=="rain" or c.tag=="bud") and 1 or 3)
return true`,
      test: 'local c={level=0,power=2,tag="bud"} expect("첫 접붙이기",rules.improve(c),true) rules.improve(c) expect("횟수 제한",rules.improve(c),false) expect("꽃눈 성장",c.power,4) c.tag="wave" c.level=0 rules.improve(c) expect("공격 성장",c.power,7)',
    },
    {
      fn: 'game.pay',
      title: '시장에서 한 번만 결제해요',
      why: '카드 추가와 제거, 유물 구매가 한 함수를 쓰면 모든 거래의 실패 처리를 맞출 수 있어요.',
      task: 'price가 음수이거나 s.gold보다 크면 잔액을 그대로 두고 false를 반환하세요. 충분하면 조개를 빼고 true를 반환하세요.',
      hint: '금액 검사 후에만 s.gold를 바꿔요. 잔액과 가격이 같아도 살 수 있어요.',
      check: '조개 14개로 카드 제거를 한 번만 할 수 있어요.',
      initial: 'return false',
      code: `if price<0 or s.gold<price then return false end
s.gold=s.gold-price
return true`,
      test: 'local s={gold=14} expect("음수",rules.pay(s,-3),false) expect("전액 지불",rules.pay(s,14),true) expect("두 번째 결제",rules.pay(s,14),false) expect("잔액",s.gold,0)',
    },
    {
      fn: 'game.advance',
      title: '수문장을 넘으면 새 해역을 열어요',
      why: '보상 결정 후에는 다음 항로가 열리고, 세 번째 바다에서는 마지막 승리로 게임이 끝나요.',
      task: '일반 구간은 step을 1 올려요. 5구간에서는 다음 sea로 넘어가 step을 1로, chart를 새로 설정하고 12 회복해요. 다음 화면은 map이에요. 마지막 해역 5구간에서는 outcome을 win으로 하고 즉시 끝내세요.',
      hint: 'game.layout(s)로 지도를 배치하고 heal로 회복해요. 이전 버전에서 layout이 없으면 game.chart(s.sea)를 써요. 마지막 해역인지 먼저 확인해 새 지도를 만들지 않도록 해요.',
      check: '2해역의 첫 선택지는 초기화되지만 강화한 덱과 유물은 남아요.',
      initial: 'if s.step==5 then s.outcome="win" else s.step=s.step+1 s.phase="map" end',
      code: `if s.step==5 then
  if s.sea==3 then s.outcome="win" return end
  s.sea,s.step=s.sea+1,1
  s.chart=game.layout and game.layout(s) or game.chart(s.sea)
  heal(s,12)
else s.step=s.step+1 end
s.phase="map"`,
      test: 'local s=rules.new(4) s.hp=20 s.phase="reward" rules.advance(s) expect("두 번째 구간",s.step,2) s.step=5 rules.advance(s) expect("두 번째 해역",s.sea,2) expect("해역 회복",s.hp,32) assert(s.chart[2][1]=="shop" or s.chart[2][2]=="shop","새 지도") expect("항로",s.phase,"map") s.step=5 s.sea=3 rules.advance(s) expect("승리",s.outcome,"win")',
    },
    {
      fn: 'game.total',
      title: '위험을 감수한 항해에 점수를 매겨요',
      why: '오래 버틴 항해와 정예를 잡아 보물을 챙긴 항해의 결과를 비교해요.',
      task: '전투 승리당 100점, 정예 처치당 60점, 남은 조개와 0 이상인 체력을 더하세요. 최종 승리에만 보너스 500점을 더해요.',
      hint: 'wins에는 정예도 포함돼요. 정예 추가점은 elites로 한 번 더 계산해요.',
      check: '전투 4승 중 정예 1회, 조개 8개, 체력 12라면 480점이에요. 완주하면 980점이에요.',
      initial: 'return s.wins*100',
      code: `return s.wins*100+s.elites*60+s.gold+math.max(0,s.hp)+(s.outcome=="win" and 500 or 0)`,
      test: 'local s={wins=4,elites=1,gold=8,hp=12} expect("항해 점수",rules.total(s),480) s.outcome="win" expect("정원 완성",rules.total(s),980) s.outcome="lose" s.hp=-1 expect("실패",rules.total(s),468)',
    },
  ],
  finalTest: `
local s=rules.new(77)
rules.press(s,"pointer",120,224,ui)
expect("항해 시작",s.phase,"fight") expect("첫 손패",#s.hand,5)
rules.press(s,"d",nil,nil,ui) rules.press(s,"1",nil,nil,ui)
expect("덱을 볼 때 손패 보존",#s.hand,5) rules.press(s,"d",nil,nil,ui)
s.foe.hp=2 s.foe.poison=2 s.hp=1
rules.press(s,"e",nil,nil,ui)
expect("적 공격보다 빠른 독",s.hp,1) expect("보상 진입",s.phase,"reward")
rules.press(s,"4",nil,nil,ui) expect("선택 생략",s.step,2)
rules.press(s,s.chart[2][1]=="fight" and "1" or "2",nil,nil,ui) s.hp=1 s.foe.pattern={"hit"}
rules.press(s,"e",nil,nil,ui) expect("실패",s.outcome,"lose")
local fresh=rules.new(10)
expect("항해 초기화",fresh.wins,0) expect("덱 초기화",#fresh.deck,10)
fresh.sea,fresh.step=3,5 fresh.chart=rules.chart(3)
rules.press(fresh,"1",nil,nil,ui)
fresh.foe.hp=2 fresh.hand={{name="실험",tag="thorn",power=2,cost=1,level=0}}
rules.press(fresh,"pointer",320,235,ui)
expect("마지막 수문장",fresh.outcome,"win")
`,
}
