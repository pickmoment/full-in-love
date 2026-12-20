import type { GenreId } from '../project/model.ts'

type Lesson = {
  fn: string
  title: string
  why: string
  task: string
  check: string
  initial: string
  code: string
  hint: string
  test: string
  links?: { label: string; file: string; match: string }[]
}

const media = (label: string, match: string) => ({ label, file: 'main.lua', match })
const scene = (label: string, match: string) => ({ label, file: 'rules.lua', match })

export const depth: Record<GenreId, Lesson[]> = {
  breaker: [
    {
      fn: 'game.steps',
      hint: '속도 −500과 80을 그대로 비교하면 80이 더 커요. 방향을 빼고 크기만 보려면 math.abs를 써요.',
      title: '공이 한 프레임에 벽을 통과하지 않게 해요',
      why: '공의 속도가 빨라지면 이동 전후에 모두 블록 밖일 수 있어요. 짧은 거리로 나눠 충돌을 검사해요.',
      task: '이번 프레임에 가로와 세로로 각각 몇 픽셀 움직이는지 구하세요. 더 긴 거리를 6으로 나누고 올림한 횟수만큼 검사해요. 멈춰 있어도 한 번은 검사하세요.',
      check: '0.05초에 왼쪽으로 25픽셀 이동하면 5번 검사해요.',
      initial: 'return 1',
      code: 'local distance=math.max(math.abs(vx),math.abs(vy))*dt\nreturn math.max(1,math.ceil(distance/6))',
      test: `expect("고속 이동 분할",rules.steps(-500,80,0.05),5)
expect("세로 이동",rules.steps(0,-240,0.05),2)
expect("정지",rules.steps(0,0,0),1)`,
      links: [
        scene('분할한 시간으로 공 이동', 'local step = dt/count'),
        media('프레임 시간 전달', 'rules.update(state'),
      ],
    },
    {
      fn: 'game.reflect',
      hint: '공이 블록 왼쪽에 있다면 dx가 음수예요. 공을 왼쪽 경계에 놓고 가로 속도도 음수로 맞추세요.',
      title: '블록 옆면과 윗면을 구별해 튕겨요',
      why: '옆면을 스쳤는데 위아래로 튀면 반사각을 예측하기 어려워요. 겹친 깊이가 얕은 쪽으로 밀어내요.',
      task: '공과 블록 중심의 가로 간격을 38에서, 세로 간격을 13에서 빼면 겹친 깊이가 나와요. 가로가 더 얕으면 좌우로, 그 외에는 위아래로 공을 경계까지 밀어내세요. 그 방향으로만 속도의 부호를 맞추세요.',
      check: '왼쪽에서 부딪치면 왼쪽으로, 아래에서 부딪치면 아래로 나와요.',
      initial: 's.vy=-s.vy\ns.by=b.y+(s.vy>0 and 13 or -13)',
      code: `local dx,dy=s.bx-b.x,s.by-b.y
if 38-math.abs(dx)<13-math.abs(dy) then
  local sign=dx<0 and -1 or 1
  s.bx,s.vx=b.x+sign*38,sign*math.abs(s.vx)
else
  local sign=dy<0 and -1 or 1
  s.by,s.vy=b.y+sign*13,sign*math.abs(s.vy)
end`,
      test: `local s={bx=63,by=99,vx=200,vy=30}
rules.reflect(s,{x=100,y=100})
expect("옆면 반사",s.vx,-200) expect("옆면 밖",s.bx,62) expect("세로 유지",s.vy,30)
s.bx,s.by,s.vy=110,112,-90
rules.reflect(s,{x=100,y=100})
expect("아랫면 밖",s.by,113) expect("아래로",s.vy,90)`,
    },
    {
      fn: 'game.chain',
      hint: '연속 수가 1일 때 보너스는 0이에요. 늘린 연속 수에서 1을 뺀 값이 25점을 더할 횟수예요.',
      title: '한 번의 반사로 연달아 부순 블록을 세요',
      why: '공이 반사대로 돌아오기 전까지 연속 파괴를 노리게 해요. 누적 보너스는 다음 반사에도 남아요. 다음 과제에서 강화 블록이 깨지는 순간을 구별할 거예요.',
      task: 'destroyed가 false이면 연속 수만 0으로 초기화하세요. true면 연속 수를 늘리고 첫 블록은 0점, 둘째는 25점, 셋째는 50점처럼 bonus에 더하세요.',
      check: '3연속 뒤 반사대에 닿으면 연속 0, 누적 보너스 75점이에요.',
      initial: 'return',
      code: `if not destroyed then s.chain=0 return end
s.chain=s.chain+1
s.bonus=s.bonus+(s.chain-1)*25`,
      test: `local s=rules.new(1)
for i=1,3 do rules.chain(s,true) end
expect("연속 수",s.chain,3) expect("누적 보너스",s.bonus,75)
rules.chain(s,false) expect("연속 종료",s.chain,0) expect("보너스 유지",s.bonus,75)`,
      links: [
        scene('반사대에서 연속 종료', 'game.chain(s,false)'),
        scene('결산에 합산', 'function game.summary'),
      ],
    },
    {
      fn: 'game.strike',
      hint: '강화 블록을 처음 맞혔을 때도 내구도는 줄어요. 깨졌는지는 game.hit을 부른 다음에 판단하세요.',
      title: '내구도와 연속 점수를 한 번의 충돌로 처리해요',
      why: '같은 블록과 여러 번 겹쳐도 깨지는 순간에만 보너스와 파편을 줘야 해요.',
      task: '이미 깨진 블록은 건너뛰세요. game.hit으로 내구도를 깎고 남으면 ui.impact, 깨지면 game.chain과 ui.reward를 호출하세요. 효과는 블록 중심에 놓아요.',
      check: '강화 블록 첫 타격에는 불꽃만, 두 번째 타격에는 파편과 연속 수가 생겨요.',
      initial: `game.hit(s,b)
game.chain(s,true)
ui.impact(b.x,b.y)`,
      code: `if b.hp<=0 then return end
game.hit(s,b)
if b.hp>0 then
  ui.impact(b.x,b.y)
else
  game.chain(s,true)
  ui.reward(b.x,b.y)
end`,
      test: `local s=rules.new(1) local b=s.bricks[1] b.hp=2
impact:stop() reward:stop()
rules.strike(s,b,ui) expect("첫 타격",s.chain,0)
expect("타격 위치",impact.bursts[1] and impact.bursts[1].x,b.x)
expect("파편 대기",#reward.bursts,0)
rules.strike(s,b,ui) rules.strike(s,b,ui)
expect("파괴 한 번",s.chain,1) expect("파편 한 번",#reward.bursts,1)
expect("파편 위치",reward.bursts[1].y,b.y)`,
      links: [
        media('타격과 파괴 효과 읽기', 'local impact, reward'),
        media('효과와 동작음 재생', 'function ui.feedback'),
      ],
    },
  ],
  circuit: [
    {
      fn: 'game.cellAt',
      hint: 'x=269는 첫 열, 270은 둘째 열이에요. 왼쪽 끝을 뺀 뒤 50으로 나누고 math.floor로 소수 부분을 버리세요.',
      title: '터치 좌표를 회로 번호로 변환해요',
      why: '마우스와 손가락으로 누른 위치를 방향키가 쓰는 같은 칸 번호로 바꿔요.',
      task: '왼쪽 위 (220,72)에서 한 칸은 50픽셀이에요. 4×4 밖이면 nil, 안이면 행과 열을 1부터 세어 index로 번호를 돌려주세요.',
      check: '오른쪽 아래는 16번이고 x가 420이거나 y가 272이면 무시해요.',
      initial:
        'if x>=220 and x<415 and y>=72 and y<267 then return index(math.floor((y-72)/50)+1,math.floor((x-220)/50)+1) end',
      code: `if x<220 or x>=420 or y<72 or y>=272 then return nil end
return index(math.floor((y-72)/50)+1,math.floor((x-220)/50)+1)`,
      test: `expect("첫 칸",rules.cellAt(220,72),1) expect("두 번째 줄",rules.cellAt(220,122),5)
expect("끝 칸",rules.cellAt(419,271),16)
expect("오른쪽 밖",rules.cellAt(420,72),nil) expect("아래 밖",rules.cellAt(220,272),nil)`,
    },
    {
      fn: 'game.preview',
      hint: 'copy = board라고 쓰면 같은 판에 이름만 두 개 생겨요. 빈 테이블을 만들고 칸마다 값을 옮기세요.',
      title: '스위치를 누르기 전에 결과를 예측해요',
      why: '힌트가 실제 회로를 뒤집으면 기록과 배치가 어긋나요. 복사본에서 한 수를 시험해요.',
      task: 'board의 모든 값을 새 배열에 복사한 뒤 game.toggle로 cell을 누르세요. 결과 배열과 켜진 칸 수를 순서대로 돌려주세요.',
      check: '커서를 움직이면 바뀔 칸에 밝거나 어두운 점이 보이고 입력 수는 그대로예요.',
      initial: 'return board,0',
      code: `local copy,lit={},0
for i,on in ipairs(board) do copy[i]=on end
game.toggle(copy,cell)
for _,on in ipairs(copy) do if on then lit=lit+1 end end
return copy,lit`,
      test: `local board={} for i=1,16 do board[i]=false end
local copy,n=rules.preview(board,6)
expect("예상 신호",n,5) expect("이웃",copy[7],true) expect("원본 보존",board[6],false)
local _,again=rules.preview(copy,6) expect("상쇄",again,0)`,
      links: [
        scene('현재 신호와 예측 비교', 'if forecast[i]'),
        media('신호 그림 불러오기', 'function ui.loadImages'),
      ],
    },
    {
      fn: 'game.remaining',
      hint: '정답이 {2,5}이고 이미 {5,7}을 눌렀다면 5가 두 번 나와요. 2와 7을 한 번씩 누르면 돼요.',
      title: '두 번 누른 스위치를 짝지어 지워요',
      why: '스위치를 같은 위치에서 두 번 누르면 원래 상태가 돼요. 처음 배치를 만든 수와 지금까지 누른 수를 한꺼번에 줄일 수 있어요.',
      task: '정답 순서 solution과 지금까지 누른 순서 history를 합쳐 생각해 보세요. 같은 번호가 두 번 나올 때마다 짝으로 지우고 남은 번호를 작은 순서대로 한 번씩 돌려주세요.',
      check: '1·6·11로 시작해서 6·4·4를 누르면 1과 11이 남아 경로에 2수가 표시돼요.',
      initial: 'return {}',
      code: `local odd,out={},{}
for _,moves in ipairs({s.solution,s.history}) do
  for _,cell in ipairs(moves) do odd[cell]=not odd[cell] end
end
for i=1,16 do if odd[i] then out[#out+1]=i end end
return out`,
      test: `local s=rules.new(1) s.history={6,4,4}
expect("남은 경로",table.concat(rules.remaining(s),","),"1,11")
s.history={11,6,1,16} expect("새로 누른 칸",table.concat(rules.remaining(s),","),"16")`,
    },
    {
      fn: 'game.suggest',
      hint: '후보는 작은 번호부터 나와요. 켜진 칸이 더 적을 때만 최선의 후보를 바꾸면 동점에서도 작은 번호가 남아요.',
      title: '다음 한 수를 비교해 힌트를 추천해요',
      why: '남은 경로의 순서는 자유예요. 그중 바로 다음 화면에서 밝은 칸을 가장 적게 남기는 수를 골라요.',
      task: 'game.remaining의 각 후보에 game.preview를 적용하세요. 켜진 수가 최소인 번호를 돌려주고 동점은 작은 번호, 후보가 없으면 nil로 처리해요.',
      check: 'H나 힌트를 누르면 커서만 이동해요. 같은 칸을 다시 추천받아도 기록은 늘지 않아요.',
      initial: 'return nil',
      code: `local best,least=nil,math.huge
for _,cell in ipairs(game.remaining(s)) do
  local _,lit=game.preview(s.board,cell)
  if lit<least then best,least=cell,lit end
end
return best`,
      test: `local s=rules.new(1) for i=1,16 do s.board[i]=false end
s.solution={1,6} rules.toggle(s.board,6)
expect("더 많이 끄는 후보",rules.suggest(s),6)
s.solution={1,16} rules.toggle(s.board,6)
expect("동점",rules.suggest(s),1) s.solution={} expect("후보 없음",rules.suggest(s),nil)
local a=rules.new(2) local hint=rules.suggest(a)
rules.press(a,"h",nil,nil,ui) expect("추천 위치",a.cursor,hint) expect("입력 유지",a.moves,0)`,
      links: [
        scene('힌트 버튼과 키보드', 'if key=="h"'),
        scene('추천 칸 강조', 'if selected then ui.motion'),
      ],
    },
  ],
  courier: [
    {
      fn: 'game.fall',
      hint: '상승 중에는 vy가 음수예요. 중력을 계속 더하면 0을 지나 양수가 되면서 떨어지기 시작해요.',
      title: '점프의 상승과 낙하 속도를 분리해요',
      why: '발판보다 한참 위에서 떨어져도 착지 직전 조작할 시간이 필요해요. 아래 방향에만 속도 제한을 둬요.',
      task: '초당 760의 중력에 dt를 곱해 vy에 더하고 최대 낙하 속도를 390으로 제한하세요.',
      check: '위로 솟는 속도는 서서히 줄고, 오래 떨어져도 초당 390픽셀을 넘지 않아요.',
      initial: 'return vy+760*dt',
      code: 'return math.min(390,vy+760*dt)',
      test: `expect("상승",rules.fall(-340,0.1),-264) expect("낙하 상한",rules.fall(380,0.1),390)`,
    },
    {
      fn: 'game.shadow',
      hint: '발이 y=100이고 아래에 발판이 150과 220에 있다면 그림자는 150에 생겨야 해요. 후보가 없으면 값을 비워 두세요.',
      title: '발밑에서 가장 가까운 착지면을 찾아요',
      why: '점프 중에는 배달부와 발판의 수평 위치를 가늠하기 어려워요. 발밑에 닿을 수 있는 곳에만 그림자를 그려요.',
      task: 'platforms에서 x가 발판 양 끝 사이이고 높이가 현재 y 이상인 발판을 찾으세요. 가장 작은 높이 값을 돌려주고 틈이면 nil을 돌려주세요.',
      check: '발 위에 있는 발판은 무시하고 발판 끝을 벗어나면 그림자가 사라져요.',
      initial: 'return nil',
      code: `local nearest
for _,p in ipairs(s.platforms) do
  if s.x>=p[1] and s.x<=p[1]+p[3] and p[2]>=s.y then
    nearest=math.min(nearest or p[2],p[2])
  end
end
return nearest`,
      test: `local s={platforms={{20,240,60},{20,130,60},{20,190,60}},x=80,y=160}
expect("가장 가까운 아래쪽",rules.shadow(s),190) s.x=81 expect("틈",rules.shadow(s),nil)`,
      links: [
        scene('배달부 발밑에 투영', 'local floorY'),
        media('그림 중심 맞추기', 'function ui.drawSprite'),
      ],
    },
    {
      fn: 'game.graceTime',
      hint: 'wasGround는 직전 상태예요. 지금 바닥에 없고 위로 뛰지도 않았을 때 직전 상태로 발판을 막 떠났는지 알 수 있어요.',
      title: '발판 끝을 지난 직후에도 도약을 허용해요',
      why: '발판을 한 프레임 먼저 벗어나서 점프가 무시되면 조작이 답답해요. 걷다가 떨어질 때만 짧은 유예를 줘요.',
      task: '바닥에서 벗어난 프레임에 0.1초를 채우고, 공중에서는 dt만큼 빼되 0 미만으로 내려가지 않게 하세요. 착지하거나 상승 중이면 0이에요.',
      check: '걸어서 나간 뒤 0.06초가 지나면 0.04초가 남고, 직접 뛰면 유예가 없어요.',
      initial: 'return 0',
      code: `if s.ground or s.vy<0 then return 0 end
if wasGround then return 0.1 end
return math.max(0,s.grace-dt)`,
      test: `local s=rules.new(1) s.ground=false
s.grace=rules.graceTime(s,true,0.01) expect("이탈",s.grace,0.1)
expect("유예 감소",rules.graceTime(s,false,0.06),0.04) expect("만료",rules.graceTime(s,false,0.2),0)
s.vy=-340 expect("점프 제외",rules.graceTime(s,true,0.01),0)`,
    },
    {
      fn: 'game.takeoff',
      hint: 'buffer는 먼저 누른 입력이 남아 있는 시간, grace는 발판을 떠난 뒤에도 뛸 수 있는 시간이에요. 둘을 동시에 요구하면 지상에서 못 뛰어요.',
      title: '착지 직전에 누른 점프를 한 번만 실행해요',
      why: '점프 요청을 0.12초 동안 기억하면 착지보다 조금 일찍 눌러도 바로 다음 도약으로 이어져요.',
      task: '점프 입력이 없으면(buffer ≤ 0) 건너뛰세요. 입력이 남았다면 발판 위에 있거나 막 떠났을 때만 ground를 켜고 game.jump를 호출하세요. 성공하면 buffer와 grace를 0으로 만들고 발밑에 ui.impact를 한 번 재생하세요.',
      check: '공중에서는 입력이 대기하고 착지 때 한 번만 뛰어요. 유예로 뛴 직후에는 다시 뛸 수 없어요.',
      initial: 'if s.buffer>0 and game.jump(s) then s.buffer=0 ui.impact(s.x,s.y) end',
      code: `if s.buffer<=0 or (not s.ground and s.grace<=0) then return end
s.ground=true
if game.jump(s) then
  s.buffer,s.grace=0,0
  ui.impact(s.x,s.y)
end`,
      test: `local s=rules.new(1) s.ground=false s.grace=0.04 s.buffer=0.12
rules.takeoff(s,ui) expect("유예 도약",s.vy,-340) expect("유예 소진",s.grace,0)
s.vy=50 s.buffer=0.1 rules.takeoff(s,ui) expect("공중 대기",s.vy,50)
s.ground=true rules.takeoff(s,ui) expect("착지 도약",s.vy,-340) expect("요청 소진",s.buffer,0)`,
      links: [scene('입력 저장', 's.buffer=0.12'), media('발밑의 돌풍과 효과음', 'function ui.feedback')],
    },
    {
      fn: 'game.collect',
      hint: 's.y는 발 위치예요. 몸의 중심은 발보다 18픽셀 위예요. 거리를 비교할 때 양쪽 모두 math.abs를 쓰세요.',
      title: '봉투를 주운 위치를 구조 지점으로 등록해요',
      why: '지금은 발판에 착지해야만 봉투를 주워요. 공중에서 손이 닿아도 수집하고, 같은 봉투는 한 번만 세도록 바꿔요.',
      task: '이미 주운 번호는 무시하세요. 배달부 중심 (s.x, s.y−18)과 봉투 (x,y)의 차이가 가로 25, 세로 28 미만일 때만 items와 last를 기록하고 carried를 늘려요. 자동 이동을 멈추고 봉투 위치에 ui.reward를 재생하세요.',
      check: '같은 봉투를 두 번 지나도 하나만 세고 추락하면 마지막으로 주운 발판으로 돌아가요.',
      initial: `if s.ground and not s.items[i] and math.abs(s.x-x)<25 then
  s.items[i],s.last=true,i
  s.carried,s.dir=s.carried+1,0
end`,
      code: `if s.items[i] or math.abs(s.x-x)>=25 or math.abs(s.y-18-y)>=28 then return end
s.items[i],s.last=true,i
s.carried,s.dir=s.carried+1,0
ui.reward(x,y)`,
      test: `local s=rules.new(1) reward:stop()
rules.collect(s,2,s.x,100,ui) expect("높이 차이",s.carried,0)
s.ground=false s.dir=1
for i=1,2 do rules.collect(s,2,s.x,251,ui) end
expect("자동 이동 정지",s.dir,0)
expect("한 번만 수집",s.carried,1) expect("마지막 발판",s.last,2)
expect("별빛 한 번",#reward.bursts,1) expect("봉투 위치",reward.bursts[1].y,251)
expect("구조 가능",rules.rescue(s),true)`,
      links: [
        scene('봉투를 그리는 위치', 'ui.prop(p[1]'),
        scene('구조 위치 복원', 'function game.rescue'),
        media('수집 효과 준비', 'local impact, reward'),
      ],
    },
  ],
  coast: [
    {
      fn: 'game.steer',
      hint: '각도를 재는 단위인 라디안으로 한 바퀴는 2 × math.pi예요. 왼쪽으로 회전해 음수가 된 각도도 %로 한 바퀴 안에 넣을 수 있어요.',
      title: '방향을 유지하며 헤어핀을 180도 돌아요',
      why: '서킷에서는 남쪽으로 달리는 구간도 있어요. game.drive는 각도의 sin으로 x 이동량을, −cos으로 y 이동량을 정해요.',
      task: 'axis는 왼쪽 −1, 오른쪽 1, 놓으면 0이에요. 초당 165도를 math.rad로 바꾸고 axis와 dt를 곱해 현재 각도에 더하세요. 360도를 넘겨도 한 바퀴 안의 각도가 되도록 2π로 나눈 나머지를 구해요.',
      check:
        '오른쪽으로 반 바퀴 회전하면 차가 화면 아래쪽으로 달려요. 손을 떼면 각도가 유지되고 한 바퀴를 돌면 원래 방향이 돼요.',
      initial: 'return angle+axis*math.rad(105)*dt',
      code: `local turn=axis*math.rad(165)*dt
return (angle+turn)%(2*math.pi)`,
      test: `local angle=rules.steer(0,1,0.2)
expect("오른쪽 회전",angle,math.rad(33))
expect("왼쪽 회전",rules.steer(0,-1,0.2),math.rad(327))
expect("진행 방향 유지",rules.steer(angle,0,0.3),angle)
expect("한 바퀴 회전",rules.steer(math.rad(350),1,0.2),math.rad(23))
local s=rules.new(1)
s.angle=rules.steer(0,1,180/165)
rules.drive(s,0.05,ui,0,false)
expect("남쪽으로 진행",s.y>0 and s.distance<0,true)
s.angle=math.pi/2 local x=s.x
rules.drive(s,0.05,ui,0,false)
expect("동쪽으로 진행",s.x,x+s.speed*0.05)`,
      links: [
        scene('키와 화면 버튼의 입력', 'local function controls'),
        scene('각도를 이동량으로 변환', 'local travel=s.speed'),
        scene('차체에 같은 각도 적용', 'ui.sprite(carX,carY'),
      ],
    },
    {
      fn: 'game.accelerate',
      hint: '목표가 82인데 한 번에 90에서 78로 줄어든다면 82에서 멈춰야 해요. 감속할 때는 math.max를 써 보세요.',
      title: '제동과 재가속에 다른 시간을 줘요',
      why: '브레이크는 짧고 강하게, 코너를 빠져나올 때의 가속은 천천히 적용해요.',
      task: '현재 속도에서 목표 속도로 초당 90씩 가속하거나 240씩 감속하세요. 목표에 도달하면 거기서 멈춰요.',
      check: '0.1초 동안 가속하면 9, 감속하면 24만큼 속도가 바뀌어요.',
      initial: 'return target',
      code: `if speed<target then return math.min(target,speed+90*dt) end
return math.max(target,speed-240*dt)`,
      test: `expect("재가속",rules.accelerate(82,152,0.1),91)
expect("제동",rules.accelerate(152,82,0.1),128)
expect("목표 도달",rules.accelerate(83,82,0.1),82)`,
    },
    {
      fn: 'game.bend',
      hint: '오른쪽 (1,0)에서 아래 (0,1)로 꺾으면 식의 값은 1이에요. 화면에서는 우회전이므로 양수 쪽을 확인하세요.',
      title: '속도에 맞춰 다음 커브를 미리 읽어요',
      why: '차가 남쪽으로 달릴 때 화면 왼쪽은 운전자의 오른쪽이에요. 현재 도로와 다음 도로의 방향 벡터를 비교하면 어느 방향으로 달려도 올바르게 안내할 수 있어요.',
      task: 'track.at의 세 번째와 네 번째 값이 도로 방향이에요. 현재 방향을 (ax, ay), 지금 속도로 0.8초 동안 갈 거리만큼 앞선 곳의 방향을 (bx, by)로 두고 ax × by − ay × bx를 구하세요. 0.2보다 크면 우회전(1), −0.2보다 작으면 좌회전(−1), 그 사이는 직진(0)이에요.',
      check:
        '긴 직선에서는 예고가 없고 첫 코너가 가까워지면 우회전이 표시돼요. 굽은 방향이 바뀌면 안내도 바뀌어요.',
      initial: 'return 0',
      code: `local _,_,ax,ay=track.at(s.route,s.distance)
local _,_,bx,by=track.at(s.route,s.distance+s.speed*0.8)
local turn=ax*by-ay*bx
if turn>0.2 then return 1 end
if turn< -0.2 then return -1 end
return 0`,
      test: `local s=rules.new(1)
expect("출발 직선",rules.bend(s),0)
s.distance=170 expect("첫 우회전",rules.bend(s),1)
local a=rules.new(3) local found=false
for d=0,a.route.length,40 do a.distance=d if rules.bend(a)==-1 then found=true break end end
expect("반대 코너",found,true)`,
      links: [
        scene('트랙 꼭짓점 배치', 'local layouts='),
        { label: '거리에서 도로 방향 구하기', file: 'track.lua', match: 'function track.at' },
        scene('차체 회전각 계산', 'function game.steer'),
        scene('방향 예고판', 'local turn=game.bend'),
      ],
    },
    {
      fn: 'game.boost',
      hint: '0.79초에서 0.02초를 더해도 충전량은 0.8초예요. 먼저 충전량을 갱신한 뒤 보상을 판단하세요.',
      title: '중앙선을 유지하면 가속 보상을 줘요',
      why: '무조건 최고 속도로 달리는 대신 중앙을 오래 지키는 조향에 보상을 줘요.',
      task: '브레이크를 밟거나 중심선과의 거리 s.offset이 24픽셀을 넘으면 charge를 비우세요. 아니면 0.8초까지 누적해요. 충전이 끝나면 추가 속도 24, 그전에는 0을 돌려주세요.',
      check: '중앙에서 0.8초를 달리면 배기 불꽃이 커지고 제동하는 순간 초기화돼요.',
      initial: 'return 0',
      code: `if braking or s.offset>24 then
  s.charge=0
else
  s.charge=math.min(0.8,s.charge+dt)
end
return s.charge>=0.8 and 24 or 0`,
      test: `local s=rules.new(1)
expect("충전 중",rules.boost(s,false,0.5),0)
s.offset=24 expect("부스트",rules.boost(s,false,0.31),24)
expect("제동",rules.boost(s,true,0.1),0)
s.offset=25 expect("중앙 이탈",rules.boost(s,false,1),0) expect("초기화",s.charge,0)`,
      links: [
        scene('배기 불꽃 위치와 회전', 'local exhaustX,exhaustY'),
        media('불꽃 프레임 선택', 'function ui.motion'),
      ],
    },
    {
      fn: 'game.split',
      hint: '첫 표시선까지 7초, 두 번째까지 총 15초라면 두 번째 구간은 8초예요. 차이를 구하기 전에 기준을 덮어쓰지 마세요.',
      title: '표시선 사이의 기록을 벌점까지 나눠 재요',
      why: '총 기록만 보면 어느 커브에서 시간을 잃었는지 알기 어려워요. 이전 표시선까지의 기록을 빼면 구간별 손해가 보여요.',
      task: '현재 벌점 포함 기록을 game.record로 계산하고 직전 기록 s.stamp와의 차이를 splits 끝에 추가하세요. 기준을 갱신하고 표시선을 통과한 화면 속 차량 위치 (carX,carY)에 ui.reward를 재생하세요.',
      check: '구간 기록에는 해당 구간에서 발생한 이탈 벌점만 들어가요.',
      initial: 'ui.reward(carX,carY)',
      code: `local now=game.record(s.elapsed,s.outside)
s.splits[#s.splits+1]=now-s.stamp
s.stamp=now
ui.reward(carX,carY)`,
      test: `local s=rules.new(1) s.elapsed,s.outside=3,1
rules.split(s,ui) expect("첫 구간",s.splits[1],3.5)
s.elapsed,s.outside=7,3 rules.split(s,ui)
expect("둘째 구간",s.splits[2],5) expect("누적",s.stamp,8.5)`,
      links: [
        scene('통과한 순간만 기록', 'if game.cross'),
        media('도입부와 주행 루프', 'function ui.loadMusic'),
      ],
    },
    {
      fn: 'game.lap',
      hint: '첫 바퀴에는 비교할 기록이 없어요. s.bestLap이 비었는지 먼저 확인하면 nil과 숫자를 비교하는 오류를 피할 수 있어요.',
      title: '출발선을 다시 지날 때 최고 랩을 갱신해요',
      why: '도전 코스에서는 두 바퀴를 달려요. 누적 시간에서 첫 바퀴 기록을 빼야 두 번째 바퀴가 더 빨랐는지 알 수 있어요.',
      task: 'game.record로 구한 누적 기록에서 lapStart를 빼 이번 랩 시간을 구하세요. bestLap이 없거나 더 빨랐다면 갱신해요. lapStart를 현재 기록으로 옮기고 laps를 1 올리세요.',
      check: '첫 바퀴 24초, 두 바퀴 누적 45초라면 최고 랩이 21초로 갱신돼요. 더 느린 랩에는 유지돼요.',
      initial: 's.laps=s.laps+1',
      code: `local now=game.record(s.elapsed,s.outside)
local lap=now-s.lapStart
if not s.bestLap or lap<s.bestLap then s.bestLap=lap end
s.lapStart=now
s.laps=s.laps+1`,
      test: `local s=rules.new(4) s.elapsed,s.outside=23,2
rules.lap(s) expect("첫 바퀴 벌점",s.bestLap,24)
s.elapsed=44 rules.lap(s) expect("더 빠른 랩",s.bestLap,21)
expect("두 바퀴",s.laps,2) expect("기준 이동",s.lapStart,45)
local a=rules.new(5) a.elapsed=22 rules.lap(a)
a.elapsed=47 rules.lap(a) expect("기록 유지",a.bestLap,22)`,
      links: [scene('결승 통과와 다음 랩', 'if s.next==5'), scene('최종 기록 표시', 'function game.summary')],
    },
  ],
  greenhouse: [
    {
      fn: 'game.spawn',
      hint: '두 길이라면 1, 2, 1, 2 순서예요. 종류는 문자열에서 시작과 끝을 같은 번호로 지정해 한 글자만 꺼내요.',
      title: '두 입구에 적을 교대로 보내요',
      why: '같은 물결도 빠른 돌진병과 느린 방패병이 다른 길을 택하면 합류 순서가 달라져요.',
      task: 'wave.order에서 number번째 문자 하나를 읽으세요. (number−1)을 경로 수로 나눈 나머지에 1을 더해 입구를 정하고 crawler에 종류, 경로, 기본 체력을 넘기세요.',
      check: '한 길이면 같은 입구를 쓰고, 두 길이면 1·2·1 순으로 나와요. 방패와 속도는 종류별로 달라요.',
      initial: 'return crawler("N",paths[1],wave.hp)',
      code: `local kind=wave.order:sub(number,number)
local lane=(number-1)%#paths+1
return crawler(kind,paths[lane],wave.hp)`,
      test: `local paths=rules.new(4).map.paths
local w={order="RSB",hp=10}
local a,b,c=rules.spawn(w,1,paths),rules.spawn(w,2,paths),rules.spawn(w,3,paths)
expect("첫 길",a.path,paths[1]) expect("둘째 길",b.path,paths[2])
expect("첫 길로 반복",c.path,paths[1]) expect("돌진",a.speed>b.speed,true)
expect("방패",b.shield,10) expect("여왕",c.kind,"B")
expect("단일 입구",rules.spawn(w,2,{paths[1]}).path,paths[1])`,
      links: [
        { label: '온실별 길과 편성표', file: 'field.lua', match: 'field.maps =' },
        scene('적 유형별 능력', 'local function crawler'),
        { label: '물결 예고와 남은 적 표시', file: 'hud.lua', match: 'local function wave' },
      ],
    },
    {
      fn: 'game.advance',
      hint: '0.3초가 지나는 동안 냉각이 0.1초 남아 있다면 처음 0.1초만 느리고 나머지 0.2초는 원래 속도예요.',
      title: '모퉁이를 돌고 냉각이 끝나면 속도를 회복해요',
      why: '냉각이 프레임 중간에 풀릴 때 남은 시간까지 느리게 움직이면 배속에 따라 전투 결과가 바뀌어요.',
      task: '이번 프레임에서 냉각이 남은 동안만 속도에 factor를 곱하고 나머지 시간은 원래 속도로 이동하세요. 냉각 시간 slow와 남은 거리 left는 0까지만 줄여요. 이동한 총거리로 field.at을 호출해 위치를 바꾸세요.',
      check: '초속 100에서 0.1초만 절반 속도라면 0.2초 동안 15픽셀을 움직여요. 코너를 지난 거리도 보존해요.',
      initial: `e.left=math.max(0,e.left-e.speed*dt)
e.x,e.y=field.at(e.path,e.path.length-e.left)`,
      code: `local chilled=math.min(dt,e.slow)
e.slow=e.slow-chilled
local distance=e.speed*(chilled*e.factor+dt-chilled)
e.left=math.max(0,e.left-distance)
e.x,e.y=field.at(e.path,e.path.length-e.left)`,
      test: `local s=rules.new(1) local e=rules.spawn(s.wave,1,s.map.paths)
e.speed,e.slow,e.factor=100,0.1,0.5
rules.advance(e,0.2) expect("냉각 해제",e.slow,0) expect("이동량",e.left,e.path.length-15)
local corner=e.path[2]
e.left=e.path.length-corner.span+5 rules.advance(e,0.1)
expect("꺾인 길 x",e.x,corner[1]) expect("꺾인 길 y",e.y,corner[2]+5)
rules.advance(e,30) expect("핵에 정지",e.left,0)`,
      links: [{ label: '경로 거리를 좌표로 바꾸기', file: 'field.lua', match: 'function field.at' }],
    },
    {
      fn: 'game.damage',
      hint: '위력이 7이고 방패가 3이면 방패가 3을 막고 체력은 4만 줄어요. 방패를 갱신하기 전에 막은 양을 기억하세요.',
      title: '방패가 깨져도 남은 피해를 전달해요',
      why: '큰 포탄 한 발이 얇은 방패에 모두 막히면 포격탑의 위력이 사라져요.',
      task: '방패와 위력 중 작은 값을 흡수량으로 정해요. shield에서 흡수량을 빼고 남은 위력만큼 hp를 깎아요.',
      check: '방패 3에 위력 2를 가하면 방패 1이 남고 다음 위력 4는 체력 3을 깎아요.',
      initial: 'e.hp=e.hp-power',
      code: `local absorbed=math.min(e.shield,power)
e.shield=e.shield-absorbed
e.hp=e.hp-(power-absorbed)`,
      test: `local e={hp=8,shield=3}
rules.damage(e,2) expect("일부 흡수",e.shield,1) expect("체력 보호",e.hp,8)
rules.damage(e,4) expect("방패 소진",e.shield,0) expect("남은 피해",e.hp,5)
rules.damage(e,1) expect("직접 피해",e.hp,4)`,
      links: [{ label: '체력과 방패 막대', file: 'field.lua', match: 'local function crawler' }],
    },
    {
      fn: 'game.blast',
      hint: '포격 범위의 중심은 맞은 적이에요. 그 적도 범위 안에 있으니 반복 전에 따로 때리면 두 번 피해를 입어요.',
      title: '냉각으로 묶고 포격으로 무리를 공격해요',
      why: '냉각은 뒤따르는 적이 따라잡을 시간을 벌어요. 포탄은 서로 다른 길의 적도 폭발 안에 있으면 맞혀요.',
      task: '3번 포격은 표적 중심 반경 radius 안의 살아 있는 적에게 한 번씩 damage를 적용하세요. 연사와 냉각은 표적만 때리고 2번 냉각은 slow를 1.2초로 갱신하세요.',
      check: '표적도 한 번만 맞고 폭발 반경 바로 바깥은 안전해요. 냉각을 반복해도 지속 시간이 쌓이지 않아요.',
      initial: 'game.damage(target,t.power)',
      code: `if t.kind==3 then
  for _,e in ipairs(enemies) do
    if e.hp>0 and (e.x-target.x)^2+(e.y-target.y)^2<=t.radius^2 then
      game.damage(e,t.power)
    end
  end
else
  game.damage(target,t.power)
  if t.kind==2 then target.slow=1.2 end
end`,
      test: `local a={x=10,y=20,hp=12,shield=0,slow=0}
local b={x=13,y=24,hp=8,shield=1,slow=0}
local c={x=14,y=24,hp=9,shield=0}
local t={kind=3,radius=5,power=3}
rules.blast({a,b,c},a,t) expect("폭심",a.hp,9) expect("경계 방패",b.hp,6) expect("밖",c.hp,9)
t.kind=2 rules.blast({a,b},a,t) rules.blast({a,b},a,t)
expect("냉각 갱신",a.slow,1.2) expect("옆 적",b.hp,6)
t.kind=1 rules.blast({a,b},b,t) expect("단일 사격",b.hp,3) expect("연사",b.slow,0)`,
      links: [scene('포탑별 사거리와 폭발 반경', 'local kits=')],
    },
    {
      fn: 'game.fire',
      hint: '남은 재장전 시간이 dt보다 짧으면 이번에 쏠 수 있어요. 표적을 찾기 전에 시간부터 줄이세요.',
      title: '재장전과 실제 사격 효과를 맞춰요',
      why: '연사와 포격의 공격 주기가 달라야 포탑을 섞는 의미가 생겨요. 표적이 없는 시간에는 탄을 아껴요.',
      task: 'cool과 flash에서 dt를 빼되 0에서 멈춰요. 재장전 중이거나 표적이 없으면 돌아가세요. 발사하면 blast를 호출하고 cool은 interval, flash는 0.15초로 설정한 뒤 ax와 ay에 명중 위치를 저장하세요.',
      check: '빈 길에서 재장전이 시작되지 않아요. 사격 직후 표적이 사라져도 광선은 명중한 자리에 남아요.',
      initial: `local e=game.target(enemies,t)
if e then game.blast(enemies,e,t) end`,
      code: `t.cool=math.max(0,t.cool-dt)
t.flash=math.max(0,t.flash-dt)
if t.cool>0 then return end
local e=game.target(enemies,t)
if not e then return end
game.blast(enemies,e,t)
t.cool,t.flash=t.interval,0.15
t.ax,t.ay=e.x,e.y`,
      test: `local s=rules.new(1) rules.place(s,1) local t=s.towers[1]
local e={x=t.x+10,y=t.y,hp=20,shield=0,left=80}
rules.fire(t,{},1) expect("발사 대기",t.cool,0)
rules.fire(t,{e},0.01) expect("첫 발",e.hp,20-t.power) expect("주기",t.cool,t.interval)
expect("효과",t.flash,0.15) expect("명중 x",t.ax,e.x) expect("명중 y",t.ay,e.y)
rules.fire(t,{e},0.1) expect("재장전 중",e.hp,20-t.power)
rules.fire(t,{e},t.interval) expect("다음 발",e.hp,20-2*t.power)`,
      links: [{ label: '광선과 충전 애니메이션', file: 'field.lua', match: 'if t.flash>0 then' }],
    },
    {
      fn: 'game.resolve',
      hint: '체력과 남은 거리가 동시에 0인 적은 처치로 세요. 두 번째 조건을 elseif로 연결하면 방어까지 깎이지 않아요.',
      title: '동시 처치와 핵 피해를 한 번씩 정산해요',
      why: '포탄 한 발로 여러 마리가 쓰러지면 앞에서부터 지울 때 바로 뒤의 적을 건너뛰기 쉬워요.',
      task: '적을 뒤에서부터 순회해요. 쓰러지면 bounty를 받고 destroyed를 1 늘려 ui.reward(e.x,e.y,true)를 재생해요. 살아서 핵에 도착하면 leak만큼 방어를 깎아요. 두 경우 모두 적을 지워요.',
      check: '핵에서 쓰러진 적은 처치로만 세고 동시에 빠져나간 방패병의 피해도 적용해요.',
      initial: `for i=#s.enemies,1,-1 do
  local e=s.enemies[i]
  if e.hp<=0 or e.left<=0 then
    if e.hp>0 then s.lives=s.lives-1 end
    table.remove(s.enemies,i)
  end
end`,
      code: `for i=#s.enemies,1,-1 do
  local e=s.enemies[i]
  if e.hp<=0 then
    s.money,s.destroyed=s.money+e.bounty,s.destroyed+1
    ui.reward(e.x,e.y,true)
    table.remove(s.enemies,i)
  elseif e.left<=0 then
    s.lives=s.lives-e.leak
    table.remove(s.enemies,i)
  end
end`,
      test: `local s=rules.new(1) reward:stop()
s.enemies={{hp=0,x=440,y=135,left=0,bounty=2},{hp=1,left=0,leak=2},
           {hp=-1,x=300,y=264,left=80,bounty=1},{hp=1,left=1}}
rules.resolve(s,ui) expect("동시 정산",#s.enemies,1) rules.resolve(s,ui)
expect("처치",s.destroyed,2) expect("방어",s.lives,4)
expect("자원",s.money,23) expect("처치 효과",#reward.bursts,2)`,
      links: [media('연쇄 처치 때 동작음 생략', 'function ui.feedback')],
    },
    {
      fn: 'game.sell',
      hint: 'refund가 이미 돌려줄 금액을 계산해요. 판매한 자리의 번호는 유지해야 하니 table.remove로 뒤 칸을 당기지 마세요.',
      title: '포탑을 팔아 다른 길목에 재투자해요',
      why: '합류 지점을 놓쳤어도 다시 배치할 기회를 줘요. 판매 손실이 있어 첫 위치 선택도 중요해요.',
      task: '빈 자리면 false를 돌려주세요. 포탑이 있으면 refund(t)로 계산한 총투자액의 70%를 자원에 더하고 자리를 nil로 비운 뒤 true를 돌려주세요.',
      check: '8에 지어 6에 강화한 포탑은 소수점 아래를 버려 9를 돌려줘요. 두 번 팔 수 없어요.',
      initial: 'return false',
      code: `local t=s.towers[slot]
if not t then return false end
s.money=s.money+refund(t)
s.towers[slot]=nil
return true`,
      test: `local s=rules.new(1) rules.place(s,1) rules.upgrade(s,1)
expect("판매",rules.sell(s,1),true) expect("환급",s.money,15)
expect("중복 판매",rules.sell(s,1),false) expect("다시 설치",rules.place(s,1),true)
expect("잔액",s.money,7)`,
      links: [
        scene('판매 금액 계산', 'local function refund'),
        { label: '표적과 판매 버튼 표시', file: 'hud.lua', match: 'function hud.sidebar' },
      ],
    },
    {
      fn: 'game.outcome',
      hint: '화면이 비어도 다음 적이 오는 중일 수 있어요. s.sent와 s.wave.count를 비교해 아직 나올 적이 있는지 확인하세요.',
      title: '세 물결을 연결하고 최종 승패를 판정해요',
      why: '빈 길은 잠깐의 공백일 수도 있어요. 마지막 적의 탈출로 핵이 무너진 경우에는 패배가 우선이에요.',
      task: '방어가 0 이하면 "lose"예요. 아직 등장할 적이나 남은 적이 있으면 nil을 돌려주세요. 세 번째 물결을 비우면 "win", 앞의 두 물결은 "prepare"로 준비 시간에 들어가요.',
      check:
        '포탑과 남은 방어를 유지하고 물결 사이에 자원 4를 받아요. 마지막 검사는 여섯 온실의 18개 물결을 실제로 진행해요.',
      initial: `if s.lives<=0 then return "lose" end
if s.sent==s.wave.count and #s.enemies==0 then return "win" end`,
      code: `if s.lives<=0 then return "lose" end
if s.sent<s.wave.count or #s.enemies>0 then return nil end
if s.index==3 then return "win" end
return "prepare"`,
      test: `local s=rules.new(1) expect("등장 대기",rules.outcome(s),nil)
s.sent=s.wave.count s.enemies={{hp=2}} expect("남은 적",rules.outcome(s),nil)
s.enemies={} expect("첫 준비",rules.outcome(s),"prepare")
s.index=2 expect("둘째 준비",rules.outcome(s),"prepare")
s.index=3 expect("마지막 승리",rules.outcome(s),"win")
s.lives=0 expect("핵 파괴 우선",rules.outcome(s),"lose")`,
      links: [
        scene('다음 물결과 준비 보너스', 'if result=="prepare"'),
        media('결과 화면으로 전환', 'if state.outcome'),
      ],
    },
  ],
  pulse: [
    {
      fn: 'game.noteY',
      hint: '정확히 칠 순간에는 남은 시간이 0이라 y가 246이어야 해요. 그보다 먼저라면 판정선 위에 보여야 해요.',
      title: '남은 시간을 판정선까지의 거리로 바꿔요',
      why: '음악과 같은 시계로 위치를 매번 계산하면 느린 프레임 뒤에도 노트가 박자에 맞아요.',
      task: '노트 시각 at과 elapsed의 차이에 초당 165픽셀을 곱해 판정선 y=246에서 빼세요.',
      check: '한 초 전에는 81, 정박이면 246, 지난 뒤에는 선 아래에 있어요.',
      initial: 'return 246-(at-elapsed)*100',
      code: 'return 246-(at-elapsed)*165',
      test: `expect("한 초 전",rules.noteY(2,1),81) expect("정박",rules.noteY(2,2),246)
expect("선 통과",rules.noteY(2,2.1),262.5)`,
      links: [
        media('OGG 길이에서 한 박 계산', 'state = rules.new'),
        { label: '판정선과 긴 음 그리기', file: 'platform.lua', match: 'local function drawNote' },
        { label: '한 칸이 반 박인 악보', file: 'score.lua', match: 'local stops=' },
      ],
    },
    {
      fn: 'game.adjust',
      hint: 'direction이 −1이면 10ms 줄어요. 115ms에서 한 번 올렸을 때 125ms가 되지 않도록 상한도 적용하세요.',
      title: '기기 지연을 밀리초 단위로 설정해요',
      why: '무선 이어폰을 쓰면 들리는 박자와 실제 재생 시점이 다를 수 있어요. 노트 데이터와 분리한 보정값을 둬요.',
      task: '기기마다 소리가 들리는 시간이 조금 달라요. direction이 1이면 delay를 10밀리초(ms) 늘리고 −1이면 그만큼 줄이세요. −120~120ms 사이로 제한하세요.',
      check: '위 키를 열세 번 눌러도 120ms에서 멈춰요.',
      initial: 'return delay',
      code: 'return math.max(-120,math.min(120,delay+direction*10))',
      test: `expect("한 칸",rules.adjust(0,1),10) expect("상한",rules.adjust(120,1),120)
expect("하한",rules.adjust(-120,-1),-120)`,
    },
    {
      fn: 'game.offset',
      hint: '1000ms가 1초예요. 50ms 늦게 눌렀을 때 delay가 50이면 보정한 오차는 0초가 돼요.',
      title: '입력과 노트가 같은 시계를 보게 해요',
      why: '보정값이 양수라면 더 늦게 눌러도 정박이 되어야 해요. 화면과 입력에서 같은 오차를 사용해요.',
      task: '경과 시간 s.elapsed와 음표 시각 note.at은 초 단위예요. 둘의 차이에서 s.delay만 초로 바꿔 빼세요. 빠르면 음수, 늦으면 양수가 나와야 해요.',
      check: '100ms 지연을 설정하고 0.1초 늦게 누르면 2점이에요.',
      initial: 'return s.elapsed-note.at',
      code: 'return s.elapsed-note.at-s.delay/1000',
      test: `local s=rules.new(1,0.5) s.delay=100 s.elapsed=2.1
expect("보정 후 정박",rules.offset(s,s.notes[1]),0)
rules.press(s,"f",nil,nil,ui) expect("보정된 점수",s.points,2)
s.delay=-50 expect("음수 보정",rules.offset(s,s.notes[1]),0.15)`,
      links: [
        media('재개 시 음악 위치 복원', 'if rules.keepTime and state'),
        scene('보정된 판정 시각', 'local offset=game.offset'),
      ],
    },
    {
      fn: 'game.pick',
      hint: '첫 후보가 0.1초 늦고 다음 후보가 0.03초 빠르다면 두 번째 음이 더 가까워요. 찾자마자 반환하지 마세요.',
      title: '같은 시각의 두 음을 어느 손으로도 먼저 쳐요',
      why: '동시 입력도 실제로는 한 손이 먼저 들어와요. 배열 맨 앞의 음만 보면 반대쪽 패드가 무시돼요.',
      task: 's.index부터 아직 누르지 않은 같은 레인의 음을 찾아요. game.offset의 절댓값이 0.16초 이내인 후보 중 가장 가까운 음을 반환하고, 이미 쓴 used 음은 제외하세요.',
      check: 'J와 F가 동시에 올 때 J를 먼저 처리해도 F가 남아요. 이미 친 음은 다시 점수를 주지 않아요.',
      initial: `local n=s.notes[s.index]
if n and n.lane==lane and math.abs(game.offset(s,n))<=0.16 then return n end`,
      code: `local best,gap
for i=s.index,#s.notes do
  local n=s.notes[i]
  local distance=math.abs(game.offset(s,n))
  if not n.used and n.lane==lane and distance<=0.16 and (not best or distance<gap) then
    best,gap=n,distance
  end
end
return best`,
      test: `local s=rules.new(5,0.5) s.elapsed=s.notes[1].at
expect("오른손 먼저",rules.pick(s,3),s.notes[2])
rules.press(s,"j",nil,nil,ui) expect("중복 없음",rules.pick(s,3),nil)
rules.press(s,"f",nil,nil,ui) expect("두 음 적중",s.points,4)
s=rules.new(1,0.5) s.notes={{lane=2,at=1},{lane=2,at=1.25}} s.elapsed=1.14
expect("가까운 음",rules.pick(s,2),s.notes[2])
s.elapsed=1.5 expect("범위 밖",rules.pick(s,2),nil)`,
      links: [
        scene('키와 패드 연결', 'local keys='),
        { label: '동시 입력 기호', file: 'score.lua', match: 'local lanes=' },
      ],
    },
    {
      fn: 'game.expire',
      hint: '이미 친 음과 놓친 음은 둘 다 다음 칸으로 넘어가요. 아직 칠 수 있는 음에서만 break로 반복을 멈춰요.',
      title: '프레임이 늦어져도 놓친 음만 정산해요',
      why: '동시에 들어온 음 중 한쪽만 눌렀다면 이미 친 쪽까지 놓침으로 세면 안 돼요.',
      task: 's.index에 음이 있는 동안 used이면 건너뛰세요. 아직 안 친 음은 game.offset이 0.16초를 넘을 때만 miss(s,"놓침")을 호출하고, 칠 수 있는 음을 만나면 멈춰요.',
      check: '여러 음을 건너뛰어도 다음에 칠 수 있는 음에서 멈추고 최고 연속은 남아요.',
      initial: 'if s.notes[s.index] and game.offset(s,s.notes[s.index])>0.16 then s.index=s.index+1 end',
      code: `while s.notes[s.index] do
  local note=s.notes[s.index]
  if not note.used then
    if game.offset(s,note)<=0.16 then break end
    miss(s,"놓침")
  end
  s.index=s.index+1
end`,
      test: `local s=rules.new(1,0.5) s.elapsed=2.9 s.delay=100 s.combo=3 s.best=5
rules.expire(s) expect("두 노트 놓침",s.misses,2) expect("다음 노트",s.index,3)
expect("연속 종료",s.combo,0) expect("최고 유지",s.best,5)
s.elapsed=99 rules.expire(s) expect("곡 끝",s.index,#s.notes+1)
s=rules.new(5,0.5) s.elapsed=2.2 s.notes[2].used=true
rules.expire(s) expect("남은 한쪽만 놓침",s.misses,1) expect("다음 차례",s.index,3)`,
    },
    {
      fn: 'game.sustain',
      hint: '끝까지 0.05초 남았을 때 손을 놓으면 성공이에요. 계속 누르고 있다면 끝에 도달할 때까지 판정을 미뤄요.',
      title: '긴 음의 끝까지 누른 시간을 판정해요',
      why: '긴 음의 시작을 맞혀도 바로 놓으면 짧은 음과 구분되지 않아요. 손을 뗀 시각과 꼬리의 위치를 비교해요.',
      task: 'game.offset(s,note)가 note.hold에 도달하면 "hit"을 반환하세요. 그 전에 손을 떼면(released) 남은 시간이 0.08초 이내일 때만 "hit", 더 일찍 놓으면 "drop"이에요. 아직 누르는 중이면 nil이에요.',
      check:
        '유지 중에는 꼬리가 판정선에 닿을 때 완주음이 한 번 울려요. 너무 일찍 놓으면 연속이 끊기고 짧은 저음만 나요.',
      initial: 'return "hit"',
      code: `local elapsed=game.offset(s,note)
if elapsed>=note.hold then return "hit" end
if released then
  if elapsed>=note.hold-0.08 then return "hit" end
  return "drop"
end`,
      test: `local s=rules.new(4,0.5) local n=s.notes[1]
s.elapsed=n.at+0.3
expect("누르는 중",rules.sustain(s,n,false),nil)
expect("일찍 해제",rules.sustain(s,n,true),"drop")
s.elapsed=n.at+n.hold-0.07 expect("끝까지 유지",rules.sustain(s,n,false),nil)
expect("끝 허용",rules.sustain(s,n,true),"hit")
s.delay=100 expect("보정 적용",rules.sustain(s,n,true),"drop")
local sounds={}
local probe={cue=function(name) sounds[#sounds+1]=name end,impact=ui.impact,reward=ui.reward}
s.delay=0 s.elapsed=n.at rules.press(s,"f",nil,nil,probe)
rules.release(s,"f",probe) expect("끊긴 음",s.misses,1) expect("점수 보류",s.points,0)
expect("일찍 놓은 소리",table.concat(sounds,","),"tone,damp")
sounds={}
s=rules.new(4,0.5) s.elapsed=s.notes[1].at
rules.press(s,"f",nil,nil,probe)
for i=1,3 do rules.update(s,s.beat/2,probe) end
rules.release(s,"f",probe) expect("한 번만 채점",s.points,2)
expect("유지와 완주음",table.concat(sounds,","),"tone,tone,tone,clear")`,
      links: [
        media('키를 뗀 시각 전달', 'function love.keyreleased'),
        scene('홀드 건반의 음높이', 'local midi=s.stop.tones'),
        scene('유지 중인 음 정산', 'local function finishHold'),
      ],
    },
    {
      fn: 'game.accent',
      hint: '같은 순간 소리가 두 번 나지 않도록 보상 효과는 소리 없이 보여 줘요. ui.reward에 넘기는 세 번째 값이 소리를 끄는 스위치예요.',
      title: '빠른 입력과 늦은 입력을 구분해 알려 줘요',
      why: '같은 1점이라도 다음 박자를 앞당겨야 할지 늦춰야 할지 알려 줘야 연습할 수 있어요.',
      task: 'ui.impact에 px, 246, held를 순서대로 넘기세요. 2점이면 ui.reward(px, 246, true)도 호출하고 "정확"을 돌려주세요. 1점이면 오차가 음수일 때 "빠름", 그 외에는 "느림"을 돌려주세요.',
      check: '판정음은 한 번만 들리고 정박에만 별이 더해져요.',
      initial: 'return "좋아요"',
      code: `ui.impact(px,246,held)
if points==2 then
  ui.reward(px,246,true)
  return "정확"
end
return offset<0 and "빠름" or "느림"`,
      test: `impact:stop() reward:stop()
expect("빠른 입력",rules.accent(-0.1,1,216,ui),"빠름")
expect("늦은 입력",rules.accent(0.1,1,422,ui),"느림") expect("별 대기",#reward.bursts,0)
expect("정확",rules.accent(0,2,422,ui),"정확")
expect("별 위치",reward.bursts[1] and reward.bursts[1].x,422) expect("패드 효과",#impact.bursts,3)
local quiet=false
local probe={impact=function(x,y,silent) quiet=silent end,reward=function() end}
rules.accent(0,2,216,probe,true) expect("홀드 완료음 중복 방지",quiet,true)
rules.accent(0,2,216,probe,false) expect("단타 소리 유지",quiet,false)`,
      links: [media('효과음 겹침 제어', 'function ui.feedback')],
    },
    {
      fn: 'game.advice',
      hint: '평균이 음수면 박자보다 빨리 누른 거예요. 지금보다 늦게 누르도록 안내하세요. 한 번도 못 맞혔다면 나누기 전에 처리해요.',
      title: '한 곡의 평균 오차로 다음 연주를 코치해요',
      why: '연속 수만으로는 반복해서 박자를 놓치는 원인을 알기 어려워요. 맞힌 음의 시간 차이를 누적해 입력 경향을 구해요.',
      task: 's.hits가 0이면 "첫 박 연습"을 돌려주세요. 그 외에는 s.errorSum을 s.hits로 나눠 평균을 구해요. −0.04초 미만이면 "조금 늦게", 0.04초 초과면 "조금 일찍", 그 사이는 "박자 유지"예요.',
      check: '놓친 노트는 평균에서 빠지고 빠른 입력이 반복되면 조금 늦게 치라는 조언이 나와요.',
      initial: 'return "박자 유지"',
      code: `if s.hits==0 then return "첫 박 연습" end
local mean=s.errorSum/s.hits
if mean< -0.04 then return "조금 늦게" end
if mean>0.04 then return "조금 일찍" end
return "박자 유지"`,
      test: `local s=rules.new(1,0.5) expect("모두 놓침",rules.advice(s),"첫 박 연습")
s.elapsed=1.9 rules.press(s,"f",nil,nil,ui) expect("앞선 연주",rules.advice(s),"조금 늦게")
s.elapsed=2.6 rules.press(s,"j",nil,nil,ui) expect("상쇄",rules.advice(s),"박자 유지")
s.errorSum=0.12 expect("뒤처진 연주",rules.advice(s),"조금 일찍")`,
      links: [scene('적중 오차 누적', 's.hits,s.errorSum'), scene('곡 종료 통계', 'function game.summary')],
    },
  ],
  lighthouse: [
    {
      fn: 'game.reply',
      hint: '신호가 {1,1,2}면 답신은 {2,1,1}이에요. 원본의 마지막 칸부터 읽으면서 새 배열 끝에 붙이세요.',
      title: '안개 속 호출을 거꾸로 읽어 답신을 만들어요',
      why: '수신 기록은 화면에서 계속 반복해요. 원본을 바꾸면 시도할 때마다 정답이 뒤집혀요.',
      task: 'signal은 짧은 빛 1과 긴 빛 2의 배열이에요. 마지막부터 첫 번째까지 새 배열에 담아 반환하세요.',
      check:
        '제목에서 2를 누르고 암호 쪽지를 읽으세요. 오른쪽 신호부터 입력하면 구조 요청을 받아요. 3으로 마지막 한 칸을 취소할 수 있어요.',
      initial: 'return signal',
      code: `local out={}
for i=#signal,1,-1 do out[#out+1]=signal[i] end
return out`,
      test: `local a={1,1,2,1}
expect("역순 답신",table.concat(rules.reply(a)),"1211")
expect("원본 유지",table.concat(a),"1121")
expect("섬의 구조 신호",table.concat(rules.reply(rules.new(2).case.signal)),"21221")`,
      links: [
        scene('답신과 점화 순서 비교', 'local pattern=c.order'),
        { label: '수신등과 신호 표시', file: 'watch.lua', match: 'local function radio' },
      ],
    },
    {
      fn: 'game.arrival',
      hint: '밤 11시 55분은 1435분이에요. 10분 뒤는 1445분에서 하루를 뺀 5분, 즉 다음 날 0시 5분이에요.',
      title: '자정을 넘는 표류 시각을 복원해요',
      why: '무전으로 들은 시각과 실제 시각은 달라요. 시계 오차와 남은 표류 시간을 모두 반영해야 해요.',
      task: '자정부터 흐른 시간을 분으로 표시해요. 기록 시각 c.logged에 보정값 c.offset과 표류 시간 c.drift를 더하세요. 자정을 넘어가면 다음 날 0분부터 세도록 1440으로 나눈 나머지를 돌려주세요.',
      check:
        '3장 해경 경로에서 해진이 알려 준 23시 40분에 20분과 30분을 더하면 다음 날 0시 30분이에요. 시각을 맞추고 확정하세요.',
      initial: 'return c.logged',
      code: 'return (c.logged+c.offset+c.drift)%1440',
      test: `expect("자정 통과",rules.arrival(rules.new(3).case),30)
expect("빠른 시계",rules.arrival({logged=110,offset=-15,drift=25}),120)
expect("정확히 자정",rules.arrival({logged=1430,offset=5,drift=5}),0)`,
    },
    {
      fn: 'game.neighbor',
      hint: '한 줄은 다섯 칸이에요. 5번에서 동쪽으로 가면 줄을 벗어나요. 남쪽으로 가면 10번이 돼요.',
      title: '해도 가장자리와 암초를 피해 이동해요',
      why: '가로 다섯 칸을 한 줄로 저장하면 동쪽 끝에서 다음 줄 서쪽 끝으로 넘어가는 문제가 생겨요.',
      task: '1~20번 칸에서 방향 1·2·3·4는 서·북·남·동이에요. 좌우 경계는 (pos−1)%5로 가려내요. 해도 밖이나 c.reefs에 표시된 암초라면 nil, 아니면 다음 칸 번호를 반환하세요.',
      check:
        '4장에서 출발점 왼쪽은 바다 밖이고 동쪽 한 칸 뒤 북쪽은 암초예요. 막힌 방향은 연료를 쓰지 않아요.',
      initial: 'return pos',
      code: `local col=(pos-1)%5
if (dir==1 and col==0) or (dir==4 and col==4) then return nil end
local delta={-1,-5,5,1}
local nextPos=pos+delta[dir]
if nextPos<1 or nextPos>20 or c.reefs[nextPos] then return nil end
return nextPos`,
      test: `local c=rules.new(4).case
for _,p in ipairs({{16,1},{10,4},{4,2},{18,3},{17,2}}) do
  expect("해도 경계와 암초 "..p[1],rules.neighbor(c,p[1],p[2]),nil)
end
expect("북진",rules.neighbor(c,16,2),11)
expect("동진",rules.neighbor(c,16,4),17)
expect("남진",rules.neighbor(c,1,3),6) expect("서진",rules.neighbor(c,8,1),7)`,
      links: [
        scene('여울과 부표 배치', 'reefs={'),
        { label: '항로 그리기', file: 'watch.lua', match: 'local function chart' },
      ],
    },
    {
      fn: 'game.docked',
      hint: '항로의 첫 칸은 출발지예요. 세 칸을 기록했다면 실제로 움직인 횟수는 두 번이에요.',
      title: '남은 연료와 부표를 거친 항로를 확인해요',
      why: '깃발에 닿아도 안전 수역을 거치지 않은 항로로는 구조정을 보낼 수 없어요. 출발 칸에는 연료가 들지 않아요.',
      task: 's.route 마지막이 s.case.port이고 이동 횟수가 s.case.fuel 이하면 항로에서 s.case.buoy를 찾아보세요. 부표까지 통과한 경우만 true예요.',
      check: '북·북·동·동·북·동·동이면 마지막 연료로 도착해요. 연료가 모자라면 항로만 다시 그려요.',
      initial: 'return false',
      code: `local r,c=s.route,s.case
if r[#r]~=c.port or #r-1>c.fuel then return false end
for _,pos in ipairs(r) do
  if pos==c.buoy then return true end
end
return false`,
      test: `local s=rules.new(4)
s.route={16,17,18,13,8,3,4,5} expect("부표 누락",rules.docked(s),false)
s.route={16,11,6,7,8,3,4} expect("도착 전",rules.docked(s),false)
s.route[8]=5 expect("마지막 연료",rules.docked(s),true)
table.insert(s.route,2,17) expect("연료 초과",rules.docked(s),false)`,
    },
    {
      fn: 'game.refute',
      hint: '무전만 맞거나 증거만 맞는 두 경우를 떠올려 보세요. 두 비교 결과를 and로 묶으면 둘 다 거절할 수 있어요.',
      title: '무전의 오류를 찾아 증거와 짝지어요',
      why: '잘못된 무전을 지적한 다음에는 그 말과 직접 모순되는 기록을 제시해야 해요.',
      task: '고른 무전 claim이 c.claim과 같고 제시한 기록 proof도 c.proof와 일치할 때만 true를 반환하세요.',
      check:
        '5장에서 해경 경로에서 북쪽에 낡은 부표가 있다는 무전과 부표 철거증을 연결해요. 마을 경로에서는 해진의 위치를 확인해요.',
      initial: 'return false',
      code: 'return claim==c.claim and proof==c.proof',
      test: `local c=rules.new(5).case
expect("직접 반증",rules.refute(c,2,1),true)
expect("다른 무전",rules.refute(c,1,1),false)
expect("다른 증거",rules.refute(c,2,2),false)
expect("바뀐 사건",rules.refute({claim=1,proof=3},1,3),true)`,
    },
    {
      fn: 'game.outlet',
      hint: '반사경은 북쪽부터 시계 방향으로 번호를 매겨요. turn이 4면 서쪽과 북쪽이 연결되므로 1로 들어온 빛은 4로 나가요.',
      title: '회전한 반사경에서 빛이 나갈 방향을 구해요',
      why: '꺾인 통로의 양쪽 틈 중 하나로 빛이 들어오면 나머지 틈으로 나가요. 막힌 면에 닿으면 멈춰요.',
      task: '여기서는 해도와 달리 북·동·남·서가 1·2·3·4예요. 반사경의 두 틈은 turn과 turn%4+1 방향에 있어요. 빛이 들어온 방향 entry가 한 틈과 맞으면 다른 틈의 번호를, 둘 다 아니면 nil을 돌려주세요.',
      check: '4번 방향으로 돌린 반사경은 서쪽과 북쪽이 열려 있어요. 서쪽에서 온 빛은 북쪽으로 나가요.',
      initial: 'return nil',
      code: `local other=turn%4+1
if entry==turn then return other end
if entry==other then return turn end
return nil`,
      test: `expect("서에서 북",rules.outlet(4,4),1)
expect("북에서 서",rules.outlet(4,1),4)
expect("막힌 면",rules.outlet(4,2),nil)
expect("남에서 동",rules.outlet(2,3),2)`,
    },
    {
      fn: 'game.trace',
      hint: '두 번째 거울에서 처음 어긋났다면 통과한 거울은 한 개예요. 끝까지 맞았을 때만 3을 돌려주세요.',
      title: '세 반사경을 돌려 구조를 도와요',
      why: '앞쪽 반사경이 어긋나면 그 뒤는 어두워져요. 해진이 있는 갑판과 물에 빠진 사람의 위치도 구분해야 해요.',
      task: '입구 방향은 차례로 서·남·서(4,3,4), 필요한 출구는 북·동·남(1,2,3)이에요. 수색대가 직접 구조하는 경로(rescue가 2)에서는 마지막 출구를 북쪽 1로 바꿔요. game.outlet에 turns[i]와 입구를 넘겨 처음 어긋난 곳 직전까지의 성공 수를 돌려주세요.',
      check:
        '해진을 도우려면 남쪽 갑판, 수색대를 도우려면 북쪽 바다를 비춰요. 6장 연습의 조사 화면에서 B를 눌러 두 경로를 비교하세요.',
      initial: 'return 0',
      code: `local entry,exit={4,3,4},{1,2,rescue==2 and 1 or 3}
for i=1,3 do
  if game.outlet(turns[i],entry[i])~=exit[i] then return i-1 end
end
return 3`,
      test: `expect("첫 반사경 차단",rules.trace({3,2,3}),0)
expect("두 번째 차단",rules.trace({4,1,3}),1)
expect("북쪽 바다로 향한 빛",rules.trace({4,2,4}),2)
expect("해진의 갑판까지 연결",rules.trace({4,2,3},1),3)
expect("수색대 구조 지점",rules.trace({4,2,4},2),3)
expect("수색대 경로에서 남쪽 배",rules.trace({4,2,3},2),2)`,
      links: [{ label: '반사경과 빛 그리기', file: 'watch.lua', match: 'local function mirrors' }],
    },
    {
      fn: 'game.ending',
      hint: '첫 번째 선택으로 줄을 고르고 두 번째 선택으로 칸을 골라요. 마을과 해진을 골랐다면 둘째 줄 첫 칸인 “노란 모자”예요.',
      title: '두 번의 선택으로 네 가지 결말을 만들어요',
      why: '2장에서 누구를 불렀는지와 5장에서 누구에게 구조를 맡겼는지에 따라 결말을 달리해요. 일지를 다 모으면 첫 장의 세 번의 노크와 이어지는 후일담도 열려요.',
      task: '6장에서는 s.crew로 해경(1)과 마을(2) 중 한 줄을 고르세요. s.rescue가 해진(1)이면 해경은 “돌려준 튜브”, 마을은 “노란 모자”예요. 수색대(2)라면 각각 “목소리를 따라”, “네 개의 손”이에요.',
      check:
        '1~5장에서는 실수가 있으면 “재도전 성공”, 실수 없이 도움을 받으면 “공동 해결”, 혼자 풀면 “단독 해결”이 나오나요? 6장에서는 두 선택에 따라 결말이 달라져야 해요.',
      initial: 'return "교대 기록"',
      code: `if s.level==6 then
  local titles={{"돌려준 튜브","목소리를 따라"},{"노란 모자","네 개의 손"}}
  return titles[s.crew][s.rescue]
end
if s.mistakes>0 then return "재도전 성공" end
if s.helped then return "공동 해결" end
return "단독 해결"`,
      test: `local s=rules.new(1)
expect("혼자 해결",rules.ending(s),"단독 해결")
s.helped=true expect("도움",rules.ending(s),"공동 해결")
s.mistakes=1 expect("다시 시도",rules.ending(s),"재도전 성공")
s.level=6
for crew,row in ipairs({{"돌려준 튜브","목소리를 따라"},{"노란 모자","네 개의 손"}}) do
  for plan,title in ipairs(row) do
    s.crew,s.rescue=crew,plan
    expect("선택에 따른 결말",rules.ending(s),title)
  end
end`,
      links: [
        scene('무전 선택지', 'local decisions='),
        scene('경로별 단서 변경', 'local function loadScene'),
        scene('마지막 대사', 'function game.summary'),
      ],
    },
  ],
}
