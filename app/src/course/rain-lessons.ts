import type { CourseProgress } from '../project/model.ts'
import { lessons } from './lessons.ts'

export const materials = {
  gem: { kind: 'art', type: 'pixel', preset: 'gem', path: 'assets/gem.png', name: '보석 그림' },
  hero: {
    kind: 'art',
    type: 'animation',
    preset: 'slime-hop',
    path: 'assets/slime.png',
    name: '슬라임 애니메이션',
  },
  sound: { kind: 'effect', type: 'sfx', preset: 'pickup', path: 'assets/pickup.wav', name: '획득 효과음' },
} as const
export type Material = keyof typeof materials
export type Lesson = (typeof lessons)[number] & { asset?: Material }
export const rainLessons: Lesson[] = [
  {
    title: '떨어질 보석을 그려요',
    asset: 'gem',
    concept:
      '에셋은 게임에 쓰는 그림이나 소리예요. 이번에는 보석을 받아 내는 게임을 만들어요. 먼저 작은 화면에서도 잘 보이는 보석을 준비해요.',
    task: '보석 그림 만들기를 열고 보석 프리셋으로 시작하세요. 연필로 밝은 점을 찍거나 그림 색상을 골라 같은 색 바꾸기로 나만의 색을 입혀 보세요.',
    hint: '한 칸이 한 픽셀이에요. 바둑판은 투명한 부분이에요. 16×16 그림은 게임에서 두 배로 보여요. 직접 그리거나 가지고 있는 PNG로 시작해도 돼요.',
    feedback: '기본 보석의 모양이나 색을 바꿔 보세요.',
    check: '작게 봐도 윤곽과 반짝이는 면이 구분되나요?',
  },
  {
    title: '내 그림을 게임에 불러와요',
    concept:
      '편집한 원본에서 게임용 PNG가 만들어져요. 시작할 때 딱 한 번 실행되는 love.load에서 이 그림을 읽고 gem에 넣어요.',
    task: 'rain.setup() 다음 줄에서 love.graphics.newImage로 보석을 불러오세요. 파일 이름까지 정확히 적어야 해요.',
    code: 'gem = love.graphics.newImage("assets/gem.png")',
    hint: 'assets는 폴더 이름이에요. love.draw 안의 rain.draw가 gem을 받아 위쪽에 그려요. 아래 네모는 주인공이 들어갈 자리예요.',
    feedback: 'love.load 안에서 gem에 assets/gem.png를 불러오세요.',
    check: '방금 고른 색과 모양의 보석이 위에 보이나요?',
  },
  {
    title: '슬라임에 움직임을 줘요',
    asset: 'hero',
    concept:
      '애니메이션은 조금씩 다른 그림을 차례로 보여 줘요. 그림 한 장이 프레임이고, FPS는 1초에 보여 줄 장수예요.',
    task: '슬라임 점프를 만들고 재생해 보세요. FPS를 8에서 5나 12로 바꾸고 반복을 켜세요. 원하는 프레임을 골라 표정도 바꿔 보세요.',
    hint: '4장을 8 FPS로 보면 한 바퀴가 0.5초예요. 이전 그림 겹치기를 켜면 움직임을 비교할 수 있어요. 같은 색 바꾸기에서 모든 프레임을 선택하면 몸 색이 함께 바뀌어요.',
    feedback: '서로 다른 두 장 이상을 준비하고, 반복을 켜고 8과 다른 FPS를 정하세요.',
    check: '한 바퀴에 걸리는 시간과 점프 느낌이 어떻게 달라졌나요?',
  },
  {
    title: '프레임 표를 연결해요',
    concept:
      '편집기는 여러 장을 가로로 붙인 PNG와 각 그림의 위치·재생 속도를 적은 Lua 표를 만들어요. require는 다른 파일에서 그 표를 읽어 와요.',
    task: 'love.load에서 보석을 불러온 다음 hero에 rain.animation의 결과를 넣어요. 실행한 뒤 방향키를 누르거나 화면을 터치하세요.',
    code: 'hero = rain.animation(require("assets.slime_frames"))',
    hint: 'assets/slime_frames.lua를 읽을 때는 폴더 사이에 점을 찍고 .lua를 빼요. rain.lua의 animation 함수는 표를 보고 그림을 한 장씩 잘라 써요.',
    feedback: 'love.load에서 hero에 assets.slime_frames 표를 연결하세요.',
    check: '네모 대신 슬라임이 뛰고, 좌우로 움직이나요?',
  },
  {
    title: '시간에 맞춰 보석을 떨어뜨려요',
    concept:
      'love.update(dt)는 매번 지난 시간(초)을 받아요. 속도에 시간을 곱하면 그동안 움직일 거리가 나와요. 화면 아래로 갈수록 y가 커져요.',
    task: 'player = rain.move 다음 줄에서 y에 speed와 dt의 곱을 더하세요. 284에 닿으면 위로 돌아가는 부분은 준비돼 있어요.',
    code: 'y = y + speed * dt',
    hint: 'Lua에서 곱셈은 *예요. 지금 속도는 초당 105픽셀이에요. 매번 105를 그대로 더하면 얼마나 빨라질까요?',
    feedback: 'love.update에서 y에 speed * dt를 더하는 줄을 넣으세요.',
    check: '보석이 아래로 내려오고 다른 가로 위치에서 다시 시작하나요?',
  },
  {
    title: '받았을 때만 점수를 올려요',
    concept:
      '보석이 슬라임 높이에 도착한 순간 두 중심의 가로 거리만 비교하면 돼요. math.abs는 음수의 부호를 없애서 어느 쪽으로 떨어져 있든 거리를 구해요.',
    task: 'if y >= 284 then 안에서 x를 바꾸기 전에, x와 player의 거리가 36 이하일 때만 score를 1 올리세요.',
    code: 'if math.abs(x - player) <= 36 then\n  score = score + 1\nend',
    hint: '첫 보석은 가운데로 떨어져요. 처음엔 그대로 두고, 다음 판에는 시작하자마자 왼쪽으로 피해서 비교하세요.',
    feedback: 'y 조건 안에서 math.abs(x - player) <= 36인 경우에만 1점을 더하세요.',
    check: '받으면 점수가 오르고 놓치면 그대로인가요?',
  },
  {
    title: '획득 소리를 디자인해요',
    asset: 'sound',
    concept: '짧은 효과음은 화면을 보지 않아도 성공을 알리는 신호예요. Hz가 높을수록 높은 소리가 나요.',
    task: '밝은 획득을 듣고 효과음을 만드세요. 음높이를 600 Hz로 바꾸거나 길이를 0.25초로 바꾼 뒤 듣기와 이전 설정 듣기로 비교하세요.',
    hint: '길이는 초 단위예요. 끝 음높이가 시작보다 높으면 올라가는 소리가 나요. 작게 틀고 짧고 또렷한 값을 찾아보세요.',
    feedback: '프리셋에서 음높이나 길이를 바꾼 뒤 Enter로 확정하세요.',
    check: '연달아 들어도 부담이 없고, 성공한 느낌이 나나요?',
  },
  {
    title: '득점 순간에 소리를 재생해요',
    concept:
      '짧은 WAV는 처음에 한 번 메모리에 올려 두고 필요한 순간에만 재생해요. 보석을 놓쳤을 때는 소리가 나지 않아야 해요.',
    task: '먼저 love.load에서 sound에 효과음을 불러오세요. 그다음 점수를 더하는 줄 바로 아래에서 sound:play()를 호출하세요.',
    code: 'sound = love.audio.newSource("assets/pickup.wav", "static")',
    hint: 'static은 짧은 소리 전체를 미리 읽는 방식이에요. sound:play()는 그 소리를 재생해요. 두 줄은 서로 다른 함수에 들어가요.',
    feedback: 'love.load에서 sound를 준비하고 득점 조건 안에서 sound:play()를 실행하세요.',
    check: '받으면 소리가 한 번 나고 놓치면 조용한가요?',
  },
  {
    title: '난이도 곡선을 만들어요',
    concept: '게임 초반에 조작을 익힐 시간을 주고, 성공할 때마다 조금씩 더 빠르게 만들어 보세요.',
    task: '이번에는 직접 써 보세요. 보석을 받을 때만 speed에 5~30 사이의 수를 더하세요. 다섯 개를 모으면 성공이에요. 화면이나 Space를 눌러 새 판도 시험하세요.',
    hint: 'sound:play() 아래, 바로 다음 end 앞에 한 줄을 넣으세요. 10을 더하면 첫 보석을 받은 뒤 속도가 115가 돼요. 매번 다르게 올리려면 10 대신 math.random(5, 30)을 더해 보세요.',
    feedback: '점수가 오르는 조건 안에서 speed에 5~30 사이의 숫자나 math.random(5, 30)을 더하세요.',
    check: '놓치면 속도가 그대로이고, 다섯 개를 모은 뒤 새 판이 처음 속도로 시작하나요?',
  },
]

export function courseInfo(p: CourseProgress) {
  if (p.rainCourse !== undefined)
    return {
      key: 'rainCourse',
      title: '보석비',
      lessons: rainLessons,
      completed: Math.min(p.rainCourse, rainLessons.length),
    } as const
  if (p.starCourse !== undefined)
    return {
      key: 'starCourse',
      title: '별콩 잡기',
      lessons: lessons as Lesson[],
      completed: Math.min(p.starCourse, lessons.length),
    } as const
}
