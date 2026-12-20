import { genreIds, type GenreId } from '../project/model.ts'
import type { SfxPreset } from '../project/effects.ts'
import { workshops } from './genre-workshop.ts'
import type { Exercise } from './advanced.ts'

type GenreLesson = Pick<Exercise, 'title' | 'task' | 'check' | 'fn' | 'initial' | 'code'> & {
  test: string
}
type GenreCourse = {
  title: string
  genre: string
  goal: string
  pitch: string
  controls: string
  accent: readonly [number, number, number]
  assets: readonly [string, SfxPreset, string]
  play: readonly string[]
  lessons: readonly GenreLesson[]
}

export const genres: Record<GenreId, GenreCourse> = {
  breaker: {
    title: '성층권 반사대',
    genre: '아케이드',
    pitch:
      '반사대 끝에서 바뀌는 한 끗의 각도로 마지막 블록까지 노리세요. 강화 블록과 엇갈린 대형을 뚫고 남은 공으로 보너스를 챙기는 6라운드 아케이드입니다.',
    goal: '반사대를 움직여 공을 튕기고, 여섯 구역의 장애물을 모두 없애요.',
    controls: '←·→ 또는 화면 터치로 반사대 이동. P로 일시정지, M으로 소리 전환.',
    accent: [0.3, 0.79, 0.88],
    assets: ['reflector', 'reflector', 'orbital'],
    play: [
      '좌우 또는 달려오는 공 아래를 눌러 반사대를 움직이세요.',
      '반사대 중앙과 끝에 공을 맞혀 각도가 바뀌는지 보세요.',
      '두 번 맞혀야 하는 장애물도 없애고 다음 라운드를 시작하세요.',
    ],
    lessons: [
      {
        title: '장애물 배열로 세 라운드를 만드세요',
        fn: 'game.layout',
        initial: 'return {}',
        task: '라운드가 높아질수록 줄을 한 줄 늘리세요. 기본 3판을 기준으로 각 줄에 장애물 7개를 놓고, 세 번째 라운드의 첫 줄은 두 번 맞혀야 부서지게 만드세요.',
        check: '라운드별 장애물은 7·14·21개이고, 세 번째 라운드에 강화 장애물이 7개 보여요.',
        code: `local bricks = {}
for row = 1, level do
  for col = 1, 7 do
    bricks[#bricks+1] = {x=76+(col-1)*81, y=83+(row-1)*25, hp=level==3 and row==1 and 2 or 1}
  end
end
return bricks`,
        test: `expect("첫 배열",#rules.layout(1),7) expect("두 번째 배열",#rules.layout(2),14)
local b=rules.layout(3) expect("세 번째 배열",#b,21)
expect("강화 첫 줄",b[1].hp,2) expect("일반 줄",b[8].hp,1)`,
      },
      {
        title: '반사 위치로 공의 각도를 바꾸세요',
        fn: 'game.rebound',
        initial: 'return 0, -170',
        task: '반사대 왼쪽 끝을 -1, 가운데를 0, 오른쪽 끝을 1로 받습니다. 가로 속도는 최대 240으로 비례하게 하고, 공은 위쪽으로 초당 225픽셀씩 보내세요.',
        check: '중앙에서는 곧게, 끝에서는 왼쪽과 오른쪽으로 벌어져요.',
        code: 'return offset * 240, -225',
        test: `for _,n in ipairs({-1,-0.5,0,0.5,1}) do
  local x,y=rules.rebound(n) expect("반사 위치 "..n,x,n*240) expect("위로 이동",y,-225)
end`,
      },
      {
        title: '부서진 장애물만 세고 마지막에 끝내세요',
        fn: 'game.hit',
        initial: 'return',
        task: '남은 내구도를 하나 낮추세요. 내구도가 처음 0이 될 때만 점수를 올리고 배열에 남은 장애물이 없으면 승리 상태로 바꾸세요.',
        check:
          '강화 장애물은 한 번 맞아도 점수가 그대로예요. 마지막 장애물을 부쉈을 때 다음 라운드를 열 수 있어요.',
        code: `if brick.hp <= 0 then return end
brick.hp = brick.hp - 1
if brick.hp > 0 then return end
s.score = s.score + 1
for _,nextBrick in ipairs(s.bricks) do
  if nextBrick.hp > 0 then return end
end
s.outcome = "win"`,
        test: `local a,b={hp=2},{hp=1} local s={bricks={a,b},score=0}
rules.hit(s,a) expect("강화가 남으면 점수 유지",s.score,0)
rules.hit(s,a) rules.hit(s,a) expect("중복 점수 방지",s.score,1)
expect("장애물이 남음",s.outcome,nil)
rules.hit(s,b) expect("마지막 장애물",s.outcome,"win") expect("최종 점수",s.score,2)`,
      },
    ],
  },
  circuit: {
    title: '새벽 배선소',
    genre: '논리 퍼즐',
    pitch:
      '새벽이 오기 전에 배선소의 모든 신호를 끄세요. 한 번에 십자로 바뀌는 4×4 회로 여섯 개에 도전하고, 한 수씩 되돌리며 목표 수를 줄여 보세요.',
    goal: '칸을 눌러 십자 방향의 신호를 뒤집고, 여섯 가지 배치에서 모든 신호를 끕니다.',
    controls: '방향키와 Space 또는 칸 터치. Z로 한 수 취소, R로 다시 배치.',
    accent: [0.42, 0.87, 0.62],
    assets: ['relay-light', 'relay', 'wiring'],
    play: [
      '가운데 칸과 모서리 칸을 눌러 함께 바뀌는 신호를 비교하세요.',
      '같은 칸을 두 번 누르면 처음 상태로 돌아와요.',
      '모든 불을 끄거나 다시 배치해 다른 순서로 풀어 보세요.',
    ],
    lessons: [
      {
        title: '모서리와 중앙의 이웃을 계산하세요',
        fn: 'game.neighbors',
        initial: 'return {cell}',
        task: '자기 자신과 상하좌우 이웃을 구하세요. 4×4 판 바깥이나 반대쪽 줄로 넘어가는 이웃은 넣지 마세요.',
        check: '왼쪽 위 1번은 1·2·5번, 안쪽 6번은 다섯 칸에 영향을 줘요.',
        code: `local out = {cell}
local col = (cell-1)%4+1
if col > 1 then out[#out+1]=cell-1 end
if col < 4 then out[#out+1]=cell+1 end
if cell > 4 then out[#out+1]=cell-4 end
if cell <= 12 then out[#out+1]=cell+4 end
return out`,
        test: `for _,c in ipairs({{1,"1,2,5"},{4,"3,4,8"},{6,"2,5,6,7,10"},{16,"12,15,16"}}) do
  local list=rules.neighbors(c[1]) table.sort(list)
  expect(c[1].."번 칸의 이웃",table.concat(list,","),c[2])
end`,
      },
      {
        title: '같은 스위치를 두 번 누르면 되돌아오게 하세요',
        fn: 'game.toggle',
        initial: 'return',
        task: '구한 이웃만 방문해 보드 값을 각각 반대로 바꾸세요. 켜진 칸은 꺼지고 꺼진 칸은 켜져야 합니다.',
        check: '모서리를 누르면 세 칸만 바뀌고 한 번 더 누르면 세 칸이 모두 처음으로 돌아가요.',
        code: `for _,position in ipairs(game.neighbors(cell)) do
  board[position]=not board[position]
end`,
        test: `local b={} for i=1,16 do b[i]=false end
rules.toggle(b,4) expect("누른 칸",b[4],true) expect("줄 반대편",b[5],false)
expect("위치 8",b[8],true) rules.toggle(b,4) expect("같은 칸 재입력",b[4],false)`,
      },
      {
        title: '모든 칸을 확인해 완료를 선언하세요',
        fn: 'game.solved',
        initial: 'return false',
        task: '칸 수가 달라져도 배열 끝까지 확인하세요. 켜진 칸이 하나라도 있으면 진행을 계속하세요.',
        check: '마지막 불 하나를 끌 때만 다음 라운드로 넘어가요.',
        code: `for _,on in ipairs(board) do
  if on then return false end
end
return true`,
        test: `local b={} for i=1,16 do b[i]=false end
if rules.undo then b[17]=true expect("큰 판의 마지막 신호",rules.solved(b),false) b[17]=nil end
expect("다 꺼짐",rules.solved(b),true) b[16]=true expect("끝 칸이 켜져 있음",rules.solved(b),false)`,
      },
    ],
  },
  courier: {
    title: '바람 우편',
    genre: '플랫포머',
    pitch:
      '바람 위에 놓인 발판을 뛰어넘어 봉투 두 통을 배달하세요. 여섯 개의 경로마다 마지막으로 봉투를 주운 자리에서 단 한 번 구조받을 수 있습니다.',
    goal: '여섯 구간의 발판을 뛰어넘어 봉투를 챙기고 우체통에 배달합니다.',
    controls: '←·→로 걷고 Space로 점프. 터치는 아래쪽의 왼쪽·점프·오른쪽 버튼. 같은 방향을 다시 누르면 정지.',
    accent: [0.42, 0.79, 0.69],
    assets: ['wind-courier', 'courier', 'wind-mail'],
    play: [
      '발판을 옮겨 다니며 가운데 두 발판의 봉투를 주우세요.',
      '발판 아래에서 뛰면 통과하고 위에서 떨어지면 착지해요.',
      '봉투 두 개를 들고 오른쪽 우체통에 닿으세요.',
    ],
    lessons: [
      {
        title: '땅을 딛고 있을 때만 뛰게 하세요',
        fn: 'game.jump',
        initial: 'return false',
        task: '발판 위라면 세로 속도를 -340으로 바꾸고 공중 상태가 되었다고 기록하세요. 공중에서 추가 점프는 건너뛰세요.',
        check: '지상에서는 뛰고 공중에서 여러 번 눌러도 더 높이 날지 않아요.',
        code: `if not s.ground then return false end
s.vy, s.ground = -340,false
return true`,
        test: `local s={ground=true,vy=0} expect("지상 점프",rules.jump(s),true)
expect("위로 솟는 속도",s.vy,-340) expect("공중 재입력",rules.jump(s),false)`,
      },
      {
        title: '발판 위를 지나 내려올 때 착지하세요',
        fn: 'game.land',
        initial: 'return false',
        task: '발의 가로 좌표가 발판에 들어오고, 이번 프레임에서 위쪽에서 아래로 발판 높이를 통과했을 때만 착지를 승인하세요.',
        check: '위에서 내려오면 멈추고 아래에서 올라가거나 가장자리 밖으로 떨어지면 통과해요.',
        code: `return x>=platform[1] and x<=platform[1]+platform[3]
  and oldY<=platform[2] and newY>=platform[2] and newY>oldY`,
        test: `local p={100,200,90}
expect("위에서 모서리에 착지",rules.land(199,201,190,p),true)
expect("아래에서 뛰어오름",rules.land(201,199,150,p),false)
expect("발판 바깥",rules.land(199,201,191,p),false)`,
      },
      {
        title: '봉투와 도착 위치를 함께 검사하세요',
        fn: 'game.delivery',
        initial: 'return false',
        task: '봉투를 둘 다 갖고 있고 마지막 발판 위에 서서 우체통 중심 x=582에서 22픽셀 이내일 때 배달을 완료하세요.',
        check: '같은 자리에 서도 봉투가 부족하거나 공중에 있으면 다음 구간이 열리지 않아요.',
        code: `return s.carried>=2 and s.ground and math.abs(s.x-582)<=22
  and s.y==s.platforms[4][2]`,
        test: `local s=rules.new(1) s.x,s.y,s.carried,s.ground=582,s.platforms[4][2],1,true
expect("봉투 부족",rules.delivery(s),false) s.carried=2
expect("두 봉투",rules.delivery(s),true) s.ground=false expect("공중",rules.delivery(s),false)`,
      },
    ],
  },
  coast: {
    title: '해안선 타임어택',
    genre: '레이싱',
    pitch:
      '옆바람이 부는 해안선에서 세 개의 깃발을 모두 통과하세요. 도로를 벗어난 만큼 기록에 벌점이 붙습니다. 여섯 코스의 제한 시간 안에 결승선을 넘으세요.',
    goal: '여섯 코스에서 커브를 따라 달리며 세 체크포인트를 순서대로 통과하는 타임어택을 완성해요.',
    controls: '왼쪽으로 미는 바람에 맞서 ←·→ 또는 도로 터치로 조향. ↓ 또는 화면 브레이크로 감속.',
    accent: [0.95, 0.56, 0.32],
    assets: ['coast-car', 'checkpoint', 'tide-road'],
    play: [
      '도로 중앙선을 따라가며 코너가 다가오는 것을 보세요.',
      '도로 밖에서는 감속해요. 브레이크로 조향할 시간을 벌어 보세요.',
      '도로 안쪽에서 표시선을 세 번 통과해야 결승을 인정해요.',
    ],
    lessons: [
      {
        title: '같은 거리에서 같은 커브를 그리세요',
        fn: 'game.center',
        initial: 'return 320',
        task: '거리 값을 이용해 도로 중앙을 좌우로 움직이세요. 진폭은 50 + 라운드 × 14, 각도는 거리 ÷ 118로 정하세요.',
        check: '제자리에서는 320, 주행 중에는 좌우로 휘고 속도를 바꿔도 도로 모양은 같아요.',
        code: 'return 320 + math.sin(distance/118) * (50 + level*14)',
        test: `expect("출발선 중앙",rules.center(0,1),320)
expect("1라운드 커브",rules.center(118*math.pi/2,1),384)
expect("3라운드 반대 커브",rules.center(118*math.pi*1.5,3),228)`,
      },
      {
        title: '도로와 브레이크에 따라 속도를 정하세요',
        fn: 'game.speed',
        initial: 'return 85',
        task: '도로 밖이면 60, 브레이크를 밟으면 82, 달릴 때는 152픽셀/초를 돌려주세요. 도로 밖 규칙이 우선이에요.',
        check: '브레이크를 놓으면 빨라지고 도로 밖에 나가면 브레이크 여부와 관계없이 가장 느려져요.',
        code: `if offRoad then return 60 end
if braking then return 82 end
return 152`,
        test: `expect("정상 속도",rules.speed(false,false),152) expect("브레이크",rules.speed(false,true),82)
expect("이탈 우선",rules.speed(true,true),60)`,
      },
      {
        title: '체크포인트를 순서대로 통과하게 하세요',
        fn: 'game.cross',
        initial: 'return false',
        task: '이전 거리보다 앞에 있고 새 거리 이내인 다음 표시선을 찾으세요. 표시선 위치의 도로 중앙과 차량의 차이가 86 이내일 때만 체크포인트를 한 칸 넘기세요.',
        check: '표시선 직전은 미통과, 도로 안에서 넘어가면 통과, 도로 밖으로 지나치면 인정되지 않아요.',
        code: `local marker=checkpoints[s.next]
if not marker or previous>=marker or s.distance<marker then return false end
if math.abs(s.x-game.center(marker,s.level))>86 then return false end
s.next=s.next+1
return true`,
        test: `local s=rules.new(1) s.distance,s.x=399,rules.center(400,1)
expect("선 직전",rules.cross(s,398),false)
s.distance=401 expect("첫 선",rules.cross(s,399),true) expect("다음 번호",s.next,2)
s.distance,s.x=901,30 expect("도로 밖 통과",rules.cross(s,899),false)`,
      },
    ],
  },
  greenhouse: {
    title: '유리 온실 방어선',
    genre: '타워 디펜스',
    pitch:
      '여섯 자리와 시작 자원 12개로 유리 온실을 지키세요. 새 포탑을 놓을지 길목의 포탑을 강화할지 결정하며 여섯 물결을 막아 내는 전략 방어 게임입니다.',
    goal: '여섯 자리 중 포탑을 놓을 곳을 정해 여섯 물결에서 온실을 지켜요.',
    controls: '←·→와 Space 또는 자리 터치로 설치·강화, Enter 또는 화면 버튼으로 물결 시작.',
    accent: [0.52, 0.84, 0.41],
    assets: ['glass-turret', 'turret', 'greenhouse'],
    play: [
      '물결을 시작하기 전에 포탑을 놓을 자리를 고르세요. 초기 자원으로 세 개를 놓을 수 있어요.',
      '진행 중에도 처치 보상으로 자원이 모이면 포탑을 추가할 수 있어요.',
      '한쪽에만 모아 놓은 판과 길 전체에 나눠 놓은 판을 비교하세요.',
    ],
    lessons: [
      {
        title: '물결별 압박을 설계하세요',
        fn: 'game.wave',
        initial: 'return {count=1, gap=1, hp=1, speed=50}',
        task: '라운드 1~3의 침입자를 7·9·11마리로 늘리세요. 간격은 1.40초에서 라운드마다 0.12초씩 줄이고 체력과 속도도 올리세요.',
        check: '첫 물결은 7마리, 3번째는 11마리이고 3번째 물결이 더 빠르고 오래 버텨요.',
        code: 'return {count=5+2*level, gap=1.52-0.12*level, hp=2+level, speed=50+8*level}',
        test: `local first,last=rules.wave(1),rules.wave(3)
expect("첫 물결",first.count,7) expect("마지막 물결",last.count,11)
expect("등장 간격 감소",last.gap<first.gap,true)
expect("체력과 속도 증가",last.hp>first.hp and last.speed>first.speed,true)`,
      },
      {
        title: '설치 한 번에 자원을 한 번만 쓰세요',
        fn: 'game.place',
        initial: 'return false',
        task: '빈 자리인지, 위치가 1~6인지, 자원이 4 이상인지 먼저 확인하세요. 모두 맞으면 4를 빼고 첫 발을 바로 쏠 수 있는 포탑을 만드세요.',
        check: '설치 함수는 중복 설치와 잔액 부족을 거절해요. 강화는 나중에 별도로 처리해요.',
        code: `if slot<1 or slot>6 or s.towers[slot] or s.money<4 then return false end
s.money=s.money-4
s.towers[slot]={cool=0,flash=0}
return true`,
        test: `local s=rules.new(1) s.money=4
expect("빈 자리",rules.place(s,2),true)
expect("남은 자원",s.money,0) expect("첫 발 준비",s.towers[2].cool,0)
expect("중복 설치",rules.place(s,2),false) expect("자원 부족",rules.place(s,3),false)`,
      },
      {
        title: '사거리 안에서 가장 앞선 적을 골라요',
        fn: 'game.target',
        initial: 'return nil',
        task: '체력이 남고 포탑과의 가로 거리가 사거리 이내인 적 중 가장 오른쪽의 적을 돌려주세요. 후보가 없으면 nil을 돌려주세요.',
        check: '가까워도 이미 쓰러진 적은 건너뛰고, 사거리 끝에 있는 적까지 조준해요.',
        code: `local selected
for _,enemy in ipairs(enemies) do
  if enemy.hp>0 and math.abs(enemy.x-x)<=range and (not selected or enemy.x>selected.x) then selected=enemy end
end
return selected`,
        test: `local a,b,c,d={x=185,hp=0},{x=198,hp=2},{x=196,hp=1},{x=199,hp=2}
expect("거리 98",rules.target({a,b,c,d},100,98),b)
expect("대상 없음",rules.target({d,a},100,98),nil)`,
      },
    ],
  },
  pulse: {
    title: '정거장 4박',
    genre: '리듬',
    pitch:
      '두 박의 준비 시간, 두 개의 패드. 열차가 떠나기 전 여섯 구간에서 정확도 70%를 넘기고 최고 연속 기록에 도전하세요.',
    goal: '편집한 음악의 박자에 맞춰 왼쪽과 오른쪽 패드를 눌러 여섯 구간을 완주해요.',
    controls: 'F / ←는 왼쪽, J / →는 오른쪽. 화면 아래 패드도 사용할 수 있어요.',
    accent: [0.66, 0.52, 0.98],
    assets: ['beat-pad', 'beat', 'four-beat'],
    play: [
      '노트가 판정선에 닿을 때 해당 패드를 누르세요.',
      '정확 판정은 2점, 좋은 판정은 1점이에요. 너무 빠르거나 늦으면 점수를 받지 못해요.',
      '정확도 70% 이상으로 다음 구간에 들어가세요.',
    ],
    lessons: [
      {
        title: '곡의 박자로 노트 시점을 만들어요',
        fn: 'game.chart',
        initial: 'return {}',
        task: '라운드의 패드 순서를 읽으세요. 두 박을 기다린 뒤 첫 노트가 오고, 다음 노트마다 한 박씩 늦어지게 하세요.',
        check: '박이 0.6초라면 첫 두 노트는 1.2초와 1.8초에 옵니다. 라운드가 높을수록 노트가 늘어나요.',
        code: `local notes={}
for i,lane in ipairs(sequence[level]) do
  notes[i]={lane=lane,at=(i+1)*beat}
end
return notes`,
        test: `local a,b=rules.chart(1,0.6),rules.chart(3,0.5)
expect("첫 타이밍",a[1].at,1.2) expect("두 번째 타이밍",a[2].at,1.8)
expect("두 번째 패드",a[2].lane,2) expect("세 번째 구간 길이",#b,16)`,
      },
      {
        title: '빠르거나 늦은 입력을 같은 기준으로 판정하세요',
        fn: 'game.grade',
        initial: 'return 0',
        task: '노트 시점과의 차이 절댓값이 0.08초 이하면 2점, 0.16초 이하면 1점, 그 밖이면 0점을 주세요.',
        check: '0.08초 빠른 입력과 늦은 입력이 둘 다 2점이고 0.17초 늦으면 0점이에요.',
        code: `local gap=math.abs(offset)
if gap<=0.08 then return 2 end
if gap<=0.16 then return 1 end
return 0`,
        test: `for _,c in ipairs({{-0.17,0},{-0.08,2},{0,2},{0.08,2},{0.16,1},{0.17,0}}) do
  expect(c[1].."초 차이",rules.grade(c[1]),c[2])
end`,
      },
      {
        title: '노트 수가 달라도 같은 통과 기준을 쓰세요',
        fn: 'game.cleared',
        initial: 'return false',
        task: '노트마다 최대 2점을 얻어요. 노트가 하나 이상이고, 얻은 점수가 최대 점수의 70% 이상이면 통과로 돌려주세요.',
        check: '노트 10개라면 13점은 실패, 14점은 성공이에요.',
        code: 'return count>0 and earned>=2*count*0.70',
        test: `expect("13/20",rules.cleared(13,10),false) expect("14/20",rules.cleared(14,10),true)
expect("빈 차트",rules.cleared(0,0),false)`,
      },
    ],
  },
  lighthouse: {
    title: '등대의 마지막 교대',
    genre: '추리 어드벤처',
    pitch:
      '등불이 꺼진 밤부터 마지막 불빛까지, 교대 전 풀어야 할 사건은 여섯 가지입니다. 기록 세 장을 대조하고 핵심 증거를 찾아 사건의 원인을 밝혀내세요.',
    goal: '등대의 사건 여섯 가지를 조사하고 단서로 뒷받침되는 결론을 고릅니다.',
    controls: '1·2·3 또는 카드 터치로 조사. Enter 또는 하단 버튼으로 결론 선택.',
    accent: [0.98, 0.69, 0.37],
    assets: ['beacon-lantern', 'clue', 'night-watch'],
    play: [
      '카드를 눌러 단서를 하나씩 조사하세요.',
      '원인을 판단할 핵심 단서를 모으면 결론을 고를 수 있어요.',
      '여섯 사건에서 단서가 결론을 어떻게 뒷받침하는지 읽어 보세요.',
    ],
    lessons: [
      {
        title: '본 단서를 기억하세요',
        fn: 'game.inspect',
        initial: 'return false',
        task: '유효한 카드의 확인 여부를 seen에 기록하세요. 처음 열 때만 true를 돌려 새 단서 소리를 재생하게 하세요.',
        check: '같은 카드를 다시 읽을 수 있지만 새 단서 소리는 한 번만 나요.',
        code: `if not s.case.evidence[index] or s.seen[index] then return false end
s.seen[index]=true
return true`,
        test: `local s=rules.new(1)
expect("처음 조사",rules.inspect(s,1),true) expect("본 단서",s.seen[1],true)
expect("다시 읽음",rules.inspect(s,1),false) expect("없는 카드",rules.inspect(s,4),false)`,
      },
      {
        title: '결론에 필요한 핵심 단서를 고르세요',
        fn: 'game.ready',
        initial: 'return false',
        task: '사건의 keys에 들어 있는 번호를 하나씩 확인하세요. 핵심 단서를 모두 조사했을 때만 결론 화면을 열어 주세요.',
        check: '핵심 단서 한 개와 주변 단서 한 개로는 부족하고, 두 핵심 단서를 읽으면 결론을 고를 수 있어요.',
        code: `for _,index in ipairs(s.case.keys) do
  if not s.seen[index] then return false end
end
return true`,
        test: `local s=rules.new(1) s.seen={[1]=true,[3]=true}
expect("핵심 단서 하나 부족",rules.ready(s),false) s.seen[2]=true expect("조사 완료",rules.ready(s),true)`,
      },
      {
        title: '증거가 있는 결론만 채택하세요',
        fn: 'game.deduce',
        initial: 'return false',
        task: '핵심 단서를 모두 조사했고 선택한 번호가 사건의 답일 때만 true를 돌려주세요. 사건마다 답의 위치는 달라요.',
        check: '답을 미리 찍어도 증거가 없으면 실패하고, 조사 후 정답을 고르면 근거가 나와요.',
        code: 'return game.ready(s) and answer==s.case.answer',
        test: `for level,answer in ipairs({2,3,1}) do
  local s=rules.new(level)
  expect("조사 전 추측",rules.deduce(s,answer),false)
  rules.inspect(s,1) rules.inspect(s,2)
  expect("근거가 있는 결론",rules.deduce(s,answer),true)
  expect("틀린 결론",rules.deduce(s,answer%3+1),false)
end`,
      },
    ],
  },
}

