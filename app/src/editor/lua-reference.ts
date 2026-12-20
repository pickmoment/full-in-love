// Lua 5.1 constructs shared by the editor, signature hints and the reference panel.
export type LuaTopic = {
  group: string
  title: string
  syntax: string
  text: string
  example: string
  url: string
  variants?: string[]
}

export const luaReference: Record<string, LuaTopic> = Object.create(null)
const manual = 'https://www.lua.org/manual/5.1/manual.html#'
function topic(
  group: string,
  section: string,
  key: string,
  title: string,
  syntax: string,
  text: string,
  example: string,
) {
  luaReference[key] = { group, title, syntax, text, example, url: manual + section }
}
const branch =
  'local hp = 2\nif hp <= 0 then\n  print("게임 종료")\nelseif hp == 1 then\n  print("위험")\nelse\n  print("안전")\nend'
const count = 'for i = 1, 3 do\n  print("라운드", i)\nend'
const each = 'local items = {"별", "달"}\nfor i, item in ipairs(items) do\n  print(i, item)\nend'
const find =
  'local scores = {10, 42, 15}\nfor i, score in ipairs(scores) do\n  if score >= 40 then\n    print(i)\n    break\n  end\nend'
const fn = 'local function damage(hp, hit)\n  return math.max(0, hp - hit)\nend\nprint(damage(3, 1))'
const logic = 'local paused, hp = false, 3\nif not paused and hp > 0 then\n  print("이동 가능")\nend'
const compare = 'local score = 10\nif score == 10 then\n  print("목표 달성")\nend'
const table = 'local player = {x = 20, hp = 3}\nplayer.x = player.x + 5\nprint(player["hp"])'
topic(
  '조건과 분기',
  '2.4.4',
  'if',
  '조건문',
  'if 조건 then … end',
  '조건이 참이면 then 뒤를 실행해요. 여러 갈래 중 처음으로 참인 갈래 하나만 실행합니다.',
  branch,
)
topic(
  '조건과 분기',
  '2.4.4',
  'then',
  '조건의 본문',
  'if 조건 then … end',
  'if나 elseif의 조건이 끝나고 실행할 코드가 시작되는 자리예요.',
  branch,
)
topic(
  '조건과 분기',
  '2.4.4',
  'elseif',
  '다른 조건',
  'elseif 조건 then …',
  '앞 조건이 모두 거짓일 때 다음 조건을 검사해요. elseif는 한 단어이고 마지막 end를 함께 씁니다.',
  branch,
)
topic(
  '조건과 분기',
  '2.4.4',
  'else',
  '나머지 경우',
  'else … end',
  '앞의 모든 조건이 거짓일 때 한 번 실행해요. else 뒤에는 조건이나 then을 붙이지 않아요.',
  branch,
)
topic(
  '반복',
  '2.4.5',
  'for',
  '횟수·목록 반복',
  'for i = 시작, 끝, 간격 do … end',
  '간격을 생략하면 1씩 증가해요. 끝값도 범위에 포함해요. 목록은 for … in ipairs(목록) do로 순회할 수 있어요.',
  count + '\n\n' + each,
)
topic(
  '반복',
  '2.4.5',
  'in',
  '목록 순회',
  'for 키, 값 in 반복자 do … end',
  'ipairs는 순서대로 번호와 값을, pairs는 순서와 관계없이 키와 값을 꺼내요.',
  each,
)
topic(
  '반복',
  '2.4.4',
  'while',
  '먼저 검사하는 반복',
  'while 조건 do … end',
  '시작 전에 조건을 검사해요. 반복할 때 조건을 바꾸지 않으면 게임이 멈출 수 있어요. 프레임마다 하는 일은 love.update에 두세요.',
  'local fuel = 3\nwhile fuel > 0 do\n  print(fuel)\n  fuel = fuel - 1\nend',
)
topic(
  '반복',
  '2.4.4',
  'repeat',
  '먼저 실행하는 반복',
  'repeat … until 조건',
  '본문을 적어도 한 번 실행하고 조건이 참이 되면 멈춰요. 끝에 end를 붙이지 않아요.',
  'local turn = 0\nrepeat\n  turn = turn + 1\nuntil turn >= 3',
)
topic(
  '반복',
  '2.4.4',
  'until',
  '반복 종료 조건',
  'repeat … until 조건',
  'repeat 본문 뒤에서 끝낼 조건을 검사합니다. while과 달리 참이면 종료해요.',
  luaReference.repeat.example,
)
topic(
  '반복',
  '2.4.4',
  'break',
  '반복 중단',
  'break',
  '가장 안쪽의 반복문을 즉시 끝내요. Lua 5.1에서는 현재 블록의 마지막 문장으로 씁니다.',
  find,
)
topic(
  '선언과 블록',
  '2.4.7',
  'local',
  '지역 변수',
  'local 이름 = 값',
  '선언한 곳부터 현재 블록 끝까지 쓰는 변수예요. 값을 생략하면 nil이에요. 변수 이름 앞에 붙여 다른 코드와 이름이 겹치지 않게 해요.',
  'local score = 0\nscore = score + 10\nprint(score)',
)
topic(
  '선언과 블록',
  '2.5.9',
  'function',
  '함수 정의',
  'local function 이름(매개변수) … end',
  '여러 번 쓸 동작에 이름을 붙여요. 괄호 안에서 입력값을 받고 return으로 결과를 돌려줍니다. LÖVE 콜백은 function love.draw()처럼 선언해요.',
  fn,
)
topic(
  '선언과 블록',
  '2.4.4',
  'return',
  '결과 돌려주기',
  'return 값1, 값2',
  '현재 함수를 끝내고 호출한 곳으로 돌아가요. 값은 생략하거나 쉼표로 여러 개 보낼 수 있어요.',
  fn,
)
topic(
  '선언과 블록',
  '2.4.2',
  'do',
  '코드 블록',
  'do … end',
  'for와 while에서는 본문을 시작해요. 단독으로 쓰면 블록 안에서만 보이는 지역 변수를 만들 수 있어요.',
  count,
)
topic(
  '선언과 블록',
  '2.4.2',
  'end',
  '블록 닫기',
  'if … then … end',
  'if, function, for, while, do를 하나씩 닫아요. 들여쓰기를 시작 줄과 맞추면 범위를 알기 쉬워요. repeat는 until로 닫습니다.',
  fn,
)
topic(
  '값과 논리',
  '2.2',
  'nil',
  '값 없음',
  'nil',
  '값이 없음을 나타내요. 테이블의 키에 nil을 넣으면 해당 항목이 사라집니다. 숫자 0과 빈 문자열은 참으로 취급해요.',
  'local target = nil\nif target == nil then print("대상 없음") end',
)
for (const key of ['true', 'false'])
  topic(
    '값과 논리',
    '2.2',
    key,
    key === 'true' ? '참' : '거짓',
    key,
    '조건을 나타내는 불리언 값이에요. Lua에서는 false와 nil만 거짓이고 0도 참이에요.',
    logic,
  )
