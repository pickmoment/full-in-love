import type { Exercise } from './advanced.ts'

export const labTitle = '달 기지 탐사'
export const labChapters = [
  '값과 범위',
  '입력과 이동',
  '조건문',
  '반복문',
  '테이블과 반복',
  '충돌과 게임 규칙',
  '그리기와 모듈',
  '디버깅과 저장',
] as const

export const lab: (Exercise & { fn: string; initial: string; code: string })[] = [
  {
    title: '탐사차의 위치와 속도를 묶어요',
    concept:
      '달에 도착했으니 탐사차로 광석 세 개를 모아 봐요. 이번에는 하나의 대상에 속한 값들을 테이블에 모아요. 중괄호 안에서 이름과 값을 짝지은 한 항목을 필드라고 해요.',
    why: [
      '점 하나로 어떻게 위치를 읽을까요?',
      'newRover가 돌려준 테이블을 아래쪽 reset에서 rover에 담아요. rover.x는 그 안에서 x라는 이름으로 저장한 값이에요.',
      'rover.x가 100이면 왼쪽에서 100픽셀인 곳에 차가 그려져요. rover.speed는 1초에 갈 수 있는 거리예요. 이동 규칙은 2장에서 만들어요.',
    ],
    task: '먼저 실행해 위치 80, 속도 0을 확인하세요. newRover의 return 줄을 바꿔 위치 100, 속도 120으로 다시 실행하세요.',
    hint: '바꿀 부분 선택을 누르면 함수 안의 줄만 선택돼요. 중괄호 안의 두 항목은 쉼표로 나눠요. 위쪽 함수는 규칙이고, 파일 아래쪽은 그 규칙을 부르는 코드예요.',
    fn: 'newRover',
    initial: 'return { x = 80, speed = 0 }',
    code: 'return { x = 100, speed = 120 }',
    check: '위쪽에 위치 100과 속도 120이 보이나요? 지금은 차와 노란 깃발이 한곳에 있어요.',
  },
  {
    title: '누른 곳과 차의 위치를 구분해요',
    concept:
      '함수 괄호에 적은 매개변수는 그 함수 안에서만 쓰는 이름이에요. 이름이 보이는 범위를 유효 범위라고 해요. local로 파일 위쪽에 만든 변수는 그 아래 함수들도 사용할 수 있어요.',
    why: [
      '클릭해도 처음에는 왜 깃발이 그대로일까요?',
      '화면의 가로 400을 누르면 press가 choose(400)을 불러요. 이번 호출 동안 mx에는 400이 들어가지만 지금은 rover.x인 100을 돌려줘요.',
      'mx를 돌려주면 그 값이 target에 담겨 깃발만 옮겨져요. 첫 비행에서 바깥 변수 x와 클릭 좌표 x가 겹쳤던 것처럼, 함수 안에서는 같은 이름의 매개변수가 먼저 보여요.',
    ],
    task: 'choose에서 현재 위치 대신 받은 mx를 돌려주세요. 실행 후 화면의 산이나 하늘을 여러 번 누르세요.',
    hint: 'return 뒤에 값을 쓰면 함수를 부른 곳에서 그 값을 받아요. mx는 마우스와 터치 모두에서 누른 곳의 가로 좌표예요.',
    fn: 'choose',
    initial: 'return rover.x',
    code: 'return mx',
    check: '위치는 100으로 고정되고 목표 숫자와 깃발만 누른 곳을 따라가나요?',
  },
  {
    title: '목표를 화면 안으로 제한해요',
    concept:
      '함수를 다른 함수의 괄호 안에 넣으면 안쪽 결과가 바깥 함수의 입력이 돼요. math.min은 작은 수를, math.max는 큰 수를 돌려줘요.',
    why: [
      '왜 작은 값을 고르고 다시 큰 값을 고를까요?',
      '차의 중심이 벽까지 닿으면 바퀴가 잘려요. 폭 640에서 양쪽 40을 남겨 목표가 40~600에만 오도록 해요.',
      '630을 누르면 min(600, 630)은 600, max(40, 600)도 600이에요. 10이라면 먼저 10, 다음에는 40이 돼요. 300은 그대로예요.',
    ],
    task: 'limit에서 x를 최대 600, 최소 40으로 제한하세요. 실행한 뒤 화면 왼쪽과 오른쪽 끝을 번갈아 누르세요.',
    hint: 'target = limit(choose(mx))도 같은 구조예요. choose가 누른 위치를 보내고 limit이 범위를 고쳐요.',
    fn: 'limit',
    initial: 'return x',
    code: 'return math.max(40, math.min(600, x))',
    check: '양 끝에서는 목표가 40과 600에 멈추고 중앙에서는 누른 위치가 그대로 나오나요?',
  },
  {
    title: '세 가지 방향으로 나눠요',
    concept:
      'if가 거짓이면 elseif의 조건을 검사해요. 어느 조건도 맞지 않으면 else가 실행돼요. 위에서부터 처음 맞는 한 갈래만 골라요.',
    why: [
      '방향을 왜 1, -1, 0으로 나타낼까요?',
      '위치가 100일 때 목표가 300이면 오른쪽이니 1, 60이면 왼쪽이니 -1이에요. 같은 위치라면 0이에요.',
      '다음 단계에서 방향에 거리 12를 곱하면 각각 12, -12, 0이 돼요. 같은 덧셈으로 오른쪽, 왼쪽, 정지를 모두 처리할 수 있어요.',
    ],
    task: 'direction에서 목표가 더 크면 1, 작으면 -1, 같으면 0을 돌려주세요. 실행 직후와 양쪽을 누른 뒤의 방향을 비교하세요.',
    hint: '>와 <는 두 값의 크기를 비교해요. elseif는 한 단어예요. 세 갈래 전체를 end 하나로 닫아요.',
    fn: 'direction',
    initial: 'return 0',
    code: 'if target > rover.x then\n  return 1\nelseif target < rover.x then\n  return -1\nelse\n  return 0\nend',
    check: '처음에는 정지, 왼쪽을 누르면 왼쪽, 오른쪽을 누르면 오른쪽으로 표시되나요?',
  },
  {
    title: '목표를 지나치지 않게 움직여요',
    concept:
      '속도에 dt를 곱한 값은 이번에 갈 수 있는 최대 거리예요. math.abs는 음수의 부호를 없애요. 목표가 어느 쪽이든 남은 거리를 양수나 0으로 구할 수 있어요.',
    why: [
      '깃발 앞에서 왜 차가 떨릴 수 있을까요?',
      '현재 103에서 목표 100까지 남은 거리는 abs(100 - 103)인 3이에요. 0.1초 동안 12를 모두 움직이면 91까지 지나쳐 다음에는 반대로 가요.',
      '3과 12 중 작은 3만 움직여요. 방향은 -1이라서 103 + (-1 × 3)은 정확히 100이에요. 다음에는 방향이 0이에요.',
    ],
    task: 'move에서 남은 거리와 이번 이동량을 차례로 계산하고 rover.x를 바꾸세요. 실행하고 가까운 곳과 먼 곳을 눌러 보세요.',
    hint: 'left와 step은 이번 호출에서만 필요해서 local로 만들어요. 다음 화면까지 남아야 하는 위치는 rover.x에 다시 담아요.',
    fn: 'move',
    initial: 'return',
    code: 'local left = math.abs(target - rover.x)\nlocal step = math.min(left, rover.speed * dt)\nrover.x = rover.x + direction() * step',
    check: '좌우로 달리고 깃발에 닿으면 방향이 정지로 바뀌나요? 이동 도중 반대쪽도 눌러 보세요.',
  },
  {
    title: '방향키와 화면 버튼을 연결해요',
    concept:
      'love.keypressed는 키를 누르는 순간 키 이름을 받아요. ==는 두 값이 같은지 비교하고, or는 조건 중 하나라도 맞으면 참이에요.',
    why: [
      '키를 떼도 왜 계속 움직일까요?',
      '키를 눌렀을 때 목표만 바꿔요. 매번 love.update가 그 목표까지 움직여 줘요. 누르고 있는 동안만 움직이려면 love.keyboard.isDown으로 매번 확인할 수도 있어요.',
      '화면 아래 양쪽 버튼도 press에서 같은 함수에 "left" 또는 "right"를 보내요. 두 입력이 한 가지 규칙을 사용해요.',
    ],
    task: '왼쪽 방향키나 A를 누르면 목표를 40으로, 오른쪽 방향키나 D를 누르면 600으로 바꾸세요. 화면 아래 화살표로도 시험하세요.',
    hint: 'key == "left" or "a"라고 쓰면 문자열 "a"가 항상 참으로 취급돼요. or 양쪽에 비교식을 하나씩 써요.',
    fn: 'love.keypressed',
    initial: 'return',
    code: 'if key == "left" or key == "a" then\n  target = 40\nelseif key == "right" or key == "d" then\n  target = 600\nend',
    check: '키를 한 번만 눌러도 끝까지 가고, 화면 버튼으로 방향을 바꿀 수 있나요?',
  },
  {
    title: 'if, elseif, else로 구역을 나눠요',
    concept:
      'if는 첫 번째 질문, elseif는 앞의 답이 거짓일 때 이어지는 질문, else는 남은 모든 경우예요. elseif를 여러 번 쓸 수 있고, 한 번에 한 갈래만 실행돼요.',
    why: [
      '넓은 조건을 먼저 쓰면 왜 서쪽이 사라질까요?',
      '위치 100은 220보다 작고 420보다도 작아요. 먼저 rover.x < 420을 검사해 중앙으로 정하면 서쪽 조건까지 내려가지 않아요.',
      '작은 경계부터 검사하면 219는 서쪽, 220은 중앙, 420은 동쪽이에요. <와 <=를 바꿨을 때 경계가 어느 쪽에 들어갈지도 생각해 보세요.',
      'elseif는 같은 조건문 안의 다음 질문이에요. else 다음에 별도의 if를 시작하면 조건문이 둘이라서 end도 두 개 필요해요.',
    ],
    task: 'sector에서 위치가 220 미만이면 서쪽, 그다음 420 미만이면 중앙, 나머지는 동쪽으로 표시하세요. 차를 왼쪽 끝에서 오른쪽 끝까지 보내세요.',
    hint: '두 번째 질문을 할 때는 이미 220 이상임을 알아요. else 뒤에는 조건과 then을 쓰지 않아요. 두 비교식의 순서를 바꿔 본 뒤 원래대로 돌려 보세요.',
    fn: 'sector',
    initial: 'return "미확인"',
    code: 'if rover.x < 220 then\n  return "서쪽"\nelseif rover.x < 420 then\n  return "중앙"\nelse\n  return "동쪽"\nend',
    check: '왼쪽 위 구역 이름이 서쪽, 중앙, 동쪽 순으로 바뀌나요? 돌아올 때는 어떤 순서인가요?',
  },
  {
    title: '두 조건이 모두 맞아야 기지예요',
    concept:
      'and는 양쪽 조건이 모두 참일 때만 참이에요. or는 한쪽만 참이어도 돼요. not은 참과 거짓을 뒤집어요. Lua에서 false와 nil만 거짓으로 취급하고 숫자 0도 참이에요.',
    why: [
      '40 이상 또는 140 이하라고 쓰면 어떻게 될까요?',
      '위치 300에서는 40 이상이 참이고 140 이하가 거짓이에요. or로 이으면 한쪽이 참이라 기지 밖인데도 불이 켜져요.',
      'and로 이으면 40과 140에서는 둘 다 참이고, 141부터는 두 번째가 거짓이에요. 두 경계를 포함하려고 >=와 <=를 써요.',
    ],
    task: 'inBase에서 위치가 40 이상이면서 140 이하인지 돌려주세요. 기지 경계선을 지나갈 때 발판 색을 확인하세요.',
    hint: 'Lua에서는 40 <= x <= 140처럼 비교를 이어 쓸 수 없어요. rover.x를 두 번 쓰고 두 비교 사이에 and를 넣어요.',
    fn: 'inBase',
    initial: 'return false',
    code: 'return rover.x >= 40 and rover.x <= 140',
    check: '출발할 때 기지 발판이 민트색이고 140을 지나면 회색으로 바뀌나요?',
  },
  {
    title: '기지 안에서 한 번 더 판단해요',
    concept:
      '조건문 안에 다른 조건문을 넣을 수 있어요. 밖과 안을 나누고, 기지 안에서만 차가 멈췄는지 확인해요. ==는 같다, ~=는 다르다는 뜻이에요.',
    why: [
      '두 개의 if와 elseif는 어떻게 다를까요?',
      '서로 다른 if 두 개는 원래 두 조건을 각각 검사해요. 앞의 if에서 return을 만나면 함수가 끝나므로 다음 if를 실행하지 않아요.',
      'not inBase()는 기지 밖일 때 참이에요. 기지 안이라면 direction() ~= 0으로 이동 중인지 검사해요. 0도 참이라서 숫자를 직접 비교해야 해요.',
      '같은 규칙을 if inBase() then 안에 두 번째 if를 넣어서 쓸 수도 있어요. 이때 안쪽 end와 바깥쪽 end를 들여쓰기로 구분해요.',
    ],
    task: 'signal에서 기지 밖이면 탐사 중, 안에서 이동하면 진입 중, 안에서 멈추면 충전 중이라고 알려주세요.',
    hint: '바깥 if의 else 안에 두 번째 if를 넣어요. 한 줄 더 들여 쓰고 안쪽부터 end로 닫아요.',
    fn: 'signal',
    initial: 'return "대기"',
    code: 'if not inBase() then\n  return "탐사 중"\nelse\n  if direction() ~= 0 then\n    return "진입 중"\n  else\n    return "충전 중"\n  end\nend',
    check: '처음에는 충전 중인가요? 오른쪽으로 갔다가 왼쪽 끝으로 돌아올 때 세 문구를 차례로 관찰하세요.',
  },
  {
    title: 'for의 시작, 끝, 간격을 정해요',
    concept:
      '숫자 for는 시작 값, 마지막 경계, 한 번에 바꿀 양을 차례로 받아요. 세 번째 값을 생략하면 기본 간격은 1이에요.',
    why: [
      '100에서 600까지 몇 번 그릴까요?',
      '처음에 px는 100이에요. 한 번 그린 뒤 100씩 더해 200, 300, 400, 500, 600에서 또 그려요. 700은 경계를 넘으니 멈춰요.',
      '간격이 200이면 100, 300, 500 세 번이에요. 거꾸로 그릴 때는 600, 100, -100처럼 음수 간격을 써요.',
    ],
    task: 'posts에서 100부터 600까지 100픽셀 간격으로 표지를 그리세요. 간격을 200으로도 바꿔 본 뒤 100으로 돌려놓으세요.',
    hint: 'px는 반복하는 동안에만 쓸 수 있어요. station.post에 고정 숫자를 넘기면 여섯 번 같은 자리에 겹쳐 그려져요.',
    fn: 'posts',
    initial: 'return',
    code: 'for px = 100, 600, 100 do\n  station.post(px)\nend',
    check: '길 아래에 100부터 600까지 표지 여섯 개가 보이나요?',
  },
  {
    title: 'while로 남은 구간을 세요',
    concept:
      'while은 실행하기 전에 조건을 검사해요. 조건이 처음부터 거짓이면 한 번도 실행하지 않아요. 반복할 때마다 조건을 바꿀 값이 필요해요.',
    why: [
      '거리가 250이면 왜 세 구간일까요?',
      '100픽셀을 한 구간으로 세요. 남은 거리를 250 → 150 → 50 → -50으로 줄이며 세 번 세면 left > 0이 거짓이 돼요.',
      '이 계산은 한 화면 안에서 끝나요. left를 줄이는 줄을 빼면 반복이 끝나지 않아 다음 화면을 그릴 수 없어요. 실수로 멈추면 정지를 누르고 조건을 고치세요.',
    ],
    task: 'blocks에서 남은 거리가 양수인 동안 100씩 빼고, 반복한 횟수를 돌려주세요. 오른쪽 끝으로 이동하며 숫자를 보세요.',
    hint: 'local left, n = 거리, 0은 두 이름에 값을 순서대로 넣어요. 복사한 거리만 줄여요. 실제 탐사차를 움직이는 일은 move가 맡아요.',
    fn: 'blocks',
    initial: 'return 0',
    code: 'local left, n = math.abs(target - rover.x), 0\nwhile left > 0 do\n  left = left - 100\n  n = n + 1\nend\nreturn n',
    check: '목표에 가까워질수록 구간 수가 줄고 도착한 순간 0이 되나요?',
  },
  {
    title: 'repeat로 최소 한 번은 전송해요',
    concept:
      'repeat는 먼저 본문을 한 번 실행해요. 그다음 until 뒤의 조건이 참이면 멈추고 거짓이면 반복해요. 정지해 있어도 상태 신호를 한 번은 보내는 규칙을 만들어 봐요.',
    why: [
      '같은 거리인데 왜 0과 1이 나올까요?',
      '거리 0에서 while은 0 > 0이 거짓이라 0번이에요. repeat는 먼저 n을 1로 만들고 100 >= 0이 참이라 멈춰요.',
      '거리 250이라면 100, 200으로는 부족하고 300에서 멈춰요. 이번에는 구간도 전송도 3이에요. while은 계속할 조건, until은 끝낼 조건을 써요.',
    ],
    task: 'pings에서 앞으로 보낼 신호의 수를 계산하세요. 신호 하나가 100픽셀을 담당하며, 도착한 뒤에도 하나가 필요해요.',
    hint: 'repeat에는 do가 없고 until이 반복을 닫으므로 end도 따로 쓰지 않아요. n을 늘려야 멈출 조건에 다가가요.',
    fn: 'pings',
    initial: 'return 0',
    code: 'local left = math.abs(target - rover.x)\nlocal n = 0\nrepeat\n  n = n + 1\nuntil n * 100 >= left\nreturn n',
    check: '움직일 때 구간 수와 전송 수가 같고 멈췄을 때는 구간 0, 전송 1인가요?',
  },
  {
    title: '광석 위치를 순서대로 담아요',
    concept:
      '테이블에 이름 없이 값을 나열하면 1부터 번호가 붙어요. 순서대로 꺼내 쓸 수 있는 이런 목록을 배열이라고 해요.',
    why: [
      '첫 광석은 왜 0번이 아닐까요?',
      'Lua에서 {200, 320, 480}은 1번에 200, 2번에 320, 3번에 480을 담아요. samples[2]는 값 320이에요.',
      '번호가 끊기지 않는 목록에서 #samples는 길이인 3이에요. 아래쪽 love.draw가 이 숫자를 화면에 보내요. 아직 광석을 그리는 규칙은 비어 있어요.',
    ],
    task: 'newSamples가 돌려주는 빈 테이블에 광석 세 개의 가로 위치를 넣으세요. 실행해 남은 광석 수를 확인하세요.',
    hint: '중괄호는 목록을 만들고, 대괄호는 번호로 항목을 읽거나 바꿔요. 번호와 실제 좌표는 다른 값이에요.',
    fn: 'newSamples',
    initial: 'return {}',
    code: 'return { 200, 320, 480 }',
    check: '남은 광석이 0에서 3으로 바뀌었나요? 그림은 다음 단계에서 나타나요.',
  },
  {
    title: '목록을 훑으며 하나씩 그려요',
    concept:
      'ipairs는 배열의 번호와 값을 차례대로 한 쌍씩 꺼내요. for i, sx in ipairs(samples) do에서 i는 번호, sx는 그 번호에 담긴 위치예요.',
    why: [
      '한 줄로 어떻게 세 개가 그려질까요?',
      '첫 반복은 station.crystal(200, 1), 두 번째는 station.crystal(320, 2), 마지막은 station.crystal(480, 3)을 불러요.',
      '아래쪽 love.draw는 하늘, 광석, 탐사차 순으로 그려요. 뒤에 그린 차가 앞에 보이므로 광석을 지나가면 잠시 가려져요.',
    ],
    task: 'drawSamples에서 samples를 차례로 읽고 각 위치에 번호가 붙은 광석을 그리세요.',
    hint: 'station.crystal은 station.lua에 준비된 함수예요. 위치를 먼저 보내고 번호를 두 번째로 보내요.',
    fn: 'drawSamples',
    initial: 'return',
    code: 'for i, sx in ipairs(samples) do\n  station.crystal(sx, i)\nend',
    check: '초록 광석이 왼쪽부터 1, 2, 3번으로 보이나요? 아직 지나가도 사라지지 않아요.',
  },
  {
    title: '가까운 광석의 번호를 찾아요',
    concept:
      '게임에서 두 물체가 닿았는지 검사하는 일을 충돌 판정이라고 해요. 차와 광석은 같은 높이에 있으니 가로 거리만 비교해요. 못 찾으면 값이 없다는 뜻인 nil을 돌려줘요.',
    why: [
      'break와 return은 어디까지 끝낼까요?',
      '차가 310에 있다면 1번과의 거리는 110이지만 2번과는 10이에요. 첫 광석에서 실패하자마자 함수를 끝내면 2번을 놓쳐요.',
      '거리가 20 이하면 번호를 기억하고 break로 가장 안쪽 반복문만 나가요. 반복문 뒤의 return found가 함수를 끝내요. 못 찾으면 처음에 넣은 nil이 그대로 남아요.',
    ],
    task: 'findSample에서 차와 거리가 20 이하인 첫 광석의 번호를 돌려주세요. 2번 광석을 눌러 감지 표시를 보세요.',
    hint: '찾은 번호를 반복문 밖에서도 읽으려면 found를 for 앞에서 만들어요. 첫 end는 if를, 다음 end는 for를 닫아요.',
    fn: 'findSample',
    initial: 'return nil',
    code: 'local found = nil\nfor i, sx in ipairs(samples) do\n  if math.abs(rover.x - sx) <= 20 then\n    found = i\n    break\n  end\nend\nreturn found',
    check: '광석 근처에서는 번호가 뜨고 그 사이의 빈 곳에서는 감지 없음으로 바뀌나요?',
  },
  {
    title: '한 광석은 한 번만 받아요',
    concept:
      'table.remove는 지정한 번호의 항목을 지우고 뒤의 항목을 한 칸씩 앞으로 옮겨요. 감지와 삭제를 분리하면 목록을 읽는 도중 번호가 바뀌지 않아요.',
    why: [
      '차가 광석 위에 오래 머무르면 점수가 계속 오를까요?',
      'collect(findSample(), reward())는 감지한 번호와 보상 값을 각각 i와 points에 보내요. 감지한 게 없으면 i가 nil이라서 바로 끝내요.',
      '2번을 지우면 3번이 새 2번이 돼요. 방금 있던 위치는 비어서 다음 화면에서 또 점수를 얻을 수 없어요.',
    ],
    task: 'collect에서 번호가 없으면 끝내세요. 번호가 있으면 그 광석을 지우고 points만큼 더하세요.',
    hint: 'if not i then return end는 짧은 조건문이에요. 번호 없이 table.remove를 부르면 마지막 광석을 지울 수 있어요.',
    fn: 'collect',
    initial: 'return',
    code: 'if not i then return end\ntable.remove(samples, i)\nscore = score + points',
    check: '하나를 지나갈 때 점수는 1만 늘고 남은 개수는 1만 줄어드나요? 그 자리에 되돌아가 보세요.',
  },
  {
    title: '모두 모으면 한 판을 끝내요',
    concept:
      '게임 상태는 여러 함수에서 같은 기준으로 판단해야 해요. cleared가 참이면 이동을 멈추고 성공 화면을 그리며 다음 클릭은 새 판을 시작해요.',
    why: [
      '목록이 비어 있으면 항상 성공일까요?',
      '처음에 목록을 만들기 전에도 비어 있을 수 있어요. 남은 개수가 0이고 점수도 얻었는지 함께 검사해요.',
      '마지막 광석을 모으면 #samples == 0과 score > 0이 모두 참이에요. reset이 새 목록을 만들고 점수를 0으로 바꾸면 다시 거짓이에요.',
    ],
    task: 'cleared에서 남은 광석과 점수를 함께 검사하세요. 화면 오른쪽 아래 화살표를 눌러 모두 모은 뒤 화면을 다시 누르세요.',
    hint: '비교식의 결과가 이미 true 또는 false라서 return 뒤에 조건을 바로 써도 돼요.',
    fn: 'cleared',
    initial: 'return false',
    code: 'return #samples == 0 and score > 0',
    check: '세 개를 모으면 탐사 완료가 표시되고 다시 누르면 광석 3개와 점수 0으로 돌아오나요?',
  },
  {
    title: '새 판마다 두 번째 광석을 옮겨요',
    concept:
      '목록의 한 항목은 대괄호 안에 번호를 적어 바꿀 수 있어요. math.random(a, b)는 두 끝값을 포함한 범위의 정수 하나를 뽑아요.',
    why: [
      '왜 그릴 때마다 위치를 뽑지 않을까요?',
      'love.draw에서 매번 새 숫자를 뽑으면 광석이 떨리고 차가 어디로 가야 할지 알기 힘들어요.',
      'reset에서 한 번 부르는 layout이 새 목록을 만들고 두 번째 값만 바꿔요. 280~380으로 제한하면 양쪽 광석과 겹치지 않아요.',
    ],
    task: 'layout에서 새 목록을 받아 2번의 위치를 280~380 사이로 바꾸고 그 목록을 돌려주세요.',
    hint: 'local list = newSamples()는 함수가 돌려준 테이블에 이름을 붙여요. list[2]를 바꾼 뒤 같은 list를 돌려줘야 해요.',
    fn: 'layout',
    initial: 'return newSamples()',
    code: 'local list = newSamples()\nlist[2] = math.random(280, 380)\nreturn list',
    check: '여러 판을 비교해 보세요. 가운데 광석만 달라지나요? 우연히 같은 위치가 다시 나올 수도 있어요.',
  },
  {
    title: '도형으로 목표를 표시해요',
    concept:
      'love.graphics를 짧은 이름 g에 담아도 같은 그리기 기능을 쓸 수 있어요. circle은 그릴 방식, 중심의 가로와 세로 좌표, 반지름 순으로 받아요.',
    why: [
      '색을 원래대로 돌려놓는 이유는 뭘까요?',
      'setColor로 고른 색은 다음 그리기 명령에도 남아요. 색을 바꾼 뒤 흰색으로 되돌리면 그 뒤 그림을 원래 색으로 그릴 수 있어요.',
      '원은 차보다 먼저 그려져요. 목표와 내 위치가 같으면 차가 일부를 덮으므로 멀리 눌러 먼저 확인하세요.',
    ],
    task: 'mark에서 목표 깃발 주변에 금빛 원을 그리세요. "line"과 "fill"의 차이도 비교하세요.',
    hint: '중심 높이는 222, 반지름은 24예요. 함수 괄호 안에서 현재 필요한 값이 분홍색으로 표시돼요.',
    fn: 'mark',
    initial: 'return',
    code: 'local g = love.graphics\ng.setColor(1, 0.8, 0.3)\ng.circle("line", target, 222, 24)\ng.setColor(1, 1, 1)',
    check: '새 목표를 누르면 원이 차보다 먼저 옮겨지고 다른 그림은 원래 색으로 보이나요?',
  },
  {
    title: '점과 콜론을 구분해요',
    concept:
      '점은 테이블에 담긴 값을 꺼내요. 콜론으로 메서드를 부르면 앞의 객체도 첫 번째 값으로 자동 전달돼요. 메서드는 특정 객체의 정보를 사용하는 함수예요.',
    why: [
      '글자 수 대신 왜 너비를 구할까요?',
      '한글, 숫자, 공백은 폭이 달라요. font:getWidth(text)는 지금 글꼴로 그릴 때 실제로 필요한 픽셀 수를 알려줘요. font.getWidth(font, text)와 같아요.',
      '글자의 너비가 100이면 가로 640에서 540이 남아요. 양쪽에 270씩 남기면 가운데에 놓여요.',
    ],
    task: 'caption에서 글꼴과 제목을 준비하고 제목의 너비를 재서 가로 가운데에 그리세요. 다른 제목도 시험하세요.',
    hint: 'getFont는 모듈에서 점으로 부르고 getWidth는 돌려받은 글꼴에서 콜론으로 불러요. /는 나눗셈이에요.',
    fn: 'caption',
    initial: 'return',
    code: 'local g = love.graphics\nlocal font = g.getFont()\nlocal text = "달 기지 탐사"\nlocal w = font:getWidth(text)\ng.print(text, (640 - w) / 2, 60)',
    check: '제목을 더 길게 써도 화면 가운데에 놓이나요?',
  },
  {
    title: '다른 파일의 규칙을 읽어요',
    concept:
      '모듈은 다른 파일에서 불러와 쓸 수 있는 코드예요. require("rules")가 rules.lua를 실행해 돌려받은 테이블을 기억하고 다음 호출에도 사용해요.',
    why: [
      '파일이 달라도 어떻게 점수를 알까요?',
      'rules.lua의 return { value = 10 }은 한 필드가 있는 테이블을 돌려줘요. reward에서 그 테이블을 rule이라고 부르면 rule.value가 10이에요.',
      'station.lua도 끝에서 station을 돌려줘요. value 대신 그림을 그리는 함수들이 들어 있어요. 폴더 안이라면 require("game.rules")가 game/rules.lua를 찾아요.',
    ],
    task: '파일에서 rules.lua를 읽고 수업으로 돌아와 main.lua의 reward를 고치세요. 광석 하나가 몇 점이 될지 예상해 보세요.',
    hint: '모듈 이름에는 .lua를 붙이지 않아요. 코드에 넣기를 누르면 main.lua로 돌아가 reward 안을 바꿔요.',
    fn: 'reward',
    initial: 'return 1',
    code: 'local rule = require("rules")\nreturn rule.value',
    check: '광석 하나를 얻으면 10점, 세 개를 모두 얻으면 30점인가요?',
  },
  {
    title: '콘솔에서 값이 바뀐 순간을 찾아요',
    concept:
      '디버깅은 예상과 실제 결과가 달라진 지점을 찾는 일이에요. print는 콘솔에 기록을 남기고 love.graphics.print는 게임 화면에 글자를 그려요.',
    why: [
      '한 화면마다 출력하지 않는 이유는 뭘까요?',
      'love.update는 한 초에 여러 번 불려요. 매번 출력하면 정작 필요한 기록이 금세 묻혀요. 아래쪽 if score ~= before then 안에서 점수가 달라진 순간만 report를 불러요.',
      '첫 광석을 모은 뒤 점수 10과 남은 수 2가 함께 찍혀야 해요. 두 숫자가 어긋나면 collect에서 삭제와 득점 순서를 확인하세요.',
    ],
    task: 'report에서 점수와 남은 개수를 한 줄로 출력하세요. 보기에서 콘솔을 켜고 광석 세 개를 모아 기록을 읽으세요.',
    hint: 'print는 쉼표로 나눠 여러 값을 받을 수 있어요. 오류가 나오면 콘솔의 파일 이름과 줄 번호를 보고, 한 번에 한 가지씩 고친 뒤 다시 실행하세요.',
    fn: 'report',
    initial: 'return',
    code: 'print("점수", score, "남은 수", #samples)',
    check: '점수와 남은 수가 차례대로 10과 2, 20과 1, 30과 0으로 기록되나요?',
  },
  {
    title: '숫자를 글자로 바꿔 저장해요',
    concept:
      '변수는 실행을 끝내면 사라지지만 파일은 남아요. tostring은 숫자를 글자로 바꿔요. love.filesystem.write는 지정한 파일의 내용을 새로 써요.',
    why: [
      '새 판과 다시 실행은 어떻게 다를까요?',
      'reset은 score만 0으로 돌리고 best는 건드리지 않아요. 게임을 다시 실행하면 love.load가 불려 best를 새로 정해요.',
      '30이 최고점이면 그보다 낮은 10으로 파일을 덮어쓰지 않아요. 웹에서는 이 프로젝트의 브라우저 저장소에, 내려받은 게임에서는 LÖVE 저장 폴더에 써요. 두 저장소는 별개예요.',
    ],
    task: 'record에서 최고점을 깼을 때만 best를 바꾸고 moon.txt에 저장하세요. 한 판을 끝낸 뒤 새 판을 시작하세요.',
    hint: 'write의 첫 값은 파일 이름, 두 번째는 저장할 내용이에요. 아직 읽는 코드는 없어서 실행 버튼으로 다시 켜면 표시되는 최고점은 0이에요.',
    fn: 'record',
    initial: 'return',
    code: 'if score > best then\n  best = score\n  love.filesystem.write("moon.txt", tostring(best))\nend',
    check: '한 판을 끝내고 화면을 누르면 점수는 0이고 최고는 30으로 남아 있나요?',
  },
  {
    title: '다시 시작해도 최고점을 복원해요',
    concept:
      '파일 읽기는 내용과 크기를 함께 돌려줄 수 있어요. 여러 변수를 쉼표로 나열하면 순서대로 받아요. tonumber는 글자를 숫자로 바꾸고 바꿀 수 없으면 nil을 돌려줘요.',
    why: [
      '처음 실행해서 아직 파일이 없으면 어떡할까요?',
      'getInfo가 nil이면 not이 참이 되어 바로 0을 돌려줘요. 파일이 있으면 text에 내용이, size에는 읽은 바이트 수가 들어와요.',
      '내용이 "30"이면 tonumber(text)가 숫자 30을 돌려줘요. 숫자로 바꿀 수 없는 내용이면 nil or 0에서 0을 골라요. 숫자 0 자체도 Lua에서는 참이에요.',
    ],
    task: 'loadBest에서 파일을 확인한 뒤 내용을 숫자로 바꿔 돌려주세요. 정지하고 다시 실행해서 첫 광석을 줍기 전의 최고점을 확인하세요.',
    hint: 'read가 돌려준 두 값을 먼저 나눠 받아요. 크기는 이번 계산에 필요 없어요. 파일이 없었다면 한 판을 끝내고 다시 실행해 보세요.',
    fn: 'loadBest',
    initial: 'return 0',
    code: 'if not love.filesystem.getInfo("moon.txt") then\n  return 0\nend\nlocal text, size = love.filesystem.read("moon.txt")\nreturn tonumber(text) or 0',
    check: '처음 위치에서 점수는 0이고 이전에 저장한 최고점이 표시되나요?',
  },
]
