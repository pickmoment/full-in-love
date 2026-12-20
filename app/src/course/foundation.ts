import { basics } from './basics.ts'
import { lab } from './lab.ts'
import { drills, type Drill } from './drills.ts'
import type { Exercise } from './advanced.ts'
import type { CourseProgress } from '../project/model.ts'

export type Challenge = { task: string; starter: string; test: string }
export type Step = Exercise & {
  chapter: number
  section: string
  context?: string
  original?: number
  drill?: Drill
  challenge?: Challenge
}

type Chapter = [string, (number | keyof typeof drills)[], string, string, string]
function sequence(original: (Exercise & { context?: string })[], chapters: Chapter[]): Step[] {
  return chapters.flatMap(([section, steps, task, starter, test], chapter) =>
    steps.map((step, i) => ({
      ...(typeof step === 'number'
        ? { ...original[step - 1], original: step - 1 }
        : { ...drills[step], drill: drills[step] }),
      section,
      chapter,
      challenge: i === steps.length - 1 ? { task, starter, test } : undefined,
    })),
  )
}

// Game steps stay in edit order. Numbers refer to the original project milestones.
export const flight = sequence(basics, [
  [
    '명령과 자료형',
    [1, 2, 'types'],
    'name에는 따옴표로 감싼 이름을, speed에는 숫자 90을, ready에는 참을 뜻하는 true를 넣으세요.',
    'local name = 1\nlocal speed = "90"\nlocal ready = "true"',
    'expect("이름",type(name),"string") expect("속도",speed,90) expect("출발",ready,true)',
  ],
  [
    '계산과 순서',
    [3, 'arithmetic'],
    '연료 17칸을 한 번에 5칸씩 써요. 마지막에 남을 양을 rest에 계산하세요.',
    'local fuel = 17\nlocal rest = 0',
    'expect("남은 연료",rest,2)',
  ],
  [
    '함수와 반환값',
    ['call', 'arguments', 4],
    '받은 속도를 두 배로 돌려주는 double을 완성하세요.',
    'local function double(v)\n  -- 여기에 작성\nend',
    'expect("속도 12",double(12),24) expect("속도 50",double(50),100) expect("정지",double(0),0) expect("소수",double(1.5),3)',
  ],
  [
    '반복과 조건',
    [5, 'compare', 6],
    'ready(times, amount)에서 speed를 0부터 amount씩 times번 반복해 올리세요. 최종 속도가 120 이상인지 돌려주세요. 40씩 세 번이면 출발할 수 있어요.',
    'local function ready(times, amount)\n  local speed = 0\n  -- 반복 후 출발 여부를 반환해요\nend',
    'expect("40씩 두 번",ready(2,40),false) expect("40씩 세 번",ready(3,40),true) expect("30씩 세 번",ready(3,30),false) expect("70씩 두 번",ready(2,70),true) expect("출발 전",ready(0,150),false)',
  ],
  [
    '게임 루프와 이동',
    ['lifecycle', 'frames', 7, 8],
    '초당 120픽셀씩 이동하되 위치 520에서 멈추는 함수를 완성하세요.',
    'local function move(x, dt)\n  return x\nend',
    'expect("위치 80, 0.5초",move(80,0.5),140) expect("위치 519, 1초",move(519,1),520) expect("시간 정지",move(390,0),390) expect("정확히 도착",move(460,0.5),520) expect("이미 도착",move(520,0.1),520)',
  ],
  [
    '입력과 화면 출력',
    [9, 10, 11, 'repair', 12],
    '누른 순간 위치 x가 520 이상이면 출발점 120을, 그 전이면 현재 위치를 그대로 돌려주세요.',
    'local function press(x)\n  return x\nend',
    'expect("비행 중",press(320),320) expect("달 도착",press(520),120) expect("지나친 경우",press(521),120)',
  ],
])
export const expedition = sequence(lab, [
  [
    '값과 범위',
    [1, 'scope', 2, 3],
    '탐사차가 두 방향으로 움직일 수 있다고 가정해요. 좌표 p를 받아 가로 x만 40~600으로 제한한 새 좌표를 돌려주세요. 세로 y와 원래 테이블은 그대로 두세요.',
    'local function limit(p)\n  return p\nend',
    'for _,x in ipairs({5,40,300,600,650}) do local a={x=x,y=x+1} local b=limit(a) expect("가로 "..x,b.x,math.max(40,math.min(x,600))) expect("높이",b.y,x+1) expect("새 좌표",a==b,false) expect("원본 가로",a.x,x) expect("원본 세로",a.y,x+1) end',
  ],
  [
    '방향과 분기',
    [4, 5, 6, 7],
    '탐사 구역의 경계를 200과 400으로 옮겨 보세요. zone은 위치 x가 200 미만이면 1, 그다음 400 미만이면 2, 나머지는 3을 돌려줘요.',
    'local function zone(x)\nend',
    'expect("199",zone(199),1) expect("200",zone(200),2) expect("399",zone(399),2) expect("400",zone(400),3)',
  ],
  [
    '조건 조합과 충돌',
    [8, 9, 'collision'],
    '비상 모드가 있는 탐사차를 가정해요. charge는 기지 안에서 정차했거나 비상 모드일 때 참을 돌려줘요.',
    'local function charge(inside, moving, emergency)\nend',
    'expect("이동 중",charge(true,true,false),false) expect("기지 밖",charge(false,false,false),false) expect("정차",charge(true,false,false),true) expect("비상",charge(false,true,true),true)',
  ],
  [
    '반복문 비교',
    [10, 11, 12],
    '표지 개수를 세는 count(rows, cols)를 만드세요. 바깥 for가 한 줄을 고를 때마다 안쪽 for로 그 줄의 칸을 세세요. 두 줄에 세 칸씩이면 6을 돌려줘요.',
    'local function count(rows, cols)\n  local n = 0\n  for row = 1, rows do\n    -- 1부터 cols까지 반복하며 n을 늘려요\n  end\n  return n\nend',
    'expect("두 줄 세 칸",count(2,3),6) expect("세 줄 네 칸",count(3,4),12) expect("한 줄",count(1,5),5) expect("빈 줄",count(4,0),0) expect("표지 없음",count(0,3),0)',
  ],
  [
    '테이블과 탐색',
    [13, 'reference', 14, 15],
    '가로 위치 300부터 오른쪽 끝까지 남은 광석이 몇 개인지 세어 보세요. 광석의 위치는 { x = 300 }처럼 테이블에 담겨 있어요.',
    'local function count(items)\n  local n = 0\n  return n\nend',
    'expect("광석 세 개",count({{x=5},{x=300},{x=450}}),2) expect("빈 목록",count({}),0) expect("경계 직전",count({{x=299}}),0) expect("경계 포함",count({{x=300},{x=300},{x=300}}),3)',
  ],
  [
    '수집과 게임 상태',
    [16, 'remove', 17, 'pause', 18],
    '탐사가 끝났는지 알리는 state를 만들어 보세요. 남은 광석이 없고 점수가 0보다 크면 "done", 나머지는 "play"를 돌려주세요.',
    'local function state(items, score)\nend',
    'expect("시작",state({},0),"play") expect("수집 중",state({5},10),"play") expect("완료",state({},10),"done")',
  ],
  [
    '그리기와 모듈',
    [19, 20, 21],
    '창 크기가 달라져도 제목을 가운데에 그려 보세요. center는 창과 제목의 너비를 받아 제목을 그릴 시작 x를 돌려줘요.',
    'local function center(window, width)\nend',
    'expect("640과 100",center(640,100),270) expect("800과 200",center(800,200),300) expect("같은 폭",center(400,400),0) expect("긴 제목",center(320,400),-40)',
  ],
  [
    '디버깅과 저장',
    [22, 23, 24],
    '저장한 최고점과 새 점수를 비교해 갱신할 값을 구하세요. 파일 내용 text가 없거나 숫자로 읽을 수 없으면 0점으로 보고, score와 비교해 큰 값을 돌려주세요.',
    'local function best(text, score)\nend',
    'expect("파일 없음",best(nil,10),10) expect("잘못된 기록",best("?",0),0) expect("이전 기록",best("35",20),35) expect("신기록",best("10",30),30)',
  ],
])

export const sectionsOf = (steps: Step[]) => [...new Set(steps.map((step) => step.section))]
export function foundationProgress(p: CourseProgress) {
  const steps = p.labCourse !== undefined ? expedition : flight
  const count = p.labCourse ?? p.basicsCourse ?? 0
  if (p.foundationVersion === 2) return Math.min(count, steps.length)
  if (!count) return 0
  // Legacy saves count only game edits. Resume just after the last completed edit.
  const last = steps.findIndex((step) => step.original === count - 1)
  return last < 0 ? steps.length : last + 1
}