topic(
  '값과 논리',
  '2.5.3',
  'and',
  '모두 만족',
  'a and b',
  'a가 거짓이면 a를, 참이면 b를 반환해요. 첫 조건을 통과해야 두 번째를 검사해요.',
  logic,
)
topic(
  '값과 논리',
  '2.5.3',
  'or',
  '하나라도 만족',
  'a or b',
  'a가 참이면 a를, 그렇지 않으면 b를 반환해요. 값이 nil이나 false일 때 기본값을 줄 수 있어요.',
  'local lives = tonumber("3") or 1\nprint(lives)',
)
topic(
  '값과 논리',
  '2.5.3',
  'not',
  '참과 거짓 뒤집기',
  'not 값',
  '값이 false나 nil일 때 true가 돼요. 일시정지를 켜고 끌 때 쓸 수 있어요.',
  'local paused = false\npaused = not paused',
)
topic(
  '연산과 테이블',
  '2.4.3',
  '=',
  '값 넣기',
  '변수 = 값',
  '오른쪽을 계산해 왼쪽에 저장해요. 같은지 비교할 때는 등호 두 개(==)를 써요.',
  compare,
)
for (const [key, title] of [
  ['==', '같다'],
  ['~=', '다르다'],
  ['<', '작다'],
  ['>', '크다'],
  ['<=', '작거나 같다'],
  ['>=', '크거나 같다'],
]) {
  topic(
    '연산과 테이블',
    '2.5.2',
    key,
    title,
    'a ' + key + ' b',
    '두 값을 비교해 true 또는 false를 얻어요. 다름은 ~=로 표현해요. 숫자 1과 문자열 "1"은 다른 값이에요.',
    compare.replace('==', key).replace('목표 달성', '조건 충족'),
  )
}
for (const [key, title] of [
  ['+', '더하기'],
  ['-', '빼기'],
  ['*', '곱하기'],
  ['/', '나누기'],
  ['%', '나머지'],
  ['^', '거듭제곱'],
]) {
  topic(
    '연산과 테이블',
    '2.5.1',
    key,
    title,
    'a ' + key + ' b',
    key === '%'
      ? '나눈 뒤 남는 값을 구해요. 번호를 처음으로 되돌릴 때 유용해요.'
      : '숫자 두 개를 계산해요. 괄호로 먼저 계산할 부분을 묶을 수 있어요.',
    key === '%'
      ? 'local frame = 4\nframe = frame % 4 + 1\nprint(frame)'
      : 'local value = 10 ' + key + ' 2\nprint(value)',
  )
}
topic(
  '연산과 테이블',
  '2.5.4',
  '..',
  '글자 잇기',
  '글자 .. 값',
  '문자열이나 숫자를 이어 붙여요. 숫자 바로 뒤에는 공백을 두고 ..을 적으세요.',
  'local score = 30\nprint("점수 " .. score)',
)
topic(
  '연산과 테이블',
  '2.5.5',
  '#',
  '길이 구하기',
  '#목록',
  '빈칸 없이 1부터 이어진 목록의 길이를 구해요. 문자열에서는 글자 수가 아닌 바이트 수를 돌려줘요.',
  'local lives = {1, 2, 3}\nprint(#lives)',
)
topic(
  '연산과 테이블',
  '2.5.7',
  '{}',
  '테이블 만들기',
  '{키 = 값, …}',
  '위치와 체력처럼 관련 있는 값을 한곳에 담아요. 키를 생략한 목록은 1부터 시작해요.',
  table,
)
topic(
  '연산과 테이블',
  '2.3',
  '[]',
  '항목 읽기·쓰기',
  '목록[번호]',
  '대괄호 안에는 키나 위치를 넣어요. player["hp"]와 player.hp는 같은 값을 가리켜요.',
  table,
)
topic(
  '연산과 테이블',
  '2.5.8',
  ':',
  '메서드 호출',
  '객체:함수(값)',
  '객체 자신을 첫 인자로 전달해요. 예를 들어 hero:move(5)는 hero.move(hero, 5)와 같아요.',
  'local hero = {x = 0}\nfunction hero:move(dx)\n  self.x = self.x + dx\nend\nhero:move(5)',
)
topic(
  '선언과 블록',
  '2.5.9',
  '...',
  '가변 인자',
  'function 이름(...) … end',
  '개수가 정해지지 않은 인자를 받아 그대로 넘기거나 테이블에 담아요.',
  'local function log(...)\n  print("게임", ...)\nend\nlog(1, 2)',
)

