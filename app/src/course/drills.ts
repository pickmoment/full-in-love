import type { Exercise } from './advanced.ts'

// Small, independent programs. Only the learner's draft goes into an editing backup.
export type Drill = Exercise & { starter: string; test: string; code: string; context?: string }
export const drills = {
  types: {
    title: '같아 보이는 값의 종류를 확인해요',
    concept:
      '값의 종류를 자료형이라고 해요. 80은 number(숫자), "80"은 string(문자열), false는 boolean(참·거짓)이에요. nil은 아직 값이 없다는 뜻이에요.',
    why: [
      '숫자 80과 글자 "80"은 어떻게 구별할까요?',
      'type(x)는 x의 종류를 문자열로 알려 줘요. print(type(80))은 number를 출력해요. 따옴표가 있으면 string이에요.',
      'local fuel처럼 처음 값을 생략하면 nil이에요. 0은 연료가 없다고 측정한 숫자이고 nil은 아직 측정하지 않은 상태예요.',
    ],
    task: '연습장에서 위치 x를 숫자 80으로, 비행 여부 flying을 불리언 false로 고치세요. 먼저 그대로 실행해 출력도 읽어 보세요.',
    starter: 'local x = "80"\nlocal flying = "false"\nprint(type(x), type(flying))',
    code: 'local x = 80\nlocal flying = false\nprint(type(x), type(flying))',
    hint: '숫자와 불리언에는 따옴표를 쓰지 않아요. print는 괄호 안의 값을 실행 결과에 보여 줘요.',
    test: 'expect("x의 종류",type(x),"number") expect("위치",x,80) expect("flying의 종류",type(flying),"boolean") expect("비행 여부",flying,false)',
    check: 'number와 boolean으로 바뀌었나요?',
  },
  arithmetic: {
    title: '계산 순서와 나머지를 알아봐요',
    concept:
      '더하기 +, 빼기 -, 곱하기 *, 나누기 /를 써요. 거듭제곱 ^을 먼저, *, /, %를 다음에, +와 -를 마지막에 계산해요. 괄호 안은 먼저 계산해요.',
    why: [
      '연료를 나눈 뒤 몇 칸이 남을까요?',
      '2 ^ 3은 2를 세 번 곱한 8이에요. 8 % 3은 8에서 3을 두 묶음 빼고 남은 2예요. 매 세 번째 보상은 횟수 % 3이 0일 때 줘요.',
      '기본 연료 8과 추가 연료 4를 합쳐 2로 나누면 6이에요. 8 + 4 / 2라면 나눗셈이 먼저라서 10이에요.',
    ],
    task: '두 연료를 더한 뒤 두 엔진에 똑같이 나누세요. 기본 연료를 3칸씩 묶고 남은 수도 구하세요.',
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
      '함수 본문에 더하기가 있는데 왜 0일까요?',
      '정의할 때는 동작을 준비해요. 이때 type(ignite)는 function이고 횟수는 아직 0이에요.',
      'ignite()를 한 번 호출하면 본문이 실행돼 횟수가 1이 되고 호출한 줄 다음으로 돌아와요. 한 번 더 부르면 2가 돼요.',
    ],
    task: '함수 안에서 count를 1 늘리세요. end 아래에서 ignite를 두 번 호출하세요.',
    starter:
      'local count = 0\nlocal function ignite()\n  -- 횟수 늘리기\nend\n-- 여기서 두 번 호출\nprint(count)',
    code: 'local count = 0\nlocal function ignite()\n  count = count + 1\nend\nignite()\nignite()\nprint(count)',
    hint: '호출할 때는 function을 다시 쓰지 않아요. 함수 안에서 자신을 부르면 계속 다시 시작해요.',
    test: 'expect("호출 후 횟수",count,2) ignite() expect("한 번 더 호출",count,3)',
    check: '직접 두 번 호출하면 2, 검사에서 한 번 더 부르면 3인가요?',
  },
  arguments: {
    title: '함수에 값을 전달해요',
    concept:
      '정의할 때 괄호에 적는 이름은 매개변수예요. 부를 때 보내는 실제 값은 인자예요. 쉼표로 여러 값을 순서대로 보낼 수 있어요.',
    why: [
      '같은 함수를 불러도 왜 결과가 달라질까요?',
      'add(10, 2)를 부르는 동안 amount는 10, times는 2예요. 10을 두 번 쓴 만큼 연료가 20 늘어요.',
      '다음 호출에서는 두 이름에 새 값이 들어가요. 함수 밖에 있는 fuel만 앞의 결과를 기억해요.',
    ],
    task: '한 번에 더할 양과 횟수를 곱해 fuel에 더하세요. 두 호출 뒤의 값을 예상해 보세요.',
    starter:
      'local fuel = 0\nlocal function add(amount, times)\n  fuel = fuel + amount\nend\nadd(10, 2)\nadd(5, 3)\nprint(fuel)',
    code: 'local fuel = 0\nlocal function add(amount, times)\n  fuel = fuel + amount * times\nend\nadd(10, 2)\nadd(5, 3)\nprint(fuel)',
    hint: '두 매개변수를 곱해요. fuel을 함수 안에서 다시 local로 만들면 앞의 합계를 잃어요.',
    test: 'expect("두 호출 뒤 연료",fuel,35) add(4,2) expect("4를 2번 더한 뒤",fuel,43)',
    check: '20에 15를 더하면 35예요. 검사에서는 8도 더해요.',
  },
  compare: {
    title: '값을 넣는 기호와 비교하는 기호를 구별해요',
    concept:
      '=는 값을 넣어요. ==와 ~=는 두 값이 같은지, 다른지 물어요. <와 >는 작다와 크다, <=와 >=는 같은 경우도 포함해요. 비교 결과는 true 또는 false예요.',
    why: [
      '속도가 정확히 120일 때도 출발할까요?',
      '120 > 120은 false지만 120 >= 120은 true예요. 경계 아래, 경계, 경계 위를 각각 시험해 보세요.',
      '값을 돌려줄 때는 return 뒤에 비교식을 그대로 쓸 수 있어요. return을 만나면 그 호출은 끝나요.',
    ],
    task: 'canFly가 속도 120부터 참을 돌려주도록 고치세요. 119, 120, 121에서 시험해요.',
    starter: 'local function canFly(speed)\n  return speed > 120\nend\nprint(canFly(120))',
    code: 'local function canFly(speed)\n  return speed >= 120\nend\nprint(canFly(120))',
    hint: '경계값 120을 포함해야 해요. =>와 >=의 순서에 주의하세요.',
    test: 'for _,v in ipairs({119,120,121}) do expect("속도 "..v,canFly(v),v>=120) end',
    check: '119만 거짓이고 나머지 둘은 참인가요?',
  },
  lifecycle: {
    title: '게임이 한 화면을 만드는 순서를 따라가요',
    concept:
      'LÖVE는 게임 실행에 필요한 기능을 모은 프레임워크예요. 특정 순간에 LÖVE가 대신 부르는 함수를 콜백이라고 해요. 시작 준비는 한 번, 입력 확인과 갱신, 그리기는 계속 반복해요.',
    why: [
      '그리기만 두 번 하면 위치도 바뀔까요?',
      'load가 위치를 80으로 정하고, 누르는 입력을 받아 이동을 시작해요. update에서 10을 더한 뒤 draw가 90을 보여 줘요.',
      '다음 화면에서는 준비를 반복하지 않아서 100이 돼요. draw는 값을 읽어 보여 주기만 해요. 연습장의 짧은 이름은 실제 love.load, love.update, love.draw 역할을 흉내 내요.',
    ],
    task: '작은 게임의 호출 순서를 고치세요. 시작 준비 후 두 번 모두 먼저 갱신하고 그다음 그리세요.',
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
      'FPS는 1초에 그린 화면 수예요. dt는 직전 갱신부터 흐른 시간(초)이에요. 속도가 초당 120픽셀이면 이동량은 120 × dt예요.',
    why: [
      '30 FPS와 60 FPS 중 어느 쪽이 더 멀리 갈까요?',
      '한 화면마다 2픽셀씩 더하면 1초에 60픽셀과 120픽셀로 달라져요. dt가 1/30이면 4픽셀, 1/60이면 2픽셀씩 더해야 해요.',
      '남은 시간에서 dt를 빼면 타이머예요. 예를 들어 재발사까지 0.5초라면 0.1초가 지난 뒤 0.4초가 남아요.',
    ],
    task: 'distance가 속도와 시간으로 한 번의 이동량을 계산하도록 바꾸세요.',
    starter: 'local function distance(speed, dt)\n  return speed / 60\nend\nprint(distance(120, 0.1))',
    code: 'local function distance(speed, dt)\n  return speed * dt\nend\nprint(distance(120, 0.1))',
    hint: '고정된 화면 수로 나누면 느린 기기에서 달라져요. 매번 받은 dt를 사용해요.',
    test: 'expect("120으로 0.1초",distance(120,0.1),12) for _,fps in ipairs({30,60}) do expect(fps.." FPS에서 1초",distance(120,1/fps)*fps,120) end expect("다른 속도",distance(90,0.5),45)',
    check: '0.1초에는 12, 두 화면 속도에서 모두 1초에 120인가요?',
  },
  repair: {
    title: '오류를 한 번에 하나씩 고쳐요',
    concept:
      '문법 오류는 읽을 수 없는 코드, 실행 오류는 실행 도중 실패한 명령, 논리 오류는 실행됐지만 틀린 결과예요. 먼저 실행해 첫 오류와 줄 번호를 보고 한 번에 하나씩 고쳐요.',
    why: [
      '첫 번째 오류를 고치니 왜 또 오류가 날까요?',
      '닫는 괄호가 없으면 Lua가 계산을 시작할 수 없어요. 괄호를 고치면 아직 값이 없는 nil로 계산하려는 문제가 드러나요.',
      '값을 채운 뒤에도 덧셈으로 남은 거리를 계산하면 640이 나와요. 목표 520에서 위치 120을 빼야 400이에요.',
    ],
    task: '연습장 검사를 먼저 누르세요. 괄호를 닫고 다시 검사한 뒤 x에 120을 넣고 계산 방향을 고치세요.',
    starter: 'local x\nlocal left = 520 + x\nprint(left',
    code: 'local x = 120\nlocal left = 520 - x\nprint(left)',
    hint: '오류가 표시된 줄 바로 앞도 확인해요. 실행 오류의 nil은 아직 값이 없는 변수를 가리켜요.',
    test: 'expect("시작 위치",x,120) expect("남은 거리",left,400) expect("출력",output[1],"400")',
    check: '오류가 사라진 뒤 숫자도 예상대로 400인가요?',
  },
  scope: {
    title: '같은 이름이 가리는 값을 찾아요',
    context:
      '다음 단계에서는 누른 곳을 깃발의 위치로 기억해요. 연습장에서는 바깥 x를 깃발 위치로 두고, 누른 위치 300이 왜 그 값에 반영되지 않는지 살펴봐요.',
    concept:
      'local 이름은 선언한 블록 안에서만 보여요. 바깥에 같은 이름이 있으면 안쪽 이름이 우선이에요. 선언하지 않은 이름에 바로 값을 넣으면 전역 변수가 되어 다른 함수에도 영향을 줄 수 있어요.',
    why: [
      '함수 안에서 바꾼 300이 왜 사라질까요?',
      '매개변수 x는 클릭 위치 300을 받지만 바깥의 x와는 다른 변수예요. x = x는 안쪽 값만 다시 넣어요.',
      '매개변수를 mx로 바꾸면 x = mx의 왼쪽은 바깥 변수예요. 전역 변수 없이 두 함수가 위치를 공유할 수 있어요.',
    ],
    task: '매개변수 이름과 대입문을 바꿔 누른 위치를 바깥 x에 기억하세요.',
    starter: 'local x = 100\nlocal function press(x)\n  x = x\nend\npress(300)\nprint(x)',
    code: 'local x = 100\nlocal function press(mx)\n  x = mx\nend\npress(300)\nprint(x)',
    hint: 'local x를 함수 안에 다시 선언하지 마세요. 달 기지 탐사의 main.lua에서는 깃발 위치에 target이라는 이름을 써요.',
    test: 'expect("첫 클릭",x,300) press(75) expect("두 번째 클릭",x,75)',
    check: '첫 클릭은 300, 두 번째 클릭은 75로 바뀌나요?',
  },
  reference: {
    title: '테이블을 공유할 때와 복사할 때를 비교해요',
    context:
      '게임은 새 판마다 새 광석 목록을 만들어요. 차를 한 대 더 만든다고 가정하고, 데이터를 공유하면 왜 한쪽 수정이 다른 쪽에도 영향을 주는지 연습해요.',
    concept:
      '테이블은 여러 값을 담는 자료형이에요. local b = a는 같은 테이블을 가리키는 이름을 하나 더 만들어요. 이런 연결을 참조라고 해요. 새 중괄호를 쓰면 별개의 테이블이 생겨요.',
    why: [
      '예비차만 움직였는데 원래 차도 왜 움직일까요?',
      'a와 b가 같은 테이블이면 b.x = 300으로 바꿨을 때 a.x도 300이에요. { x = a.x }는 숫자만 새 테이블로 옮겨요.',
      'garage[1].x는 목록에서 첫 번째 차를 꺼낸 뒤 그 차의 위치를 읽어요. 바깥 목록만 새로 만들어도 그 안의 차를 공유할 수 있어요.',
    ],
    task: '먼저 실행해 두 숫자를 보세요. 예비차를 새 테이블로 만들고 원래 차의 위치와 속도를 옮기세요.',
    starter:
      'local a = { x = 100, speed = 120 }\nlocal b = a\nlocal garage = { a, b }\nb.x = 300\nprint(garage[1].x, garage[2].x)',
    code: 'local a = { x = 100, speed = 120 }\nlocal b = { x = a.x, speed = a.speed }\nlocal garage = { a, b }\nb.x = 300\nprint(garage[1].x, garage[2].x)',
    hint: '테이블 안에 테이블을 담을 수 있어요. garage의 두 칸이 서로 다른 차를 가리켜야 해요.',
    test: 'expect("원래 차",garage[1].x,100) expect("예비차",garage[2].x,300) expect("예비차 속도",b.speed,120) b.speed=0 expect("원래 속도",a.speed,120)',
    check: '위치가 100과 300으로 나뉘고 원래 속도가 남아 있나요?',
  },
  collision: {
    title: '두 좌표로 충돌을 판단해요',
    context:
      '탐사차와 광석은 같은 선 위에 있어서 뒤에서 가로 거리만 재요. 다른 높이에 있는 물체를 맞혀야 한다면 세로 거리도 확인해요.',
    concept:
      '화면 왼쪽 위가 (0, 0)이에요. 가로 x는 오른쪽으로, 세로 y는 아래로 늘어요. 사각형 안에 있는지 확인하려면 가로와 세로 범위를 모두 검사해요.',
    why: [
      '가로로 가까워도 왜 빗나갈까요?',
      '중심이 (320, 180)이고 폭 60, 높이 40인 사각형은 가로로 30, 세로로 20씩 뻗어요. (350, 200)은 모서리에 닿아요.',
      '중심에서 (320, 201)까지 가로 차이는 0, 세로 차이는 21이에요. 원이라면 두 차이의 제곱을 더해 반지름의 제곱과 비교해요. 별콩 잡기에서는 사각형을 사용해요.',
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
    context:
      '게임은 광석을 하나씩 지워요. 수집 기록을 한꺼번에 정리한다면 삭제할 때 당겨지는 번호 때문에 항목을 건너뛸 수 있어요.',
    concept:
      'table.insert(list, 값)은 배열 끝에 값을 추가해요. table.remove(list, i)는 i번째를 지우고 뒤의 번호를 당겨요. 여러 항목을 지울 때는 끝에서 앞으로 가면 안전해요.',
    why: [
      '앞에서 지우면 왜 두 번째 광석이 남을까요?',
      '첫 0을 지우면 다음 0이 1번이 돼요. 다음에 2번을 보면 새 1번을 놓쳐요.',
      '끝부터 지우면 아직 보지 않은 앞쪽 번호는 그대로예요. 이름이 붙은 필드는 pairs로 읽을 수 있지만 순서는 보장되지 않아요. 연속 번호에는 ipairs가 어울려요.',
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
    context:
      '게임에서는 탐사가 끝나면 차의 이동을 멈춰요. 제한 시간이 있는 탐사를 가정하고, 일시정지나 종료 상태에서 타이머가 어떻게 움직여야 할지 연습해요.',
    concept:
      '시작, 진행, 정지, 종료를 하나의 상태 값으로 구분할 수 있어요. 바꿔야 하는 값은 계속 기억하고 진행 중일 때만 시간을 빼요. return 뒤에 값을 두 개 쓰면 호출한 곳에서도 둘을 받을 수 있어요.',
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
