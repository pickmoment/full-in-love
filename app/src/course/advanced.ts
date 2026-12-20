import { scenePath, type AdvancedId, type PracticeId } from '../project/model.ts'
import { orbit } from './orbit.ts'
import { solo } from './solo.ts'
import { academy } from './academy/index.ts'

export type Exercise = {
  title: string
  why: [question: string, explanation: string, example: string, ...string[]]
  concept: string
  task: string
  challengeTask?: string
  hint: string
  check: string
  fn?: string
  initial?: string
  code?: string
  resource?: string
}

type Curriculum = {
  title: string
  topic: string
  controls: string
  challenge: string
  lessons: Exercise[]
}

export const advanced: Record<AdvancedId, Curriculum> = {
  survival: {
    title: '슬라임의 생존기',
    topic: '게임 규칙과 난이도',
    controls: '좌우 방향키·터치로 이동 · 종료 후 Space 또는 터치로 새 판',
    challenge: '목숨이 하나 남았을 때만 황금 보석이 목숨을 회복하게 해 보세요.',
    lessons: [
      {
        title: '세 번 놓치면 한 판 끝',
        why: [
          '목숨은 언제 하나씩 줄어들까요?',
          '보석이 바닥에 도착하면 land가 받은 것과 놓친 것을 구분해요. 보석을 놓친 순간에만 miss가 한 번 불려요.',
          '현재 miss의 return은 아무 일도 하지 않고 함수를 끝내요. 이 줄을 바꾸면 목숨이 3에서 2로 줄고 이전에 쌓은 연속 횟수도 사라져요.',
        ],
        concept: '보석비의 슬라임에게 목숨 세 개가 생겼어요. over는 목숨이 0이 되면 이동과 낙하를 멈춰요.',
        task: 'miss 안에서 목숨을 하나 줄이고 연속 횟수를 0으로 돌리세요. 왼쪽으로 움직여 첫 보석을 놓쳐 보세요.',
        hint: 'miss의 return을 지우고 lives와 combo를 바꾸세요. 새 판의 목숨을 3으로 채우는 일은 reset이 맡아요.',
        fn: 'miss',
        initial: 'return',
        code: 'lives = lives - 1\ncombo = 0',
        check: '보석을 세 번 놓치면 멈추고, 화면을 누르면 목숨이 3으로 돌아오나요?',
      },
      {
        title: '빨간 폭탄은 피해요',
        why: [
          '폭탄을 피했을 때도 벌칙을 받을까요?',
          'land는 보석을 놓치면 miss를, 폭탄을 받으면 bomb을 불러요. 폭탄을 피하면 어느 쪽도 부르지 않아요.',
          '두 벌칙이 같으니 bomb 안에서 miss()를 호출해요. 나중에 목숨 규칙이 바뀌어도 한 곳만 고치면 돼요.',
        ],
        concept: '네 번째마다 빨간 폭탄이 떨어져요. land는 폭탄을 받았을 때만 bomb을 불러요.',
        task: '폭탄에 닿으면 bomb에서 앞서 만든 miss를 불러 보세요. 피했을 때는 연속 횟수도 그대로 남겨요.',
        hint: '함수 이름 뒤에 괄호를 붙여야 그 안의 명령이 실행돼요. 목숨을 줄이는 줄까지 다시 쓰면 두 번 깎여요.',
        fn: 'bomb',
        initial: 'return',
        code: 'miss()',
        check: '폭탄을 피하면 안전하고 닿으면 점수 변화 없이 목숨만 줄어드나요?',
      },
      {
        title: '황금 보석에 보너스를 줘요',
        why: [
          '점수는 어디에서 더해질까요?',
          '보석을 받으면 land 안에서 score = score + streak(reward())가 실행돼요. 괄호 안쪽의 reward()가 먼저 보석의 값을 정해요.',
          '황금 보석이면 3을 돌려주고 함수가 끝나요. 일반 보석만 마지막 줄까지 와서 1을 받아요. 실제 덧셈은 land가 맡아요.',
        ],
        concept: 'return은 계산한 값을 호출한 곳에 돌려줘요. 금빛 테두리가 있는 보석의 kind는 "gold"예요.',
        task: 'kind가 "gold"면 3점, 그 외에는 1점을 돌려주세요. 실제 점수 score는 land가 바꾸니 reward에서는 보상만 정하세요.',
        hint: '특별한 경우에 먼저 값을 돌려주면 나머지는 마지막 줄에서 처리할 수 있어요.',
        fn: 'reward',
        initial: 'return 1',
        code: 'if kind == "gold" then return 3 end\nreturn 1',
        check: '첫 세 보석을 모두 받으면 1점, 2점, 5점이 되나요?',
      },
      {
        title: '연속 획득에 보상해요',
        why: [
          '세 번째 보석에서 왜 7점이 될까요?',
          '첫 두 보석으로 2점을 얻어요. 세 번째 황금 보석은 reward에서 받은 3점에 연속 보너스 2점을 합쳐 5점이에요.',
          'combo를 먼저 3으로 올려야 이번 보석에 보너스가 붙어요. 그 뒤 2 + 5가 되어 화면에 7점이 보여요.',
        ],
        concept:
          'reward가 정한 점수가 streak의 points로 들어와요. 연속 횟수를 따로 기억하면 보상을 더할 수 있어요.',
        task: 'streak에서 보석을 받을 때마다 combo를 1 올리세요. 세 번째마다 points에 2를 더해 돌려주고, 그 외에는 points를 그대로 돌려주세요.',
        hint: '%는 나머지를 구해요. combo % 3이 0이면 세 번째, 여섯 번째, 아홉 번째예요.',
        fn: 'streak',
        initial: 'return points',
        code: 'combo = combo + 1\nif combo % 3 == 0 then return points + 2 end\nreturn points',
        check: '첫 세 보석으로 7점을 얻고, 놓치면 연속 횟수가 0이 되나요?',
      },
      {
        title: '30초 동안 점점 빠르게',
        why: [
          '속도에 왜 dt를 또 곱할까요?',
          '앞에서는 속도에 시간을 곱해 이동 거리를 구했어요. 이번에는 1초에 얼마나 더 빨라지는지 정하고 시간만큼 속도를 올려요.',
          '초당 8씩 올리고 상한을 340으로 정했다고 해 볼게요. 첫 1초 동안 속도는 150에서 158로 올라요. 나중에 계산값이 342가 돼도 실제 속도는 340에서 멈춰요.',
        ],
        concept: 'tick은 매 화면마다 지난 시간 dt를 받아요. 남은 시간을 줄이고 속도에는 상한을 정해요.',
        task: 'seconds에서 dt를 빼세요. 속도는 초당 4~12씩 올리고 상한은 240~360 사이에서 정하세요. 예를 들어 4와 260, 12와 340으로 각각 한 판을 한 뒤 끝까지 조작할 수 있는 값을 고르세요.',
        hint: 'math.min은 둘 중 작은 값만 돌려줘요. 남은 시간이 0이 되면 over가 참이 돼요.',
        fn: 'tick',
        initial: 'return',
        code: 'seconds = seconds - dt\nspeed = math.min(340, speed + 8 * dt)',
        check: '시간이 줄면서 빨라지고, 목숨이 남아도 시간이 끝나면 멈추나요?',
      },
      {
        title: '최고 기록을 남겨요',
        why: [
          'best.txt는 언제 읽고 쓸까요?',
          '첫 실행에는 파일이 없어요. love.load에 준비된 love.filesystem.getInfo("best.txt")가 nil을 돌려주면 읽기를 건너뛰고 최고점 0으로 시작해요.',
          '보석을 받으면 land가 점수를 더하고 record()를 불러요. 최고 2점에서 7점을 얻었다면 best를 7로 바꾸고 tostring으로 만든 글자 "7"을 write로 저장해요.',
          '다시 실행하면 love.filesystem.read가 "7"을 읽고 tonumber가 숫자 7로 바꿔요. 새 판의 점수는 0이어도 최고점은 7이에요.',
          '웹에서는 이 브라우저의 프로젝트별 저장소에, 내려받은 게임에서는 컴퓨터의 LÖVE 저장 폴더에 기록해요. 두 곳의 최고점은 따로 쌓여요.',
        ],
        concept:
          '새 판에서는 점수가 0이 돼도 최고점 best는 남아요. 게임을 껐다가 다시 켰을 때도 기억하려면 최고점이 바뀐 순간에 파일에 적어 둬야 해요.',
        task: '기본기 2부의 저장 규칙을 떠올려 먼저 직접 작성하세요. 읽기는 love.load에 준비돼 있어요. record에서 최고점을 갱신할 때만 best.txt에 쓰세요. 새 기록과 더 낮은 점수 두 경우를 검사해요.',
        hint: '먼저 best에 새 점수를 넣어요. love.filesystem.write의 첫 번째 인자는 파일 이름이고 두 번째는 저장할 내용이에요. tostring(best)로 숫자를 글자로 바꿔요.',
        fn: 'record',
        initial: 'return',
        code: 'if score > best then\n  best = score\n  love.filesystem.write("best.txt", tostring(best))\nend',
        check:
          '가운데에서 첫 보석을 받아 오른쪽 위 최고점을 보세요. 정지 후 다시 실행하면 첫 보석이 떨어지기 전에도 최고점이 남아 있나요?',
      },
    ],
  },
  forest: {
    title: '별빛 숲의 모험',
    topic: '장면 배치와 탐험',
    controls: '방향키 또는 누른 곳으로 이동 · 호수에서 눌러 다시 걷기',
    challenge: '별을 하나 더 놓고 호수에 가려면 몇 개가 필요할지 직접 정하세요.',
    lessons: [
      {
        title: '숲에 주인공을 배치해요',
        why: [
          '장면을 옮긴 뒤 왜 숫자도 바꿀까요?',
          '장면 편집기는 배치를 고르는 곳이에요. 실행할 때 love.load는 start()가 돌려준 두 숫자를 x와 y에 차례로 넣어요.',
          '복사한 값이 120, 230이면 return 뒤의 숫자 두 개만 바꿔요. 그러면 게임이 시작될 때 발이 오른쪽으로 20, 아래로 10픽셀 옮겨져요.',
        ],
        concept: '장면의 배경은 왼쪽 위가 기준이고 캐릭터는 두 발 사이가 기준이에요.',
        task: '장면 배치에서 주인공을 왼쪽 빈터(x 40~160, y 100~300)로 옮기고 좌표를 복사하세요. main.lua의 start에서 100, 220을 복사한 좌표로 바꾸세요.',
        hint: '실행했는데 여전히 같은 곳에서 시작하나요? 장면에서 고른 두 숫자와 start가 돌려주는 두 숫자를 나란히 확인해 보세요.',
        fn: 'start',
        initial: 'return 100, 220',
        resource: scenePath,
        check: '실행했을 때 장면에서 고른 위치에 캐릭터의 발이 놓이나요?',
      },
      {
        title: '네 방향으로 걸어요',
        why: [
          '한 함수로 네 방향을 어떻게 만들까요?',
          'love.update는 move에 가로 좌표와 방향을 한 번, 세로 좌표와 방향을 한 번 넘겨요. 오른쪽과 아래는 1, 반대쪽은 -1이에요.',
          'x가 120이고 왼쪽으로 0.02초 걸으면 120 - 160 × 0.02 = 116.8이에요. 방향이 0이면 그 축의 좌표는 그대로예요.',
        ],
        concept: '가로와 세로에서 같은 이동 공식을 사용할 수 있어요. direction은 -1, 0, 1 중 하나예요.',
        task: 'move에서 현재 위치 pos에 이번에 걸은 거리를 더해 돌려주세요. 초당 160픽셀씩 걷고 direction이 −1이면 반대 방향, 0이면 제자리예요.',
        hint: '한 번에 걷는 거리는 방향 × 속도 × 시간이에요.',
        fn: 'move',
        initial: 'return pos',
        code: 'return pos + direction * 160 * dt',
        check: '방향키와 화면 누르기로 가로와 세로 모두 이동하나요?',
      },
      {
        title: '벽을 통과하지 않게 해요',
        why: [
          '벽 모서리에서는 어떻게 될까요?',
          '발이 (259, 200)에서 (261, 200)으로 가려 하면 다음 위치가 벽 안이라 가로 이동을 막아요.',
          '위쪽 이동은 따로 검사해요. y가 149까지 올라가면 벽 범위를 벗어나므로 이제 오른쪽으로 갈 수 있어요.',
        ],
        concept:
          '다음 발 위치가 벽 안이면 이동을 취소해요. 가로와 세로를 따로 검사하면 벽을 따라 걸을 수 있어요.',
        task: 'blocked에서 px가 260~330이고 py가 150~255이면 참을 돌려주세요.',
        hint: '네 조건이 모두 맞아야 하므로 and로 연결하세요.',
        fn: 'blocked',
        initial: 'return false',
        code: 'return px >= 260 and px <= 330 and py >= 150 and py <= 255',
        check: '왼쪽에서 벽에 부딪히면 멈추고 위로 돌아갈 수 있나요?',
      },
      {
        title: '목록 속 별을 하나씩 주워요',
        why: [
          '별 위에 서 있으면 계속 점수가 오를까요?',
          'ipairs가 별을 하나씩 꺼낼 때 s는 지금 살펴보는 별이에요. 첫 별은 (180, 220)에 있으니 발이 (170, 230)이면 양쪽 차이가 모두 10이에요.',
          '그 별의 s.taken을 true로 바꿔 두면 다음 화면에서는 not s.taken이 거짓이 돼요. 같은 별을 다시 세지 않아요.',
        ],
        concept:
          'stars에는 별마다 좌표가 있어요. ipairs는 목록을 순서대로 방문하고 taken은 주운 별을 표시해요.',
        task: '발과 가로·세로 거리가 각각 20픽셀 이내인 별을 찾으세요. 아직 줍지 않았다면 그 별의 taken을 true로 바꾸고 count를 1 올리세요.',
        hint: '별을 지우지 않고 표시만 남겨 두면 다음 판에 같은 목록을 다시 쓸 수 있어요. 이번 판에서는 표시가 있는 별을 건너뛰세요.',
        fn: 'collect',
        initial: 'return',
        code: 'for _, s in ipairs(stars) do\n  if not s.taken and math.abs(x-s.x) <= 20 and math.abs(y-s.y) <= 20 then\n    s.taken = true\n    count = count + 1\n  end\nend',
        check: '별 위에 계속 서 있어도 한 번에 한 개만 세나요?',
      },
      {
        title: '카메라가 나를 따라와요',
        why: [
          '320이라는 숫자가 왜 두 번 나올까요?',
          '창 너비의 절반이 320이에요. 주인공이 숲의 x = 500에 있다면 카메라를 180만큼 옮겨 화면 가운데인 320에 보이게 해요.',
          '숲 끝까지 갈 수 있는 카메라 거리는 960 − 640 = 320이에요. 여기서 더 옮기면 숲 바깥이 보여요. 두 계산의 값이 우연히 같아요.',
        ],
        concept: '숲은 960픽셀, 창은 640픽셀이에요. 카메라가 오른쪽으로 가면 배경과 별은 왼쪽으로 움직여요.',
        task: '주인공이 화면 가운데에 오도록 x에서 창 너비의 절반인 320을 빼세요. 이 값을 0~320 사이로 제한해 follow에서 돌려주세요.',
        hint: 'math.min으로 오른쪽 끝을 정하고 math.max로 왼쪽 끝을 정해요.',
        fn: 'follow',
        initial: 'return 0',
        code: 'return math.max(0, math.min(320, x - 320))',
        check:
          '오른쪽으로 가면 점수는 제자리에 있고 숲은 스크롤되나요? 스크롤된 상태에서 별 바로 아래를 누르면 발이 별 쪽으로 걸어가나요?',
      },
      {
        title: '포탈을 열고 호수로 가요',
        why: [
          '포탈에 닿기만 하면 될까요?',
          '별을 다 모았는지, 가로 거리가 24 이내인지, 세로 거리가 40 이내인지 함께 확인해요. 중심에 서 있어도 별이 세 개라면 숲에 남아요.',
          '세 조건이 모두 맞아 map이 2가 되면 love.update가 이동을 멈추고 love.draw가 호수를 그려요.',
        ],
        concept: 'map이 2로 바뀌면 숲의 이동을 끝내고 달빛 호수를 그려요.',
        task: '별을 네 개 모으고 발이 포탈 중심 (916, 198)에서 가로 24픽셀, 세로 40픽셀 이내에 있을 때만 map을 2로 바꾸세요.',
        hint: '별을 줍던 조건에서 가로와 세로의 허용 거리를 다르게 바꿔 보세요. 별 개수도 함께 확인해야 해요.',
        fn: 'portal',
        initial: 'return',
        code: 'if count >= 4 and math.abs(x-916) <= 24 and math.abs(y-198) <= 40 then\n  map = 2\nend',
        check: '별이 부족하면 숲에 남고 네 개를 챙겨 가면 호수에 도착하나요?',
      },
    ],
  },
  post: {
    title: '숲속의 작은 우체국',
    topic: '대화와 퀘스트',
    controls: '버튼 또는 1·2로 선택 · 대사 도중 누르면 전부 표시',
    challenge: '결말에서 바로 처음으로 돌아가는 대신, 들고 온 편지를 다음 날 다시 배달할 수 있게 해 보세요.',
    lessons: [
      {
        title: '우체부의 이름을 불러요',
        why: [
          '별이라는 이름은 어디에서 올까요?',
          '우체부와 대화하면 main.lua에서 letter.greet("별이")를 불러요. 이때 괄호 안의 "별이"가 letter.lua의 name으로 들어와요.',
          '인사말에 name을 이어서 돌려주면 main.lua가 대화창에 표시해요. 이름을 바꿔도 같은 문장을 쓸 수 있어요.',
        ],
        concept:
          'main.lua는 화면과 입력을 맡고 require("letter")로 가져온 letter.lua는 이야기 규칙을 맡아요.',
        task: 'letter.lua의 greet에서 name과 인사말을 이어 붙이세요. 실행 후 우체부와 대화하세요.',
        hint: '문자열은 .. 으로 연결해요. name 앞뒤에 원하는 인사말을 따옴표로 감싸 넣어 보세요.',
        fn: 'letter.greet',
        initial: 'return "..."',
        code: 'return "안녕! 나는 " .. name .. ". 편지를 전해 줄래?"',
        check: '첫 대사에 우체부 이름 별이가 들어가나요?',
      },
      {
        title: '한글을 한 글자씩 보여 줘요',
        why: [
          '한글은 왜 중간에서 깨질까요?',
          '“안녕”에서 “안”은 UTF-8로 1~3번째 바이트를 차지하고 “녕”은 4번째에서 시작해요. text:sub는 바이트 단위로 잘라요.',
          '1/16초 뒤 보여 줄 글자는 하나예요. utf8.offset(text, 2)가 알려 준 4에서 1을 빼고 3번째까지 잘라야 “안” 한 글자가 온전히 보여요.',
        ],
        concept:
          '컴퓨터는 글자를 바이트라는 작은 단위로 저장해요. 한글은 한 글자에 여러 바이트를 써요. utf8.offset은 원하는 글자의 첫 바이트가 어디인지 알려 줘요.',
        task: 'reveal에서 대사가 시작된 지 elapsed초가 됐을 때 보일 부분만 돌려주세요. 초당 16글자씩, 처음에는 빈 문자열에서 시작해요.',
        hint: 'elapsed에 16을 곱하고 소수 부분을 버리면 보여 줄 글자 수예요. 다음 글자가 시작하기 직전까지 자르고, 다음 글자가 없으면 문장을 통째로 돌려주세요.',
        fn: 'letter.reveal',
        initial: 'return text',
        code: 'local n = math.floor(elapsed * 16)\nlocal nextByte = utf8.offset(text, n + 1)\nif nextByte then return text:sub(1, nextByte - 1) end\nreturn text',
        check: '한글이 깨지지 않고 나타나며 대사 도중 한 번 누르면 나머지가 모두 보이나요?',
      },
      {
        title: '선택에 따라 대답해요',
        why: [
          '누른 버튼이 어떻게 대사가 될까요?',
          '편지 받기를 누르면 main.lua가 letter.choose(1)을, 오늘은 쉬기를 누르면 letter.choose(2)를 불러요.',
          'choice == 1은 번호가 1인지 묻는 비교예요. 첫 답을 return하면 함수가 끝나므로 두 번째 답까지 실행되지 않아요.',
        ],
        concept: '버튼을 누르면 choose로 선택 번호가 전달돼요. 첫 번째는 수락, 두 번째는 거절이에요.',
        task: 'choice가 1이면 편지를 전할 곳이 호수라고 알려 주세요. 2이면 오늘은 쉬어도 된다는 대사를 돌려주세요.',
        hint: '각각 한 문장으로 써 보세요. 두 번째 선택을 한 사람에게도 다시 찾아올 이유를 남겨 주면 어떨까요?',
        fn: 'letter.choose',
        initial: 'return "대답을 기다리고 있어요."',
        code: 'if choice == 1 then return "호수로 부탁해!" end\nreturn "내일 다시 만나!"',
        check: '두 번 플레이해 서로 다른 답을 확인했나요?',
      },
      {
        title: '가방에 편지를 넣어요',
        why: [
          '함수가 끝나도 편지가 왜 남을까요?',
          '처음에는 bag이 빈 테이블이에요. 편지를 수락하면 main.lua가 이 가방을 그대로 pack에 넘겨요.',
          'bag.mail에 true를 쓰면 화면을 그릴 때 같은 가방에서 값을 읽을 수 있어요. 함수 안에서 bag = {}로 새 가방을 만들면 원래 가방은 비어 있어요.',
        ],
        concept: '함수에 전달된 테이블의 필드를 바꾸면 대화가 끝난 뒤에도 값이 남아요.',
        task: '편지를 받으면 pack에서 bag.mail에 true를 넣으세요.',
        hint: '가방에 다른 물건도 들어 있다고 생각해 보세요. bag을 새로 만들면 그 물건은 어떻게 될까요?',
        fn: 'letter.pack',
        initial: 'return',
        code: 'bag.mail = true',
        check: '수락할 때만 오른쪽 위에 편지 1통이 표시되나요?',
      },
      {
        title: '배달을 마치고 가방을 비워요',
        why: [
          '가방을 비우고도 왜 true를 돌려줄까요?',
          'bag.mail은 지금 편지가 있는지, delivered는 이번에 배달했는지 나타내요. 배달에 성공하면 가방은 비고 배달 기록은 참이 돼요.',
          '편지가 없으면 먼저 false를 돌려줘요. 그러면 같은 편지를 두 번 배달할 수 없어요.',
        ],
        concept: 'deliver는 편지를 사용한 뒤 성공 여부를 알려 줘요. 이 결과가 delivered에 저장돼요.',
        task: 'deliver에서 편지가 없으면 false를 돌려주세요. 편지가 있으면 그 편지만 지우고 true를 돌려주세요. 배달한 가방을 다시 건네도 같은 규칙을 적용하세요.',
        hint: '필드에 nil을 넣으면 테이블에서 사라져요.',
        fn: 'letter.deliver',
        initial: 'return false',
        code: 'if not bag.mail then return false end\nbag.mail = nil\nreturn true',
        check: '호수에서 배달을 마치면 가방이 비고 돌아가기를 선택하면 편지가 남나요?',
      },
      {
        title: '가방과 배달 기록으로 결말을 나눠요',
        why: [
          '배달하지 않은 두 경로를 어떻게 구분할까요?',
          '편지를 전하면 delivered가 true고 가방은 비어요. 편지를 받고 돌아오면 delivered가 false여도 가방 안에 편지가 남아요.',
          '오늘은 쉬기를 선택한 경우는 배달 기록도 편지도 없어요. ending이 배달 여부와 가방을 함께 받으면 세 경로를 구분할 수 있어요.',
        ],
        concept: '최종 상태를 읽으면 지나온 버튼 입력을 모두 저장하지 않아도 이야기를 끝낼 수 있어요.',
        task: 'ending에서 배달한 날, 편지를 들고 돌아온 날, 편지를 받지 않은 날의 결말을 각각 쓰세요. delivered와 bag.mail을 함께 사용하세요.',
        hint: '먼저 delivered로 배달한 날을 골라내세요. 그다음 가방에 편지가 있는지 살펴보세요. 이전 실습이라면 main.lua의 호출과 letter.lua의 함수가 모두 letter.ending(delivered, bag)인지 확인하세요.',
        fn: 'letter.ending',
        initial: 'return "우체국 문을 닫았어요."',
        code: 'if delivered then return "호수에서 답장이 왔어요." end\nif bag and bag.mail then return "내일은 이 편지를 꼭 전해요." end\nreturn "오늘은 쉬었으니 내일 다시 열어요."',
        check:
          '수락 후 배달, 수락 후 돌아가기, 오늘은 쉬기를 각각 끝까지 선택해 보세요. 세 결말이 서로 다르고 새 판의 가방은 비어 있나요?',
      },
    ],
  },
  magic: {
    title: '마법사의 수련장',
    topic: '전투와 시청각 연출',
    controls: 'Space 또는 화면을 눌러 발사 · 성공 후 한 번 더 눌러 새 판',
    challenge: '체력이 한 칸 남으면 적의 움직임과 배경음악 속도가 함께 빨라지게 해 보세요.',
    lessons: [
      {
        title: '움직이는 적에게 마법을 쏴요',
        why: [
          '적과 구슬은 어떻게 다르게 움직일까요?',
          'math.sin의 값이 -1에서 1 사이를 오가므로 490에 그 값의 80배를 더하면 적은 410과 570 사이를 왕복해요.',
          '발사하면 bolt가 nil에서 118로 바뀌어요. 그때부터 오른쪽으로 움직이고, 맞으면 다시 nil이 돼요. 구슬이 있을 때만 더해야 계산할 수 있어요.',
        ],
        concept:
          'bolt는 마법 구슬의 가로 위치예요. 아직 쏘지 않았을 때는 nil이에요. math.sin은 -1과 1 사이를 오가요.',
        task: 'flight에서 time에 따라 적의 가로 위치 enemy가 좌우로 오가게 하세요. 발사한 구슬이 있을 때만 bolt를 오른쪽으로 움직이세요. 이동 거리는 dt에 비례해야 해요.',
        hint: '490을 중심으로 math.sin(time * 2)의 값을 80배 해서 더해 보세요. 구슬은 일정한 속도로 날아가니 속도에 dt만 곱하면 돼요.',
        fn: 'flight',
        initial: 'return',
        code: 'enemy = 490 + 80 * math.sin(time * 2)\nif bolt then bolt = bolt + 510 * dt end',
        check: '구슬을 쏘면 움직이는 적에 닿을 때만 체력이 하나 줄어드나요?',
      },
      {
        title: '맞은 자리에 빛을 터뜨려요',
        why: [
          '빛이 엉뚱한 곳에서 터진다면?',
          '입자가 생기는 위치와 개수는 따로 정해요. 적이 x = 450일 때 명중하면 먼저 setPosition으로 방출점을 (450, 200)에 놓아요.',
          '그다음 emit으로 cfg.count만큼 빛을 만들어요. 순서를 바꾸면 이전 위치에서 빛이 나와요.',
        ],
        concept:
          '입자 효과는 짧게 사라지는 작은 빛을 한꺼번에 그려요. cfg에는 편집기에서 정한 개수와 색이 들어 있어요.',
        task: '반짝임의 색과 개수를 골라 보세요. burst에서 빛이 나올 위치를 적의 중심 (enemy, 200)으로 옮기고 cfg.count만큼 빛을 내보내세요.',
        hint: 'spark:setPosition으로 위치를 먼저 정해요. spark:emit을 먼저 부르면 지난번에 맞힌 곳에서 빛이 나요.',
        fn: 'burst',
        initial: 'return',
        resource: 'assets/spark.png',
        code: 'spark:setPosition(enemy, 200)\nspark:emit(cfg.count)',
        check: '구슬이 닿은 자리에서 내가 고른 빛이 퍼지나요?',
      },
      {
        title: '짧고 선명한 타격을 만들어요',
        why: [
          '왜 흔들림이 저절로 멈출까요?',
          'impact는 명중 순간에만 불려요. shake에 0.1을 넣으면 love.update가 매번 지난 시간을 빼서 약 0.1초 뒤 0으로 만들어요.',
          'love.draw는 배경과 캐릭터를 흔든 뒤 g.pop()으로 원래 위치로 돌아와요. 그 뒤에 그리는 안내 글자는 움직이지 않아요.',
        ],
        concept: 'shake가 양수인 동안 화면이 흔들리고 적이 하얗게 빛나요. 매 화면 그 값은 dt만큼 줄어요.',
        task: 'impact에서 shake를 0.08초와 0.2초로 바꿔 가며 비교하세요. 맞은 순간을 알아보면서도 적을 놓치지 않도록 0보다 크고 0.2 이하인 시간을 고르세요.',
        hint: '화면 흔들림이 불편하면 값을 아주 작게 정하세요.',
        fn: 'impact',
        initial: 'return',
        code: 'shake = 0.1',
        check: '명중 직후에만 짧게 흔들리고 안내 글자는 고정돼 있나요?',
      },
      {
        title: '체력 막대를 그려요',
        why: [
          '체력이 3이면 몇 픽셀일까요?',
          '최대 5칸 중 3칸이 남았으니 전체의 3/5예요. 200픽셀에 3/5를 곱하면 폭이 120픽셀이 돼요.',
          'rectangle에 채우기 방식, 왼쪽 위 x와 y, 폭, 높이를 차례대로 넘겨요. 폭만 바꾸면 왼쪽 끝은 제자리에 남아요.',
        ],
        concept: '현재 체력 hp를 최대 체력 5로 나누면 남은 비율이 돼요.',
        task: 'health에서 g.rectangle의 "fill"로 막대를 채우세요. 체력이 5일 때 폭은 200픽셀이에요. 남은 체력 hp에 비례해 폭을 줄이세요.',
        hint: 'g는 love.graphics의 별명이에요. 좌표 (22, 52)에서 높이 10으로 시작하세요.',
        fn: 'health',
        initial: 'return',
        code: 'g.rectangle("fill", 22, 52, 200 * hp / 5, 10)',
        check: '한 번 맞을 때마다 막대가 40픽셀씩 줄어드나요?',
      },
      {
        title: '음악과 타격음을 구분해요',
        why: [
          '마지막 명중 때는 어떤 소리가 날까요?',
          '새 판을 열면 reset이 audio("start")를 불러요. music은 이미 반복하도록 설정되어 있어 한 번 재생하면 계속 흘러요.',
          '마지막 구슬이 닿으면 "hit"과 "end"가 차례로 와요. 마지막에는 music만 멈춰야 sound의 타격음이 끝까지 들려요.',
        ],
        concept:
          '음악은 반복되고 효과음은 명중할 때 한 번씩 들려요. audio는 start, hit, end 세 사건을 받아요.',
        task: '음악 편집기에서 음표 하나를 옮겨 보세요. audio에 "start"가 오면 music을 틀고, "hit"에는 sound를 재생하고, "end"에는 music만 멈추세요.',
        hint: '짧은 간격에도 첫 음부터 들리게 효과음을 멈춘 뒤 재생해요.',
        fn: 'audio',
        initial: 'return',
        resource: 'assets/loop.ogg',
        code: 'if event == "start" then music:play()\nelseif event == "hit" then sound:stop() sound:play()\nelse music:stop() end',
        check: '마지막 명중 소리가 들리고 음악은 새 판에서 다시 시작하나요?',
      },
      {
        title: '승리 화면으로 전환해요',
        why: [
          '시간을 재지 않고 어떻게 반 초를 맞출까요?',
          '체력이 0이 되면 love.update가 매번 transition에 dt를 넘겨요. 초당 1.7씩 더하면 0.25초 뒤에는 0.425, 0.5초 뒤에는 0.85가 돼요.',
          '목표에 도달한 뒤에도 함수는 계속 불려요. math.min으로 0.85를 넘지 않게 하면 뒤쪽 그림이 희미하게 남아요.',
        ],
        concept: 'fade는 어두운 덮개의 불투명도예요. 0은 투명하고 1이면 뒤쪽이 가려져요.',
        task: 'transition에서 0.5초 동안 fade를 0에서 0.85까지 높이세요. 끝 값에서 멈추게 하세요.',
        hint: '반 초에 0.85만큼 변하려면 초당 얼마씩 더해야 할까요? 그 값에 dt를 곱하고 math.min으로 상한을 정하세요.',
        fn: 'transition',
        initial: 'return',
        code: 'fade = math.min(0.85, fade + 1.7 * dt)',
        check: '다섯 번 명중하면 배경이 서서히 어두워지고 새 판에서 다시 밝아지나요?',
      },
    ],
  },
  release: {
    title: '나만의 게임 출시하기',
    topic: '자유 제작, 플레이 테스트, 배포',
    controls: '직접 정한 조작법으로 한 판을 시험하세요.',
    challenge:
      '친구 한 명에게 조작법을 설명하지 않고 플레이를 부탁해 보세요. 어디에서 멈추는지 관찰하고 다음 버전에 반영하세요.',
    lessons: [
      {
        title: '게임을 한 문장으로 정해요',
        why: [
          '어디까지 만들면 한 판일까요?',
          '“화면을 누를 때마다 종이배가 오른쪽으로 가고, 섬에 닿으면 성공한다”처럼 조작과 결과를 한 문장에 적어 보세요.',
          '종이배 그림이 없어도 네모 하나와 도착선으로 시험할 수 있어요. 먼저 한 판을 끝낼 수 있는 가장 작은 규칙을 골라요.',
        ],
        concept:
          '빈 실습이나 완성작 복사본에서 시작해요. 조작, 판정, 결과를 작은 기능으로 나누고 이번에 만들 범위와 다음 버전으로 미룰 일을 정하세요.',
        task: '상단 실습 이름을 눌러 이름을 바꾸고 게임 제목도 정하세요. 장르별·고급 게임 사본은 edition.lua의 title을 바꾸세요. 조작법과 목표를 첫 화면에 보여 주고, 어떤 행동으로 한 판이 끝나는지 main.lua에 주석 한 줄로 남기세요.',
        hint: '“화면을 누르면 ___이 움직이고, ___에 닿으면 한 판이 끝난다”에서 빈칸을 내 게임에 맞게 채워 보세요.',
        check: '게임을 실행하면 제목이 보이고 한 문장으로 목표를 말할 수 있나요?',
      },
      {
        title: '한 가지 조작부터 만들어요',
        why: [
          '입력과 그림은 어떻게 연결할까요?',
          '종이배라면 파일 위쪽에 local x = 40을 두고, love.mousepressed에서 x를 20씩 늘려요. love.draw는 x 위치에 배를 그려요.',
          '두 번 누르면 40에서 60, 80으로 가야 해요. 매번 제자리라면 love.draw 안에서 x를 다시 40으로 만들고 있는지 살펴보세요.',
        ],
        concept:
          '한 번 누르면 어떤 값이 달라져야 할까요? 화면에 그 변화를 보여 주면 입력이 전달됐는지 바로 알 수 있어요.',
        task: '게임에서 가장 중요한 행동 한 가지를 구현하세요. 입력과 그림, 판정을 어느 파일에서 맡을지 정하고 바뀌는 값과 초기값을 적어 보세요. 복사한 게임은 새 행동이나 판정을 하나 만드세요. 같은 입력을 두 번 시험하세요.',
        hint: 'love.mousepressed나 love.keypressed로 값을 바꾸고 love.draw에서 결과를 확인할 수 있어요.',
        check: '입력했을 때와 가만히 있을 때 차이를 확인했나요?',
      },
      {
        title: '한 판을 끝까지 연결해요',
        why: [
          '같은 클릭으로 시작과 재시작을 구분하려면?',
          '제목 화면에서는 클릭으로 출발하고, 플레이 중에는 배를 움직여요. 도착선에 닿으면 결과 화면으로 바꿔요.',
          '결과 화면에서 다시 누를 때는 배 위치와 점수를 처음 값으로 돌려요. 그래야 다음 판이 시작하자마자 끝나지 않아요.',
        ],
        concept: '제목, 플레이, 결과를 나타내는 상태를 두면 같은 입력에 다른 동작을 연결할 수 있어요.',
        task: '시작, 플레이, 결과 상태를 연결하세요. 결과 화면에서 다시 시작하면 위치·점수·타이머 중 이번 판에서 바뀐 값을 초기화하세요. 편집기에서 다시 실행하지 않고 두 판을 끝내 보세요.',
        hint: 'state에 "title", "play", "result"를 넣고 입력 처리와 그리기에서 각각 비교해 보세요.',
        check: '두 번째 판이 시작되자마자 끝나거나, 지난 판의 점수가 남아 있지는 않나요?',
      },
      {
        title: '내 게임의 표정을 만들어요',
        why: [
          '성공한 순간을 어떻게 알릴까요?',
          '배가 섬에 닿을 때 배 색을 밝게 바꾸고 짧은 소리를 한 번 내 보세요. 실패할 때는 다른 문구와 모양을 보여 줘요.',
          '성공 화면은 매번 다시 그려야 하지만 소리는 성공으로 바뀌는 순간에만 내요. 소리를 꺼도 결과를 알 수 있는지 보세요.',
        ],
        concept: '그림과 소리로 성공과 실패를 알려 주면 규칙을 더 빨리 이해할 수 있어요.',
        task: '목표에 가까워진 순간이나 결과를 그림·모양·문구로 전달하고 소리를 꺼도 알아볼 수 있게 하세요. 속도나 제한 시간 한 가지를 두 가지 값으로 시험하고 신호를 보고 대응할 시간이 충분한 쪽을 고르세요.',
        hint: '에셋의 Lua로 사용을 열면 코드 변경을 미리 볼 수 있어요. 사용할 권리가 있는 자료만 넣으세요.',
        check: '성공한 순간을 화면 한 장만 보고도 알아볼 수 있나요?',
      },
      {
        title: '첫 판을 관찰하고 같은 조건으로 다시 시험해요',
        why: [
          '무엇을 관찰하면 고칠 점이 보일까요?',
          '처음 보는 사람이 제목에서 오래 기다렸다면 어떻게 시작할지 몰랐을 수 있어요. 멈춘 화면과 그때 누른 버튼을 적어 두세요.',
          '“화면을 눌러 출발” 한 줄을 추가하고 다시 시험해요. 한 번에 하나씩 바꾸면 어떤 수정이 도움이 됐는지 알 수 있어요.',
        ],
        concept:
          '개발자는 이미 정답을 알고 있어요. 처음 하는 사람이 어디서 멈추는지 관찰하면 고칠 점을 찾기 쉬워요.',
        task: '다른 사람에게 설명 없이 플레이를 부탁하거나 처음 실행하는 상황을 스스로 재현하세요. 빠른 연속 입력도 시험하고, 관찰한 문제 한 가지를 고친 뒤 같은 입력으로 다시 검증하세요.',
        hint: '입력 순서, 기대한 결과, 실제로 본 결과, 수정 후 결과를 main.lua 주석에 적어 두면 나중에 같은 조건으로 시험할 수 있어요.',
        check: '처음에 막혔던 곳에서 이번에는 다음 행동을 바로 찾을 수 있나요?',
      },
      {
        title: '배포할 파일을 준비해요',
        why: [
          '플레이할 파일과 보관할 파일은 어떻게 고를까요?',
          '게임을 할 사람에게는 실행용 .love와 조작법을 전해요. 코드를 다른 편집기에서 열려면 프로젝트 ZIP을 풀어 main.lua를 찾으세요.',
          '수업을 마친 뒤 편집용 백업 ZIP을 받으면 완성 진도와 그림 원본도 보관돼요. 웹에서 플레이하며 저장한 최고점은 이 파일들에 포함되지 않아요.',
        ],
        concept: '편집용 백업 ZIP에는 제작 원본과 진도가 들어가고 .love에는 실행에 필요한 파일이 들어가요.',
        task: '마지막으로 두 판을 이어 해 보고 ‘최종본 내보내기’로 실행용 .love를 받으세요. LÖVE 11.5가 있다면 받은 파일을 열어 조작 안내대로 플레이해 보세요.',
        hint: '직접 배포할 때는 게임 제목, 조작법, 필요한 LÖVE 버전, 사용한 자료의 출처와 라이선스를 함께 안내하세요.',
        check:
          '내보낸 파일이 마지막으로 고친 버전인가요? 파일은 내 기기에 저장되고 외부에 자동으로 게시되지는 않아요.',
      },
    ],
  },
}

export const practiceCourses: Record<PracticeId, Curriculum> = { ...advanced, orbit, solo, ...academy }