function builtin(key: string, args: string | string[], title: string, text: string, example: string) {
  const variants = typeof args === 'string' ? [args] : args
  topic('Lua 기본 함수', 'pdf-' + key, key, title, key + '(' + variants[0] + ')', text, example)
  luaReference[key].variants = variants
}
builtin(
  'print',
  '...',
  '콘솔 출력',
  '값을 콘솔에 출력해요. 화면에 그릴 때는 love.graphics.print를 써요.',
  'local score = 10\nprint("점수", score)',
)
builtin(
  'require',
  'module',
  '모듈 불러오기',
  'Lua 파일을 실행한 결과를 가져와요. 경로에서 .lua를 빼고 폴더는 점으로 구분해요.',
  'local rules = require("rules")',
)
builtin(
  'tostring',
  'value',
  '문자열로 변환',
  '숫자나 불리언 등을 표시할 수 있는 문자열로 바꿔요.',
  'print("준비 " .. tostring(true))',
)
builtin(
  'tonumber',
  'value, base',
  '숫자로 변환',
  '문자열을 숫자로 바꿔요. 실패하면 nil을 반환해요. 진법은 생략할 수 있어요.',
  'local score = tonumber("120") or 0',
)
builtin('type', 'value', '자료형 확인', '값의 종류를 문자열로 반환해요.', 'print(type({}))')
builtin(
  'pairs',
  'table',
  '모든 키와 값 순회',
  '테이블의 모든 항목을 순서 보장 없이 꺼내요.',
  'for key, value in pairs({hp = 3, x = 10}) do\n  print(key, value)\nend',
)
builtin('ipairs', 'table', '목록 순회', '번호 1부터 순서대로 읽고 첫 nil에서 멈춰요.', each)
builtin(
  'assert',
  'value, message',
  '조건 확인',
  '값이 거짓이면 메시지와 함께 오류를 내요. 참이면 받은 값을 돌려줘요.',
  'local hp = 3\nassert(hp >= 0, "잘못된 체력")',
)
builtin(
  'pcall',
  'fn, ...',
  '오류 처리',
  '함수를 호출하고 성공 여부와 결과 또는 오류 메시지를 돌려줘요.',
  'local ok, value = pcall(tonumber, "12")\nprint(ok, value)',
)
builtin(
  'unpack',
  'list, first, last',
  '목록 풀기',
  '목록의 여러 항목을 각각의 값으로 돌려줘요. 시작과 끝 번호는 생략할 수 있어요.',
  'local x, y = unpack({10, 20})',
)
for (const [name, title, text, x] of [
  ['ceil', '올림', '값 이상의 가장 작은 정수를 구해요.', '1.2'],
  ['floor', '내림', '값 이하의 가장 큰 정수를 구해요.', '3.8'],
  ['abs', '절댓값', '부호를 제외한 크기를 구해요. 두 위치의 차이를 비교할 때 유용해요.', '20 - 35'],
  ['sqrt', '제곱근', '거리 계산 등에 쓰는 제곱근을 구해요.', '3^2 + 4^2'],
  ['sin', '사인', '라디안 각도에 따라 -1과 1 사이를 오가는 값이에요.', 'math.pi / 2'],
  ['cos', '코사인', '라디안 각도에 따라 -1과 1 사이를 오가는 값이에요.', '0'],
  ['rad', '라디안 변환', '도 단위 각도를 라디안으로 바꿔요.', '90'],
  ['deg', '각도 변환', '라디안을 도 단위로 바꿔요.', 'math.pi'],
  ['max', '최댓값', '가장 큰 수를 돌려줘요. 체력이 0 아래로 내려가지 않게 할 수 있어요.', '0, 3 - 5'],
  ['min', '최솟값', '가장 작은 수를 돌려줘요. 속도의 상한을 정할 수 있어요.', '300, 250 + 80'],
])
  builtin(
    'math.' + name,
    ['min', 'max'].includes(name) ? 'x, ...' : ['sin', 'cos'].includes(name) ? 'angle' : 'x',
    title,
    text,
    'print(math.' + name + '(' + x + '))',
  )
