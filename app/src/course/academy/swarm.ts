import { step, type Lab } from './lesson.ts'
export const swarm: Lab = {
  title: '반딧불 구조대',
  topic: '2D 심화 · AI와 성능 최적화',
  controls: '커서로 이동 · 클릭 또는 Space로 신호 · G 격자 · R 새 판',
  goal: '어둠 속 반딧불을 신호로 불러 모아요. 전체 검사와 주변 검사에서 살펴본 개체 수를 비교해요.',
  reuse: '이벤트를 보내는 대상을 공간으로 좁히고 순찰, 추적, 구조 행동을 나눠요.',
  play: [
    '무리 가까이 포인터를 옮겨 클릭하세요. 원 안의 반딧불이 다가와요.',
    'G로 격자를 켜고 모서리에서 후보 수를 비교하세요. 12마리를 구조하세요.',
  ],
  challenge:
    '개체를 300마리로 늘려 전체 비교와 격자 방식의 검사 횟수와 실제 프레임 시간을 각각 측정하세요. 격자 재구성 비용도 포함하세요.',
  engines: [
    'ObjectPool<T>로 효과를 재사용하고 Profiler에서 할당량을 확인해요.',
    '노드를 숨겨 재사용하고 모니터에서 처리 시간과 노드 수를 비교해요.',
    'Behavior Tree로 행동을 나누고 Unreal Insights에서 게임 스레드를 측정해요.',
  ],
  lessons: [
    step(
      'decide(mode,d)',
      '거리로 행동을 선택해요',
      '하나의 개체가 순찰, 추적, 구조 상태를 오가요.',
      [
        '왜 경계 거리가 두 개일까요?',
        '처음에는 48 이내에서 신호를 받아요. 따라오는 중에는 80까지 기다려요.',
        '시작과 중단의 기준을 달리하면 경계에서 계속 상태가 바뀌지 않아요.',
      ],
      '거리 d가 9 이하면 "safe", 48 이하거나 이미 "follow"이고 80 이하면 "follow", 나머지는 "roam"이에요.',
      '가장 가까운 경우부터 판단하세요.',
      '클릭하면 주변 개체의 색이 바뀌어요.',
      'return "roam"',
      `if d<=9 then return "safe" end
if d<=48 or (mode=="follow" and d<=80) then return "follow" end
return "roam"`,
      `for _,a in ipairs({{"roam",9,"safe"},{"roam",48,"follow"},{"roam",49,"roam"},{"follow",80,"follow"},{"follow",81,"roam"}}) do expect("거리 "..a[2],decide(a[1],a[2]),a[3]) end`,
    ),
    step(
      'seek(a,x,y,stepSize)',
      '목표를 지나치지 않고 다가가요',
      '추적은 방향을 정한 뒤 남은 거리 안에서 이동하는 행동이에요.',
      [
        '아주 짧은 거리에서는?',
        '목표가 2픽셀 앞인데 5픽셀 전진하면 통과해요.',
        '거리 대비 가능한 이동 비율을 1 이하로 제한해요.',
      ],
      'a의 x,y를 목표까지 최대 stepSize만큼 직선 이동하세요. 제자리면 유지해요.',
      '거리 d가 0보다 클 때 math.min(1,stepSize/d)를 차이에 곱해요.',
      '따라온 개체가 진동 없이 구조돼요.',
      'return',
      `local dx,dy=x-a.x,y-a.y
local d=math.sqrt(dx*dx+dy*dy)
if d==0 then return end
local t=math.min(1,stepSize/d)
a.x,a.y=a.x+dx*t,a.y+dy*t`,
      `local a={x=0,y=0} seek(a,6,8,5) expect("가로",a.x,3) expect("세로",a.y,4) seek(a,6,8,8) seek(a,6,8,9) expect("정지",a.y,8)`,
    ),
    step(
      'slot(x,y,size)',
      '공간을 격자로 나눠요',
      '점이 속한 열과 행을 0부터 세요. 음수도 같은 간격으로 나눠요.',
      [
        '어느 쪽 칸에 속할까요?',
        '칸 크기가 48이면 47.9는 0열, 48은 1열이에요.',
        '-1은 왼쪽 칸이므로 -1열이에요.',
      ],
      'x와 y를 size로 나눠 내림한 두 번호를 반환하세요.',
      '각 축에 math.floor를 적용해요.',
      'G를 눌러 포인터가 속한 격자를 확인해요.',
      'return 0,0',
      'return math.floor(x/size),math.floor(y/size)',
      `local x,y=slot(48,47,48) expect("열",x,1) expect("행",y,0) x,y=slot(-1,90,30) expect("음수",x,-1) expect("크기",y,3)`,
    ),
    step(
      'indexByCell(list,size)',
      '칸마다 개체를 모아요',
      '공간 인덱스는 같은 영역에 있는 대상을 빠르게 찾도록 묶은 목록이에요.',
      [
        '번호가 같은 행과 열은 어떻게 구별할까요?',
        '열과 행을 콜론으로 이어 "2:5" 같은 키를 만들어요.',
        '객체 대신 사본을 넣으면 추적 명령이 원래 객체에 전달되지 않아요.',
      ],
      '각 객체에서 slot을 호출하세요. 열..":"..행 키 아래 객체를 순서대로 모아 테이블을 반환하세요.',
      '처음 본 칸이면 빈 배열을 만들어요.',
      '한 칸 안의 여러 개체를 모두 보존해요.',
      'return {}',
      `local grid={}
for _,a in ipairs(list) do
  local x,y=slot(a.x,a.y,size)
  local k=x..":"..y
  grid[k]=grid[k] or {}
  table.insert(grid[k],a)
end
return grid`,
      `local a={x=41,y=5} local g=indexByCell({a,{x=46,y=4},{x=2,y=40}},20) expect("같은 칸",#g["2:0"],2) expect("참조",g["2:0"][1],a) expect("다른 칸",#g["0:2"],1)`,
    ),
    step(
      'nearby(grid,x,y,list)',
      '이웃 아홉 칸만 검사해요',
      '신호 반경이 칸 폭 이하면 바로 옆 칸까지만 살피면 돼요.',
      [
        '대각선 이웃도 필요할까요?',
        '모서리 양편의 두 점은 서로 다른 행과 열이어도 아주 가까워요.',
        '먼저 후보를 모은 뒤 실제 거리는 따로 계산해요.',
      ],
      '열 x, 행 y 주변 3×3칸의 모든 객체를 새 배열에 넣어 반환하세요. 전체 목록 list는 비교용이에요.',
      '없는 칸은 빈 배열로 취급해요.',
      '클릭 뒤 상단에 120보다 작은 후보 수가 보여요.',
      'return list',
      `local result={}
for i=x-1,x+1 do
  for j=y-1,y+1 do
    for _,a in ipairs(grid[i..":"..j] or {}) do table.insert(result,a) end
  end
end
return result`,
      `local a={{x=0,y=0},{x=95,y=95},{x=96,y=96}} local g=indexByCell(a,48) expect("대각선",#nearby(g,0,0,a),2) expect("끝",#nearby(g,3,3,a),1) expect("빈 곳",#nearby(g,-5,0,a),0)`,
    ),
    step(
      'acquire(pool,x,y)',
      '빛 효과를 재사용해요',
      '객체 풀은 수명이 끝난 효과를 지우지 않고 다시 사용해요.',
      [
        '모두 사용 중이면?',
        '풀의 크기는 고정이에요. 빈자리가 없으면 이번 장식만 생략해요.',
        '재사용할 때는 예전 위치와 잔여 시간을 덮어써요.',
      ],
      'pool에서 life가 0 이하인 첫 항목에 x,y와 life=0.6을 기록해 그 항목을 반환하세요. 없으면 nil이에요.',
      '이미 살아 있는 효과를 건너뛰세요.',
      '구조된 자리에 확산하는 고리가 떠요.',
      'return nil',
      `for _,p in ipairs(pool) do
  if p.life<=0 then
    p.x,p.y,p.life=x,y,0.6
    return p
  end
end`,
      `local a,b={life=0.4},{life=-1} local pool={a,b} expect("재사용",acquire(pool,8,9),b) expect("위치",b.x,8) expect("수명",b.life,0.6) expect("가득 참",acquire(pool,2,3),nil) expect("크기",#pool,2)`,
    ),
    step(
      'summary(all,checked,saved)',
      '절약한 비교 횟수를 표시해요',
      '검사 수와 실행 시간은 다른 지표예요. 표시는 실제로 줄어든 거리 검사에 한정해요.',
      [
        '후보가 반으로 줄면 두 배 빠를까요?',
        '격자를 만들고 목록을 순회하는 비용도 들어요.',
        '보기의 성능 측정에서 프레임 시간과 함께 해석하세요.',
      ],
      '전체 all 중 건너뛴 비율을 정수 퍼센트로 내림하고 saved가 12 이상인지 함께 반환하세요. all=0이면 0%예요.',
      '(all-checked)*100/all을 계산하기 전에 0을 확인해요.',
      '구조 12마리에서 완료되고 R로 새 판이 열려요.',
      'return 0,false',
      `local rate=0
if all>0 then rate=math.floor((all-checked)*100/all) end
return rate,saved>=12`,
      `local p,w=summary(3,1,11) expect("절약",p,66) expect("진행",w,false) p,w=summary(0,0,12) expect("빈 목록",p,0) expect("목표",w,true)
love.keypressed("r") for i=1,12 do local a=bugs[i] love.mousepressed(a.x,a.y,1) end expect("구조 성공",saved>=12,true) love.keypressed("r") expect("새 판",saved,0)`,
    ),
  ],
}
