import { genreIds, type GenreId } from '../project/model.ts'
import type { SfxPreset } from '../project/effects.ts'
import { depth } from './genre-depth.ts'
import { workshops } from './genre-workshop.ts'
import type { Exercise } from './advanced.ts'

type GenreLesson = Required<Pick<Exercise, 'title' | 'task' | 'check' | 'fn' | 'initial' | 'code'>> & {
  hint: string
  test: string
  links?: { label: string; file: string; match: string }[]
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
      '공이 반사대로 돌아오기 전에 여러 블록을 부수면 보너스가 쌓여요. 강화 블록은 두 번 맞혀야 깨져요.',
    ],
    lessons: [
      {
        title: '장애물 배열로 세 라운드를 만드세요',
        fn: 'game.layout',
        hint: '기본기 4부의 운석 편대처럼 줄을 먼저 고르고 그 안에서 7칸을 채워요. 첫 줄과 첫 칸의 이동 횟수는 0이에요. 오른쪽 두 번째 칸은 x가 157이에요. 목록 끝은 #bricks+1이에요.',
        initial: 'return {}',
        task: '라운드 번호만큼 줄을 만들고 한 줄에 블록 7개를 놓으세요. 첫 중심은 (76, 83), 간격은 가로 81, 세로 25예요. 내구도 hp는 1로 두고 3라운드 첫 줄만 2로 정하세요.',
        check: '라운드별 장애물은 7·14·21개이고, 세 번째 라운드에 강화 장애물이 7개 보여요.',
        code: `local bricks = {}
for row = 1, level do
  for col = 1, 7 do
    bricks[#bricks+1] = {x=76+(col-1)*81, y=83+(row-1)*25, hp=level==3 and row==1 and 2 or 1}
  end
end
return bricks`,
        test: `for level=1,3 do
  local bricks=rules.layout(level)
  expect(level.."라운드 장애물 수",#bricks,7*level)
  local seen={}
  for _,b in ipairs(bricks) do
    local col,row=(b.x-76)/81,(b.y-83)/25
    expect("가로 위치 "..b.x,col>=0 and col<7 and col%1==0,true)
    expect("세로 위치 "..b.y,row>=0 and row<level and row%1==0,true)
    local cell=row*7+col
    expect("겹친 장애물 ("..b.x..", "..b.y..")",seen[cell],nil)
    seen[cell]=true
    expect(level.."라운드 "..(row+1).."줄 내구도",b.hp,level==3 and row==0 and 2 or 1)
  end
end`,
      },
      {
        title: '반사 위치로 공의 각도를 바꾸세요',
        fn: 'game.rebound',
        hint: '가운데와 왼쪽 끝의 중간은 offset이 −0.5예요. 왼쪽으로 초당 120픽셀 움직이려면 가로 속도에 어떤 부호가 필요할까요?',
        initial: 'return 0, -170',
        task: '공이 맞은 위치 offset은 왼쪽 끝이 −1, 가운데가 0, 오른쪽 끝이 1이에요. 가로 속도는 위치에 비례해 −240부터 240까지, 세로 속도는 위로 초당 225픽셀이 되게 하세요.',
        check: '중앙에서는 곧게, 끝에서는 왼쪽과 오른쪽으로 벌어져요.',
        code: 'return offset * 240, -225',
        test: `for _,n in ipairs({-1,-0.5,0,0.5,1}) do
  local x,y=rules.rebound(n) expect("반사 위치 "..n,x,n*240) expect("위로 이동",y,-225)
end`,
      },
      {
        title: '부서진 장애물만 세고 마지막에 끝내세요',
        fn: 'game.hit',
        hint: '내구도가 0인 블록도 목록에 남아요. 하나라도 hp가 양수면 승리 처리를 건너뛰세요.',
        initial: 'return',
        task: '이미 깨진 블록은 건너뛰세요. 맞은 블록의 hp를 1 줄이고 처음 0이 되면 s.score를 1 올리세요. 모든 블록이 깨졌다면 s.outcome에 "win"을 넣으세요.',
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
    controls: '방향키와 Space 또는 칸 터치. Z로 한 수 취소, R로 다시 배치, H로 힌트.',
    accent: [0.42, 0.87, 0.62],
    assets: ['relay-light', 'relay', 'wiring'],
    play: [
      '가운데 칸과 모서리 칸을 눌러 함께 바뀌는 신호를 비교하세요.',
      '같은 칸을 두 번 누르면 처음 상태로 돌아와요.',
      '점은 다음 수에 바뀔 칸을 뜻해요. H로 커서를 추천 칸에 옮기고 Space로 눌러 보세요.',
    ],
    lessons: [
      {
        title: '모서리와 중앙의 이웃을 계산하세요',
        fn: 'game.neighbors',
        hint: '4번과 5번은 줄이 달라요. (cell−1)%4가 3이면 오른쪽 끝, 0이면 왼쪽 끝이에요.',
        initial: 'return {cell}',
        task: '4×4 판의 번호는 첫 줄이 1~4, 둘째 줄이 5~8로 이어져요. 누른 칸과 바로 위·아래·왼쪽·오른쪽 칸의 번호를 모으세요. 판을 벗어나거나 대각선에 있는 칸은 빼세요.',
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
        hint: 'game.neighbors가 돌려준 값은 칸 번호예요. 그 번호로 board에서 현재 값을 읽고 not으로 뒤집어요.',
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
        hint: '첫 칸이 꺼져 있어도 마지막 칸은 켜져 있을 수 있어요. true를 돌려줄 자리는 반복문 바깥이에요.',
        initial: 'return false',
        task: '칸 수가 달라져도 배열 끝까지 확인하세요. 켜진 칸이 하나라도 있으면 진행을 계속하세요.',
        check: '마지막 불 하나를 끌 때만 다음 라운드로 넘어가요.',
        code: `for _,on in ipairs(board) do
  if on then return false end
end
return true`,
        test: `local b={} for i=1,16 do b[i]=false end
b[17]=true expect("큰 판의 마지막 신호",rules.solved(b),false) b[17]=nil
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
      '그림자로 착지할 곳을 확인하세요. 착지 직전에 점프를 누르면 곧바로 다시 뛰어요.',
      '봉투 두 개를 들고 오른쪽 우체통에 닿으세요.',
    ],
    lessons: [
      {
        title: '땅을 딛고 있을 때만 뛰게 하세요',
        fn: 'game.jump',
        hint: '화면 위로 갈수록 y가 작아져요. 뛰는 순간 ground를 꺼야 바로 다시 눌러도 두 번 뛰지 않아요.',
        initial: 'return false',
        task: '발판 위라면 s.vy를 −340으로, s.ground를 false로 바꾸고 true를 돌려주세요. 이미 공중이면 그대로 두고 false를 돌려주세요.',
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
        hint: '발판 높이가 200이라면 발이 198에서 203으로 갈 때 착지해요. 반대로 203에서 198로 갈 때는 통과시켜요.',
        initial: 'return false',
        task: 'platform에는 왼쪽 x, 발판의 y, 폭이 차례로 들어 있어요. 발이 양 끝 사이에 있고 이전 높이 oldY에서 새 높이 newY로 내려오며 발판에 닿거나 통과한 경우에만 true를 돌려주세요.',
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
        hint: '우체통 바로 위를 점프하는 중에도 x는 맞을 수 있어요. s.ground와 네 번째 발판의 y까지 확인하세요.',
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
      '모래섬부터 해협 그랑프리까지 여섯 해안 서킷에 도전하세요. 헤어핀과 연속 코너를 지나 세 게이트를 통과하고 출발선으로 돌아와 최고 랩을 기록하세요.',
    goal: '닫힌 트랙을 만들고 게이트 순서와 주행 방향을 검사해 한 바퀴의 기록을 재요.',
    controls: '←·→ 또는 하단 버튼으로 회전하고 놓으면 방향을 유지해요. ↓ 제동, R 트랙 복귀(+2초).',
    accent: [0.95, 0.56, 0.32],
    assets: ['coast-car', 'checkpoint', 'tide-road'],
    play: [
      '미니맵의 청록색 화살표가 내 차예요. 노란 점을 향해 도로 위 화살표 방향으로 달리세요.',
      '세 게이트를 순서대로 지나 체크무늬 출발선으로 돌아오세요. 기본 코스는 1랩, 도전 코스는 2랩이에요.',
      '급한 코너 앞에서 ↓로 제동하세요. 중앙을 0.8초 지키면 부스트가 켜져요.',
      '게이트를 놓치거나 길을 벗어나면 R로 복귀하세요. 기록에 2초가 더해져요.',
    ],
    lessons: [
      {
        title: '세 점을 이어 서킷의 코너를 둥글게 만들어요',
        fn: 'game.corner',
        hint: 't가 0.5라면 a와 b의 중간, b와 c의 중간을 먼저 구해요. 그 두 값의 중간이 곡선 위의 점이에요.',
        initial: 'return a+(c-a)*t',
        task: '진입점 a에서 꼭짓점 b까지, b에서 탈출점 c까지 각각 비율 t만큼 간 값을 구하세요. 그 두 값 사이를 다시 t만큼 간 값을 돌려주세요. track.lua가 이 계산을 x와 y에 적용하면 부드러운 곡선이 돼요.',
        check: 't가 0이면 진입점, 1이면 탈출점이에요. 미니맵에서도 직선 사이의 각진 모서리가 둥글어져요.',
        code: `local ab=a+(b-a)*t
local bc=b+(c-b)*t
return ab+(bc-ab)*t`,
        test: `expect("진입점",rules.corner(20,70,30,0),20)
expect("코너 중앙",rules.corner(20,70,30,0.5),47.5)
expect("탈출점",rules.corner(20,70,30,1),30)
expect("반대쪽 코너",rules.corner(0,-100,0,0.25),-37.5)`,
      },
      {
        title: '도로와 브레이크에 따라 속도를 정하세요',
        fn: 'game.speed',
        hint: '도로 밖에서 브레이크도 밟은 경우를 먼저 생각해 보세요. 순서대로 검사하다가 첫 조건에 맞으면 바로 반환해요.',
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
        title: '정방향으로 통과한 게이트와 결승선을 판정해요',
        fn: 'game.cross',
        hint: '목표가 100이면 99에서 101로 건너뛰어도 통과예요. 100에서 101로 갈 때 다시 세면 안 돼요.',
        initial: 'return false',
        task: '트랙을 4등분하면 1~3번은 게이트, 4번은 출발선이에요. 다음 목표 거리 s.route.length × s.next ÷ 4를 이전 거리에서 현재 거리까지 정방향으로 넘었고 도로 위에 있을 때만 s.next를 1 올리고 true를 돌려주세요.',
        check:
          '첫 게이트 전이나 역주행, 도로 밖에서의 통과는 무효예요. 세 게이트를 지난 뒤에만 결승선을 인정해요.',
        code: `local marker=s.route.length*s.next/4
if s.offRoad or previous>=marker or s.distance<marker then return false end
s.next=s.next+1
return true`,
        test: `local s=rules.new(1) local gate=s.route.length/4
s.distance=gate-1 expect("선 직전",rules.cross(s,gate-2),false)
expect("역방향",rules.cross(s,gate+1),false)
s.distance=gate+1 s.offRoad=true expect("코스 밖",rules.cross(s,gate-1),false)
s.offRoad=false expect("첫 게이트",rules.cross(s,gate-1),true)
expect("다음 번호",s.next,2)
s.distance=gate*4 expect("중간 게이트 생략",rules.cross(s,s.distance-1),false)
s.next=4 expect("결승선 진입",rules.cross(s,s.distance-1),true)
expect("한 바퀴 완료 신호",s.next,5)`,
      },
    ],
  },
  greenhouse: {
    title: '유리 온실 방어선',
    genre: '타워 디펜스',
    pitch:
      '여섯 온실의 길목에 연사·냉각·포격탑을 배치하세요. 몰려오는 돌진 무리를 얼리고 방패병 뒤의 여왕까지 막아 내는 18개 물결의 방어전입니다.',
    goal: '온실마다 세 물결을 막고 초록색 핵을 지키세요.',
    controls: '← → 자리 · 1~3 종류 · Space 설치/강화 · F 표적 · X 판매 · Enter 시작/배속',
    accent: [0.52, 0.84, 0.41],
    assets: ['glass-turret', 'turret', 'greenhouse'],
    play: [
      '번호를 누르거나 ← →로 자리를 고르세요. 아래에서 포탑을 골라 사거리 원이 길을 얼마나 덮는지 본 뒤 설치하세요.',
      '돌진 무리는 냉각으로 모아 포격하고, 방패병과 여왕은 연사탑을 강적 우선으로 전환해 집중 공격하세요. 여왕이 핵에 닿으면 방어 6을 잃어요.',
      '물결이 끝나면 자원 4가 추가돼요. 두 번까지 강화하거나 투자액의 70%를 돌려받고 다른 길목에 다시 지으세요.',
    ],
    lessons: [
      {
        title: '적 편성표로 세 물결을 예고해요',
        fn: 'game.wave',
        hint: '온실 2의 첫 물결은 온실만 하나 늘었어요. 간격은 0.9초, 체력은 12예요. level과 index에서 각각 1을 빼 보세요.',
        initial: 'return {order="N",count=1,gap=1,hp=6}',
        task: 'field.maps[level].waves[index]에서 적 순서 order와 그 길이 count를 구하세요. 첫 온실 첫 물결은 간격 gap이 0.95초, 체력 hp가 10이에요. 온실이 하나 늘면 간격은 0.05초 줄고 체력은 2 늘어요. 물결이 하나 늘면 각각 0.1초 줄고 3 늘어요.',
        check: '첫 물결은 8마리예요. 여섯 번째 온실의 마지막 물결에는 B(여왕)가 두 번 등장해요.',
        code: `local order=field.maps[level].waves[index]
return {order=order,count=#order,gap=0.95-(level-1)*0.05-(index-1)*0.1,
        hp=10+(level-1)*2+(index-1)*3}`,
        test: `local first,last=rules.wave(1,1),rules.wave(6,3)
expect("첫 편성",first.order,"NNNNRNRN") expect("첫 물결",first.count,8)
expect("첫 체력",first.hp,10) expect("첫 간격",first.gap,0.95)
expect("마지막 편성",last.order,require("field").maps[6].waves[3])
expect("마지막 수",last.count,#last.order)
expect("마지막 간격",last.gap,0.5) expect("마지막 체력",last.hp,26)`,
      },
      {
        title: '선택한 포탑의 가격과 자리를 확인해요',
        fn: 'game.place',
        hint: '잔액이 가격과 같으면 살 수 있어요. 자리를 먼저 확인하고 설치할 수 없을 때는 돈을 빼기 전에 false를 반환하세요.',
        initial: 'return false',
        task: 's.map.slots에 있는 빈 자리인지 확인하세요. 선택한 종류 s.kind의 가격 kits[s.kind].cost 이상이 있을 때만 자원을 빼고 makeTower(s,slot)으로 설치해요. 성공하면 true를 돌려주세요.',
        check: '연사 8, 냉각 9, 포격 12를 쓰고 같은 자리에는 다시 설치할 수 없어요.',
        code: `local cost=kits[s.kind].cost
if not s.map.slots[slot] or s.towers[slot] or s.money<cost then return false end
s.money=s.money-cost
s.towers[slot]=makeTower(s,slot)
return true`,
        test: `for kind,price in ipairs({8,9,12}) do
  local s=rules.new(1) s.kind=kind s.money=price*2
  expect("자리 밖",rules.place(s,9),false)
  expect("빈 자리",rules.place(s,2),true) expect("포탑 종류",s.towers[2].kind,kind)
  expect("중복 설치",rules.place(s,2),false) expect("잔액",s.money,price)
  expect("남은 돈 전부 사용",rules.place(s,3),true) expect("자원 부족",rules.place(s,4),false)
end`,
      },
      {
        title: '합류 지점에서 선두와 강적을 구별해요',
        fn: 'game.target',
        hint: '가로 3, 세로 4만큼 떨어진 적은 거리의 제곱이 9+16=25예요. 사거리 5의 경계에 있으니 후보에 넣어요.',
        initial: 'return nil',
        task: '가로 거리와 세로 거리를 각각 제곱해 더하세요. 이 값이 사거리의 제곱 이내인 살아 있는 적만 살펴봐요. 평소에는 남은 거리 left가 가장 짧은 적을, tower.strong이 참이면 hp와 shield의 합이 가장 큰 적을 고르세요.',
        check:
          '다른 입구에서 온 적도 같은 기준으로 비교해요. 사거리 경계는 포함하고 후보가 없으면 nil이에요.',
        code: `local best,score
for _,e in ipairs(enemies) do
  local distance=(e.x-tower.x)^2+(e.y-tower.y)^2
  if e.hp>0 and distance<=tower.range^2 then
    local value=tower.strong and (e.hp+e.shield) or -e.left
    if not best or value>score then best,score=e,value end
  end
end
return best`,
        test: `local t={x=10,y=10,range=5}
local a={x=10,y=12,left=20,hp=3,shield=12}
local b={x=13,y=14,left=10,hp=8,shield=0}
local c={x=14,y=14,left=1,hp=40,shield=0}
local d={x=10,y=10,left=0,hp=0,shield=40}
expect("경계에 있는 선두",rules.target({a,b,c,d},t),b)
t.strong=true expect("방패를 포함한 강적",rules.target({b,a,c,d},t),a)
expect("대상 없음",rules.target({c,d},t),nil)`,
      },
    ],
  },
  pulse: {
    title: '정거장 4박',
    genre: '리듬',
    pitch:
      '첫차 승강장부터 종착역까지 여섯 구간을 연주하세요. 두 손으로 엇박을 주고받고, 긴 음과 화음을 연결하며 48마디의 막차를 완주하는 리듬 게임입니다.',
    goal: '구간마다 네 박을 듣고 출발해 정확도 70%를 넘기세요.',
    controls:
      '제목에서 1~6으로 자유 연습. 왼쪽부터 D F J K 또는 화면 패드. 긴 음은 유지하고 연결된 두 음은 함께 눌러요. ↑·↓로 지연을 보정해요.',
    accent: [0.32, 0.92, 0.83],
    assets: ['beat-pad', 'beat', 'four-beat'],
    play: [
      '첫 마디의 네 박을 들은 뒤 판정선에 닿을 때 연주하세요. 첫 두 역은 F와 J, 세 번째 역부터 D와 K도 사용해요.',
      '긴 음은 꼬리가 닿을 때까지 누르세요. 선으로 이은 두 음은 두 키를 함께 눌러요. 마우스와 터치는 둘 중 한쪽만 눌러도 돼요.',
      '정확은 2점, 빠름·느림은 1점, 빈 패드 입력은 1점 감점이에요. 계속 늦게 판정되면 ↑ 또는 +10으로 보정하세요.',
    ],
    lessons: [
      {
        title: '반 박 악보를 네 레인의 노트로 바꿔요',
        fn: 'game.chart',
        hint: '한 기호에 두 줄이 연결되면 같은 시각에 음표 두 개가 생겨요. 쉼표인 점도 한 칸을 차지하므로 다음 음표의 시각은 뒤로 밀려요.',
        links: [
          { label: '여섯 역의 패드 악보', file: 'score.lua', match: 'local stops=' },
          { label: '긴 음과 연결음 만들기', file: 'rules.lua', match: 'local function makeNote' },
        ],
        initial: 'return {}',
        task: '음표를 노트, 음표가 내려오는 줄을 레인이라고 해요. score.stops[level].bars를 이어 붙여 한 칸씩 읽으세요. i번째 칸의 시각은 (i−1) × beat / 2예요. 점은 쉬고, 그 밖의 기호는 score.lanes[기호]의 각 줄에 makeNote(기호, 줄 번호, 시각, beat)로 음표를 추가하세요.',
        check:
          '첫 마디는 네 박을 쉬고 F와 J로 시작해요. 연결음은 같은 시각에 두 개, 긴 음은 한 박 반 길이로 만들어져요.',
        code: `local notes={}
local line=table.concat(score.stops[level].bars)
for i=1,#line do
  local mark=line:sub(i,i)
  local at=(i-1)*beat/2
  for _,lane in ipairs(score.lanes[mark] or {}) do
    notes[#notes+1]=makeNote(mark,lane,at,beat)
  end
end
return notes`,
        test: `local a=rules.chart(1,0.6)
expect("첫 마디 뒤",a[1].at,2.4) expect("F 패드",a[1].lane,2)
expect("다음 박",a[2].at,3) expect("J 패드",a[2].lane,3)
local b=rules.chart(2,0.5)
expect("반 박 간격",b[4].at-b[3].at,0.25)
local c=rules.chart(4,0.5) expect("긴 음",c[1].hold,0.75)
local d=rules.chart(5,0.5) expect("화음",d[1].at,d[2].at)
expect("두 레인",d[1].lane~=d[2].lane,true)`,
      },
      {
        title: '빠르거나 늦은 입력을 같은 기준으로 판정하세요',
        fn: 'game.grade',
        hint: '0.06초 빠른 입력도 0.06초 늦은 입력도 2점이에요. math.abs로 부호를 없앤 뒤 좁은 구간부터 확인하세요.',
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
        hint: '음표 5개의 만점은 10점이에요. 7점이면 통과해야 하므로 경계값을 포함하세요.',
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
      '“아빠, 누가 내 배 밑을 두드려.” 등대지기로 보내는 마지막 밤, 딸 해진에게서 무전이 왔습니다. 정전된 등대의 불을 밝히고 안개 속에서 신호를 보내는 사람을 찾아주세요.',
    goal: '암초에 닿기 전에 해진과 함께 바다에 빠진 사람을 구하세요.',
    controls:
      'Enter로 무전을 읽고 조사 시작, 숫자 또는 터치로 조작, J로 무전 다시 보기, L로 옛 일지, H로 도움, R로 초기화. 해도는 방향키, 3~6장 연습은 조사 중 B로 경로를 바꿔요.',
    accent: [0.98, 0.69, 0.37],
    assets: ['beacon-lantern', 'clue', 'night-watch'],
    play: [
      '각 장의 무전을 읽고 Enter를 눌러 책상 위 물건을 조사하세요. 수첩에 조작 가능이 뜨면 Enter로 장치를 열어요. 다시 누르면 조작 내용을 유지한 채 조사로 돌아가요.',
      '2장에서 해경과 마을 어선 중 누구를 부를지 고르세요. 시계 단서와 항로, 무전이 바뀌어요. 5장에서 누구에게 구조를 맡기느냐에 따라 마지막에 비춰야 할 곳이 달라져요.',
      '각 장에서 일지를 읽고 퍼즐을 풀어 뒷이야기를 여세요. 제목에서 1~6으로 개별 장면을 연습하고 빠진 일지도 모을 수 있어요.',
    ],
    lessons: [
      {
        title: '책상 위 물건을 조사해 수첩에 남겨요',
        fn: 'game.inspect',
        hint: '번호가 수첩에 없다는 사실만으로는 부족해요. s.case.evidence에 실제로 있는 기록인지 먼저 보세요.',
        initial: 'return false',
        task: '사건의 evidence에 기록이 있고 아직 보지 않은 번호라면 seen에 true를 저장하고 true를 반환하세요. 이미 읽었거나 없는 번호면 false예요.',
        check: '같은 물건을 다시 눌러도 처음 한 번만 빛나고 수첩에는 읽은 내용이 남아요.',
        code: `if not s.case.evidence[index] or s.seen[index] then return false end
s.seen[index]=true
return true`,
        test: `local s=rules.new(1)
expect("처음 조사",rules.inspect(s,1),true) expect("본 단서",s.seen[1],true)
expect("다시 읽음",rules.inspect(s,1),false) expect("없는 물건",rules.inspect(s,4),false)`,
      },
      {
        title: '핵심 기록이 모이면 장치를 열어요',
        fn: 'game.ready',
        hint: 'keys가 {2,5}라면 seen에서 확인할 칸도 2와 5예요. 반복 횟수와 단서 번호를 구별하세요.',
        initial: 'return false',
        task: '사건의 keys에 들어 있는 번호를 하나씩 확인하세요. 필요한 단서를 모두 조사했을 때만 true를 돌려주세요.',
        check:
          '첫 장에서는 유리 덮개와 기름통이 필요하고 두 번째 장은 암호 쪽지만 읽어도 답신을 보낼 수 있어요.',
        code: `for _,index in ipairs(s.case.keys) do
  if not s.seen[index] then return false end
end
return true`,
        test: `local s=rules.new(1) s.seen={[1]=true,[3]=true}
expect("기름통 미조사",rules.ready(s),false) s.seen[2]=true expect("조사 완료",rules.ready(s),true)
local a=rules.new(2) a.seen[2]=true expect("암호 쪽지",rules.ready(a),true)`,
      },
      {
        title: '정비 순서를 비교해 비상등을 켜요',
        fn: 'game.sequence',
        hint: '{1,2}와 {1,2,1}은 앞부분만 같아요. 길이가 다르면 각 자리를 비교하기 전에 끝낼 수 있어요.',
        initial: 'return false',
        task: '조작 기록 input과 정답 pattern의 길이와 각 위치의 숫자가 모두 같아야 true예요. 신호 답신도 이 함수를 쓰므로 길이를 고정하지 마세요.',
        check:
          '조작 화면에서 급유, 덮개 닫기, 점화 순으로 누르면 불이 켜져요. 순서가 틀리면 조사 기록을 보존하고 다시 시도해요.',
        code: `if #input~=#pattern then return false end
for i,value in ipairs(pattern) do
  if input[i]~=value then return false end
end
return true`,
        test: `local c=rules.new(1).case
expect("급유부터",rules.sequence({2,1,3},c.order),true)
expect("덮개부터",rules.sequence({1,2,3},c.order),false)
expect("점화 누락",rules.sequence({2,1},c.order),false)
expect("추가 입력",rules.sequence({2,1,3,3},c.order),false)`,
      },
    ],
  },
}

export const genreIntro = '연습판에서 조작 익히기'
export const genreFocus: Record<GenreId, string> = {
  breaker: '고속 충돌을 나눠 검사하고 반사 방향과 연속 파괴 보너스를 계산해요.',
  circuit: '한 수를 미리 실행하고 입력 기록을 줄여 다음 스위치를 추천해요.',
  courier: '착지할 곳을 찾고 발판 이탈 직후와 착지 직전의 점프 입력을 처리해요.',
  coast: '여섯 서킷에서 코너를 설계하고 360도 조향과 게이트 판정, 구간별 기록과 최고 랩을 구현해요.',
  greenhouse: '두 입구에서 오는 적을 추적하고, 냉각과 포격을 조합해 여섯 온실의 18개 물결을 막아요.',
  pulse: '네 레인에서 엇박과 동시 입력을 판정하고, 긴 음의 유지 시간과 연주 오차를 분석해요.',
  lighthouse:
    '조난 신호를 해독하고 항로와 반사광을 추적해요. 무전의 모순을 밝히고 두 번의 선택으로 네 가지 결말을 만들어요.',
}
export function genreLessons(id: GenreId) {
  const { starter, why, extra } = workshops[id]
  const base = genres[id].lessons.map((step, i) => ({ ...step, initial: starter[i], why: why[i] }))
  const core = [...base, { ...extra, why: why[3] }].map((step) => ({
    ...step,
    file: 'rules.lua',
    links: 'links' in step ? (step.links ?? []) : [],
  }))
  return [...core, ...depth[id].map((step) => ({ ...step, file: 'rules.lua', links: step.links ?? [] }))]
}
export const genreCount = (id: GenreId) => 1 + genres[id].lessons.length + 1 + depth[id].length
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
    'rules.lua의 layouts에서 코너 좌표와 세 번째 값인 곡선 길이를 바꿔 보세요. 마주 보는 도로가 겹치지 않게 간격을 두고 두 바퀴를 달려 구간 기록을 비교하세요.',
  greenhouse:
    'field.lua에서 여왕의 돔 마지막 물결에 있는 B의 위치를 옮겨 보세요. 두 입구에 포탑을 나눈 판과 합류 지점에 모은 판의 남은 방어를 비교하세요.',
  pulse:
    'score.lua에서 한 마디의 여덟 칸을 편집하세요. 점은 반 박 쉼표, 숫자는 단타, D·F·J·K는 한 박 반 길이의 음이에요. 긴 음 뒤에는 세 칸을 비워 한 손으로도 연주할 수 있게 해요.',
  lighthouse:
    'rules.lua의 네 번째 사건에서 reefs의 암초를 옮겨 보세요. 제목에서 4를 눌러 부표를 거쳐 깃발까지 갈 수 있는지 시험하고 연료와 도움말도 맞춰 보세요.',
}