builtin(
  'math.random',
  ['', 'max', 'min, max'],
  '난수',
  '인자가 없으면 0 이상 1 미만의 수를, 두 정수를 주면 양 끝을 포함한 무작위 정수를 뽑아요.',
  'local dice = math.random(1, 6)',
)
topic(
  '연산과 테이블',
  'pdf-math.pi',
  'math.pi',
  '원주율',
  'math.pi',
  '원의 한 바퀴는 2 × π 라디안이에요.',
  'local angle = math.pi / 2',
)
builtin(
  'string.format',
  'format, ...',
  '문자열 서식',
  '%d는 정수, %.1f는 소수 한 자리, %s는 문자열을 넣어요.',
  'print(string.format("남은 시간 %.1f초", 2.56))',
)
builtin(
  'string.sub',
  'text, first, last',
  '문자열 일부',
  '시작과 끝 위치 사이를 바이트 단위로 잘라요. 끝은 생략할 수 있어요.',
  'print(string.sub("level01", 6))',
)
builtin(
  'string.find',
  'text, pattern, start, plain',
  '위치 찾기',
  '찾은 부분의 시작과 끝 위치를 돌려줘요. 없으면 nil이에요.',
  'print(string.find("stage-3", "3"))',
)
builtin(
  'string.match',
  'text, pattern, start',
  '패턴 찾기',
  '패턴과 처음 일치한 부분을 돌려줘요.',
  'print(string.match("stage-3", "%d+"))',
)
builtin(
  'string.gsub',
  'text, pattern, replacement, limit',
  '문자열 치환',
  '패턴에 맞는 부분을 바꾼 새 문자열과 바뀐 횟수를 돌려줘요.',
  'print(string.gsub("a_b", "_", " "))',
)
builtin(
  'table.insert',
  ['table, value', 'table, position, value'],
  '목록에 추가',
  '위치를 생략하면 맨 뒤에 값을 추가해요.',
  'local items = {}\ntable.insert(items, "별")',
)
builtin(
  'table.remove',
  'table, position',
  '목록에서 제거',
  '해당 번호의 값을 꺼내고 뒤의 항목을 당겨요. 위치를 생략하면 마지막 값을 꺼내요.',
  'local items = {"별", "달"}\nlocal first = table.remove(items, 1)',
)
builtin(
  'table.concat',
  'table, separator, first, last',
  '목록 이어 붙이기',
  '목록의 문자열을 구분자로 연결해요.',
  'print(table.concat({"A", "B"}, " / "))',
)
builtin(
  'table.sort',
  'table, compare',
  '목록 정렬',
  '원래 목록의 순서를 바꿔요. 비교 함수를 생략하면 오름차순이 돼요.',
  'local scores = {5, 9, 1}\ntable.sort(scores)',
)
