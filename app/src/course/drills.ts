import type { Exercise } from './advanced.ts'

// Small, independent programs. Only the learner's draft goes into an editing backup.
export type Drill = Exercise & { starter: string; test: string; code: string; context?: string }
export const drills = {
  types: {
    title: '같아 보이는 값의 종류를 확인해요',
    concept:
      '값의 종류를 자료형이라고 해요. 80은 숫자(number), "80"은 글자(string)예요. 엔진이 켜졌는지는 참(true)과 거짓(false)으로 나타내요. 이 두 값을 불리언(boolean)이라고 해요.',
    why: [
      '숫자 80과 글자 "80"은 어떻게 구별할까요?',
      'type(x)는 x의 종류를 문자열로 알려 줘요. print(type(80))은 number를 출력해요. 따옴표가 있으면 string이에요.',
      'print는 결과를 연습장 아래에 보여 줘요. 두 값에 모두 따옴표가 있으면 string이 두 번 나와요.',
    ],
    task: '먼저 연습장 검사를 눌러 두 값의 종류를 보세요. x는 숫자 80으로, flying은 거짓을 뜻하는 false로 고쳐 다시 검사하세요.',
    starter: 'local x = "80"\nlocal flying = "false"\nprint(type(x), type(flying))',
    code: 'local x = 80\nlocal flying = false\nprint(type(x), type(flying))',
    hint: '따옴표를 빼도 숫자와 false는 값으로 읽혀요. 변수 이름 x와 flying은 그대로 두세요.',
    test: 'expect("x의 종류",type(x),"number") expect("위치",x,80) expect("flying의 종류",type(flying),"boolean") expect("비행 여부",flying,false)',
    check: 'number와 boolean으로 바뀌었나요?',
  },
  arithmetic: {
    title: '계산 순서와 나머지를 알아봐요',
    concept:
      'Lua는 더하기보다 나누기(/)를 먼저 계산해요. 8 + 4 / 2는 8 + 2가 돼요. 덧셈을 먼저 하려면 그 부분을 괄호로 묶어요. 나누고 남은 양은 %로 구해요.',
    why: [
      '연료를 나눈 뒤 몇 칸이 남을까요?',
      '첫 줄의 2 ^ 3은 2 × 2 × 2예요. 그래서 fuel은 8로 시작해요. 8칸을 3칸씩 묶으면 두 묶음이 생기고 2칸이 남아요.',
      '/는 나눈 값을, %는 나머지를 구해요. 8 % 3의 답은 2예요.',
    ],
    task: '연료 8칸에 4칸을 더해 두 엔진에 똑같이 나누고, 한 엔진의 몫을 each에 담으세요. rest에는 처음 8칸만 3칸씩 묶고 남은 양을 담으세요.',
    starter: 'local fuel = 2 ^ 3\nlocal each = fuel + 4 / 2\nlocal rest = fuel / 3\nprint(each, rest)',
    code: 'local fuel = 2 ^ 3\nlocal each = (fuel + 4) / 2\nlocal rest = fuel % 3\nprint(each, rest)',
    hint: '합계에 괄호를 치고, 묶은 뒤 남은 양에는 %를 써요.',
    test: 'expect("엔진 하나의 연료",each,6) expect("남은 칸",rest,2)',
    check: '엔진마다 6칸, 기본 연료의 나머지는 2칸인가요?',
  },
  call: {
    title: '함수를 준비하고 두 번 불러요',
    concept:
      '여러 명령을 묶어 이름을 붙이면 함수가 돼요. local function으로 시작해 end로 닫아요. 이름 뒤에 ()를 붙여야 그 안에 적은 명령이 실행돼요.',
    why: [
      'ignite와 ignite()는 어떻게 다를까요?',
      'ignite는 준비해 둔 함수의 이름이에요. end까지 읽어도 아직 안쪽 명령을 실행하지 않아 count는 0이에요.',
      'ignite()를 한 번 호출하면 본문이 실행돼 횟수가 1이 되고 호출한 줄 다음으로 돌아와요. 한 번 더 부르면 2가 돼요.',
    ],
    task: '함수 안에서 count를 1 늘리세요. end 아래에서 ignite를 두 번 호출하세요.',
    starter:
      'local count = 0\nlocal function ignite()\n  -- 횟수 늘리기\nend\n-- 여기서 두 번 호출\nprint(count)',
    code: 'local count = 0\nlocal function ignite()\n  count = count + 1\nend\nignite()\nignite()\nprint(count)',
    hint: '호출할 때는 function을 다시 쓰지 않아요. 함수 안에서 자신을 부르면 계속 다시 시작해요.',
    test: 'expect("호출 후 횟수",count,2) ignite() expect("한 번 더 호출",count,3)',
    check: '화면에는 2가 찍혀요. 검사기는 함수를 한 번 더 불러 3까지 늘어나는지도 확인해요.',
  },
  arguments: {
    title: '함수에 값을 전달해요',
    concept:
      'add(10, 2)는 한 번에 10칸씩 두 번 더해 달라는 뜻이에요. 함수가 값을 받는 이름 amount와 times를 매개변수, 보내는 값 10과 2를 인자라고 해요.',
    why: [
      '같은 함수를 불러도 왜 결과가 달라질까요?',
      '값은 순서대로 들어가요. add(5, 3)을 부르면 amount는 5, times는 3이에요. Lua에서는 두 수를 곱할 때 *를 써요.',
      '다음 호출에서는 두 이름에 새 값이 들어가요. 함수 밖에 있는 fuel만 앞의 결과를 기억해요.',
    ],
    task: 'add 안에서 한 번에 넣는 양과 횟수를 곱해 fuel에 더하세요. 두 번 부른 뒤 연료가 얼마일지 예상해 보세요.',
    starter:
      'local fuel = 0\nlocal function add(amount, times)\n  fuel = fuel + amount\nend\nadd(10, 2)\nadd(5, 3)\nprint(fuel)',
    code: 'local fuel = 0\nlocal function add(amount, times)\n  fuel = fuel + amount * times\nend\nadd(10, 2)\nadd(5, 3)\nprint(fuel)',
    hint: '두 매개변수를 곱해요. fuel을 함수 안에서 다시 local로 만들면 앞의 합계를 잃어요.',
    test: 'expect("두 호출 뒤 연료",fuel,35) add(4,2) expect("4를 2번 더한 뒤",fuel,43)',
    check: '출력은 35인가요? 검사기는 4칸씩 두 번 더 넣어 43이 되는지도 봐요.',
  },
  compare: {
    title: '값을 넣는 기호와 비교하는 기호를 구별해요',
    concept:
      'speed = 120은 속도를 정해요. speed == 120은 속도가 120인지 물어요. 이런 질문의 답은 true 또는 false예요.',
    why: [
      '속도가 정확히 120일 때도 출발할까요?',
      '120 > 120은 거짓이에요. >는 더 큰 값만, >=는 같은 값도 포함해요.',
      '반대로 120 이하인지 물을 때는 <=를 써요. 두 값이 다른지 묻는 기호는 ~=예요.',
    ],
    task: 'canFly가 속도 120부터 참을 돌려주도록 고치세요. 119, 120, 121에서 시험해요.',
    starter: 'local function canFly(speed)\n  return speed > 120\nend\nprint(canFly(120))',
    code: 'local function canFly(speed)\n  return speed >= 120\nend\nprint(canFly(120))',
    hint: 'return 뒤에 비교식을 쓰면 질문의 답이 그대로 돌아와요. 기호는 > 다음에 =를 붙여요.',
    test: 'for _,v in ipairs({119,120,121}) do expect("속도 "..v,canFly(v),v>=120) end',
    check: '119만 거짓이고 나머지 둘은 참인가요?',
  },
  lifecycle: {
    title: '게임이 한 화면을 만드는 순서를 따라가요',
    concept:
      '게임은 화면을 한 장씩 새로 그려요. 한 장을 프레임이라고 해요. LÖVE가 알맞은 때에 불러 주는 함수인 콜백을 이용해 매번 위치를 바꾸고 그려요.',
    why: [
      '먼저 그리면 첫 화면에 어떤 숫자가 보일까요?',
      '연습장의 load는 위치를 80으로 정해요. 지금 순서대로 draw부터 부르면 80이 찍힌 뒤에야 update가 10을 더해요.',
      'update를 먼저 부르면 90부터 보여요. 다음 프레임에는 load를 건너뛰므로 100까지 가요.',
    ],
    task: '연습장의 for 안에서 위치를 바꾼 다음 그리도록 두 줄의 순서를 바꾸세요.',
    starter:
      'local x\nlocal function load() x = 80 end\nlocal function update() x = x + 10 end\nlocal function draw() print(x) end\nload()\nfor i = 1, 2 do\n  draw()\n  update()\nend',
    code: 'local x\nlocal function load() x = 80 end\nlocal function update() x = x + 10 end\nlocal function draw() print(x) end\nload()\nfor i = 1, 2 do\n  update()\n  draw()\nend',
    hint: 'for 안의 두 호출 순서를 바꿔요. 실제 게임에서는 LÖVE가 이 반복을 맡으므로 직접 무한 반복문을 만들지 않아요.',
    test: 'expect("첫 화면",output[1],"90") expect("둘째 화면",output[2],"100") expect("마지막 위치",x,100)',
    check: '첫 화면에 90, 다음 화면에 100이 나오나요?',
  },
  frames: {
    title: '프레임 수가 달라도 같은 거리를 가요',
    concept:
      '1초에 그리는 화면 수를 FPS라고 해요. 두 화면 사이에 지난 시간은 dt로 받아요. 초당 120픽셀을 가는 배는 0.1초 동안 12픽셀만 움직이면 돼요.',
    why: [
      '30 FPS와 60 FPS 중 어느 쪽이 더 멀리 갈까요?',
      '한 화면마다 2픽셀씩 더하면 1초에 60픽셀과 120픽셀로 달라져요. dt가 1/30이면 4픽셀, 1/60이면 2픽셀씩 더해야 해요.',
      '30번에 4픽셀씩 가도, 60번에 2픽셀씩 가도 합계는 120픽셀이에요. 매번 지난 시간에 맞춰 이동하면 돼요.',
    ],
    task: 'distance 안에서 매번 60으로 나누던 식을 고치세요. 속도 speed와 지난 시간 dt를 곱해 그동안 간 거리를 돌려주세요.',
    starter: 'local function distance(speed, dt)\n  return speed / 60\nend\nprint(distance(120, 0.1))',
    code: 'local function distance(speed, dt)\n  return speed * dt\nend\nprint(distance(120, 0.1))',
    hint: '고정된 화면 수로 나누면 느린 기기에서 달라져요. 매번 받은 dt를 사용해요.',
    test: 'expect("120으로 0.1초",distance(120,0.1),12) for _,fps in ipairs({30,60}) do expect(fps.." FPS에서 1초",distance(120,1/fps)*fps,120) end expect("다른 속도",distance(90,0.5),45)',
    check: '0.1초 동안 12픽셀을 가나요? 30 FPS와 60 FPS에서 1초 동안 간 거리도 각각 120픽셀이어야 해요.',
  },
  repair: {
    title: '오류를 한 번에 하나씩 고쳐요',
    concept:
      'Lua가 코드를 읽지 못하면 문법 오류가 나요. 읽고 나서도 값이 비어 있는 상태(nil)로 계산하면 실행 오류가 나요. 끝까지 실행됐는데 답이 틀리면 계산 방법을 살펴보세요. 이런 실수를 논리 오류라고 해요.',
    why: [
      '첫 번째 오류를 고치니 왜 또 오류가 날까요?',
      '닫는 괄호가 없으면 Lua가 계산을 시작할 수 없어요. 괄호를 고치면 아직 값이 없는 nil로 계산하려는 문제가 드러나요.',
      '값을 채운 뒤에도 덧셈으로 남은 거리를 계산하면 640이 나와요. 목표 520에서 위치 120을 빼야 400이에요.',
    ],
    task: '연습장 검사를 누르고 가장 먼저 나온 오류 하나만 고치세요. 다시 검사하면서 위치 120에서 달까지 남은 거리가 400이 될 때까지 고쳐 보세요.',
    starter: 'local x\nlocal left = 520 + x\nprint(left',
    code: 'local x = 120\nlocal left = 520 - x\nprint(left)',
    hint: '오류가 표시된 줄 바로 앞도 확인해요. 실행 오류의 nil은 아직 값이 없는 변수를 가리켜요.',
    test: 'expect("시작 위치",x,120) expect("남은 거리",left,400) expect("출력",output[1],"400")',
    check: '오류가 사라진 뒤 숫자도 예상대로 400인가요?',
  },
  scope: {
    title: '같은 이름이 가리는 값을 찾아요',
    context: '깃발을 300으로 옮겼는데 화면에 100이 찍혀요. 안팎에 있는 두 x 중 어느 쪽이 바뀌었을까요?',
    concept:
      '이름을 쓸 수 있는 범위를 유효 범위라고 해요. press(x)의 x는 함수 안에서만 보여요. 그 안에서 x를 쓰면 바깥의 같은 이름이 가려져요.',
    why: [
      '함수 안에서 바꾼 300이 왜 사라질까요?',
      '매개변수 x는 클릭 위치 300을 받지만 바깥의 x와는 다른 변수예요. x = x는 안쪽 값만 다시 넣어요.',
      '받는 이름을 mx로 바꾸면 x = mx에서 왼쪽은 깃발 위치, 오른쪽은 방금 누른 위치가 돼요.',
    ],
    task: '먼저 연습장 검사로 출력을 보세요. press가 받는 이름을 mx로 바꾸고 누른 위치를 바깥 x에 담으세요.',
    starter: 'local x = 100\nlocal function press(x)\n  x = x\nend\npress(300)\nprint(x)',
    code: 'local x = 100\nlocal function press(mx)\n  x = mx\nend\npress(300)\nprint(x)',
    hint: 'local x를 함수 안에 다시 선언하지 마세요. 달 기지 탐사의 main.lua에서는 깃발 위치에 target이라는 이름을 써요.',
    test: 'expect("첫 클릭",x,300) press(75) expect("두 번째 클릭",x,75)',
    check: '첫 클릭은 300, 두 번째 클릭은 75로 바뀌나요?',
  },
  reference: {
    title: '테이블을 공유할 때와 복사할 때를 비교해요',
    context: '탐사차 한 대를 더 준비해요. 예비차만 300으로 옮겨도 두 차가 같이 움직이는 이유를 찾아보세요.',
    concept:
      'local b = a를 쓰면 같은 차를 가리키는 이름이 둘 생겨요. 이런 연결을 참조라고 해요. 두 차를 따로 움직이려면 새 테이블이 필요해요.',
    why: [
      '예비차만 움직였는데 원래 차도 왜 움직일까요?',
      'a와 b가 같은 테이블이면 b.x = 300으로 바꿨을 때 a.x도 300이에요. { x = a.x }는 숫자만 새 테이블로 옮겨요.',
      'garage[1].x는 목록에서 첫 번째 차를 꺼낸 뒤 그 차의 위치를 읽어요. 바깥 목록만 새로 만들어도 그 안의 차를 공유할 수 있어요.',
    ],
    task: '먼저 실행해 두 숫자를 보세요. 예비차를 새 테이블로 만들고 원래 차의 위치와 속도를 옮기세요.',
    starter:
      'local a = { x = 100, speed = 120 }\nlocal b = a\nlocal garage = { a, b }\nb.x = 300\nprint(garage[1].x, garage[2].x)',
    code: 'local a = { x = 100, speed = 120 }\nlocal b = { x = a.x, speed = a.speed }\nlocal garage = { a, b }\nb.x = 300\nprint(garage[1].x, garage[2].x)',
    hint: '두 번째 줄의 a 대신 새 중괄호를 쓰세요. x에는 a.x를, speed에는 a.speed를 담아요.',
    test: 'expect("원래 차",garage[1].x,100) expect("예비차",garage[2].x,300) expect("예비차 속도",b.speed,120) b.speed=0 expect("원래 속도",a.speed,120)',
    check: '위치가 100과 300으로 나뉘고 원래 속도가 남아 있나요?',
  },
  collision: {
    title: '두 좌표로 충돌을 판단해요',
    context:
      '가로 위치가 같아도 물체가 훨씬 위에 있으면 닿지 않아요. 이번에는 사각형 안에 점이 들어오는지 두 방향으로 확인해요.',
    concept:
      '화면 왼쪽 위가 (0, 0)이에요. 가로 x는 오른쪽으로, 세로 y는 아래로 늘어요. 사각형 안에 있는지 확인하려면 가로와 세로 범위를 모두 검사해요.',
    why: [
      '가로로 가까워도 왜 빗나갈까요?',
      '중심이 (320, 180)이고 폭 60, 높이 40인 사각형은 가로로 30, 세로로 20씩 뻗어요. (350, 200)은 모서리에 닿아요.',
      '(320, 201)은 가로 차이가 0이지만 아래쪽 테두리보다 1픽셀 더 내려가 있어요. 세로 조건이 없으면 이 점까지 맞았다고 나와요.',
    ],
    task: '연습장의 hit에 세로 조건을 더하세요. 중심 (320, 180)에서 좌우로 30픽셀, 위아래로 20픽셀 이내면 참이에요. 테두리도 포함해요.',
    starter: 'local function hit(x, y)\n  return math.abs(x - 320) <= 30\nend\nprint(hit(320, 201))',
    code: 'local function hit(x, y)\n  return math.abs(x - 320) <= 30\n    and math.abs(y - 180) <= 20\nend\nprint(hit(320, 201))',
    hint: '가로와 세로는 둘 다 맞아야 해요. math.abs로 위쪽과 아래쪽의 차이를 양수로 비교해요.',
    test: 'for _,p in ipairs({{350,200,true},{290,160,true},{320,201,false},{320,159,false},{289,180,false},{351,180,false},{320,180,true}}) do expect("("..p[1]..", "..p[2]..")",hit(p[1],p[2]),p[3]) end',
    check: '모서리는 참이고 한 칸만 벗어나도 거짓인가요?',
  },
  remove: {
    title: '목록을 뒤에서부터 정리해요',
    context: '앞에서는 광석 하나를 지웠어요. 이번에는 수집 기록에서 나란히 있는 0 두 개를 모두 지워 볼게요.',
    concept: 'table.insert(a, 8)은 목록 끝에 8을 붙여요. 이 연습에서 clean이 받는 목록은 {0, 0, 5, 8}이에요.',
    why: [
      '첫 번째 0을 지우면 다음 0은 몇 번이 될까요?',
      '첫 0을 지우면 다음 0이 1번이 돼요. 다음에 2번을 보면 새 1번을 놓쳐요.',
      '끝에서 거꾸로 확인하면 지운 항목 앞의 번호는 바뀌지 않아요. 8과 5를 지나 2번, 1번의 0을 차례로 지울 수 있어요.',
    ],
    task: 'clean에서 값이 0인 항목을 모두 지우세요. for의 시작, 끝, 간격을 바꾸세요.',
    starter:
      'local function clean(list)\n  for i = 1, #list do\n    if list[i] == 0 then table.remove(list, i) end\n  end\nend\nlocal a = {0, 0, 5}\ntable.insert(a, 8)\nclean(a)\nprint(#a)',
    code: 'local function clean(list)\n  for i = #list, 1, -1 do\n    if list[i] == 0 then table.remove(list, i) end\n  end\nend\nlocal a = {0, 0, 5}\ntable.insert(a, 8)\nclean(a)\nprint(#a)',
    hint: '마지막 번호 #list에서 시작하고 1에서 끝나요. 한 번에 1씩 줄이려면 간격을 음수로 써요.',
    test: 'expect("남은 개수",#a,2) expect("첫 값",a[1],5) expect("끝 값",a[2],8) local b={4,0,0,0} clean(b) expect("끝에 0이 세 개일 때",#b,1) expect("남은 값",b[1],4)',
    check: '0 두 개가 모두 사라지고 5와 8이 순서대로 남나요?',
  },
  pause: {
    title: '일시정지 중에는 시간이 멈춰요',
    context: '탐사에 제한 시간이 생겼다고 상상해 보세요. 2초를 남기고 잠깐 멈췄는데도 시간이 줄고 있어요.',
    concept:
      'tick은 남은 시간과 게임 상태를 함께 돌려줘요. return 뒤에 두 값을 쉼표로 나누어 쓰면 time과 mode가 하나씩 받아요.',
    why: [
      '정지했다가 다시 시작하면 왜 시간이 줄어 있을까요?',
      '화면에 일시정지만 그려도 update는 계속 불려요. running일 때만 타이머를 줄여야 해요.',
      '0.1초가 남았을 때 0.2초가 지나면 0에서 멈추고 상태를 done으로 바꿔요. 새 판은 남은 시간과 상태를 둘 다 초기화해요.',
    ],
    task: 'tick에서 진행 중(running)일 때만 남은 시간에서 dt를 빼세요. 시간이 다 되면 0과 "done"을 돌려주세요. 일시정지(paused)와 종료(done)는 두 값을 그대로 돌려주세요.',
    starter:
      'local function tick(left, state, dt)\n  return left - dt, state\nend\nlocal time, mode = tick(2, "paused", 1)\nprint(time, mode)',
    code: 'local function tick(left, state, dt)\n  if state ~= "running" then return left, state end\n  if left <= dt then return 0, "done" end\n  return left - dt, state\nend\nlocal time, mode = tick(2, "paused", 1)\nprint(time, mode)',
    hint: '진행 중이 아니면 곧바로 두 값을 돌려줘요. 진행 중이라면 남은 시간과 dt부터 비교해요.',
    test: 'for _,p in ipairs({{2,"paused",1,2,"paused"},{2,"running",0.5,1.5,"running"},{0.1,"running",0.2,0,"done"},{0,"done",1,0,"done"}}) do local t,m=tick(p[1],p[2],p[3]) expect(p[2].." 남은 시간",t,p[4]) expect(p[2].." 다음 상태",m,p[5]) end',
    check: '정지하면 2초가 유지되고 시간이 다 되면 0과 done이 나오나요?',
  },
} satisfies Record<string, Drill>