export const genreSteps = [
  '연습판에서 조작 익히기',
  '규칙 설계',
  '플레이 구현',
  '완료 판정',
  '장르별 응용',
  '주인공과 장치',
  '소품과 목표물',
  '움직임과 애니메이션',
  '동작 효과음',
  '첫 번째 시각 효과',
  '두 번째 시각 효과',
  '배경음악',
  '플레이 테스트',
  '출시 패키지',
] as const
export const genreCount = genreSteps.length
export const genreAssetStart = genreSteps.indexOf('주인공과 장치')
export function genreRules(id: GenreId) {
  const base = genres[id].lessons
  const { starter, extra } = workshops[id]
  return [...base.map((step, i) => ({ ...step, initial: starter[i] })), extra]
}
export const genreNumber = (id: GenreId) => genreIds.indexOf(id) + 1
export const genreProps: Record<GenreId, string> = {
  breaker: 'orbit-block',
  circuit: 'relay-off',
  courier: 'post-envelope',
  coast: 'coast-marker',
  greenhouse: 'greenhouse-crawler',
  pulse: 'pulse-note',
  lighthouse: 'case-file',
}
export const genreTuning: Record<GenreId, string> = {
  breaker:
    '장애물의 수를 유지하면서 줄마다 위치를 어긋나게 배치하세요. 공이 가장자리에서 튕겨도 열린 길이 있는지 두 번째 판을 직접 넘겨 보세요.',
  circuit:
    'starts의 각 줄에는 배치를 만들 때 뒤집을 칸 번호가 들어 있어요. 새 숫자를 고른 뒤 같은 번호를 다시 눌러 풀 수 있는지 확인하세요.',
  courier:
    'maps에서 가운데 두 발판의 높이와 폭을 바꾸세요. 한 번의 점프로 각각의 발판과 봉투까지 닿을 수 있는지 시험하세요.',
  coast:
    'length와 마지막 체크포인트로 결승 직전 구간의 길이를 조정하세요. 도로를 벗어났다가 복귀해도 끝까지 달릴 여유가 있는지 비교하세요.',
  greenhouse:
    '마지막 물결의 체력과 이동 속도를 바꿔 보세요. 포탑 세 개의 서로 다른 배치로 한 판씩 시험해 특정 배치만 유리한지 확인하세요.',
  pulse:
    'sequence에서 각 구간의 패드 순서를 작곡한 패턴에 맞게 바꾸세요. 첫 두 노트와 구간별 총 노트 수는 유지하세요.',
  lighthouse:
    'cases에서 사건 제목과 단서, 보기와 해설을 직접 쓰세요. 기존 정답 번호를 유지하고 글자만 보고도 정답과 오답을 구별할 수 있는지 시험하세요.',
}
