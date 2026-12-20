import { practiceCourses, type Exercise } from './advanced.ts'
import { flight, expedition, foundationProgress } from './foundation.ts'
import { labTitle } from './lab.ts'
import { basicsTitle } from './basics.ts'
import type { CourseProgress } from '../project/model.ts'
import { lessons } from './lessons.ts'

export const materials = {
  gem: {
    next: '다음에는 이 그림을 불러와 하늘에 띄워요.',
    kind: 'art',
    type: 'pixel',
    preset: 'gem',
    path: 'assets/gem.png',
    name: '보석 그림',
  },
  hero: {
    next: '다음에는 슬라임이 뛰는 속도를 게임에서도 확인해요.',
    kind: 'art',
    type: 'animation',
    preset: 'slime-hop',
    path: 'assets/slime.png',
    name: '슬라임 애니메이션',
  },
  sound: {
    next: '다음에는 보석을 받는 순간에만 이 소리를 틀어요.',
    kind: 'effect',
    type: 'sfx',
    preset: 'pickup',
    path: 'assets/pickup.wav',
    name: '획득 효과음',
  },
} as const
export type Material = keyof typeof materials
export type Lesson = Exercise & { asset?: Material; feedback?: string }
export const rainLessons: Lesson[] = [
  {
    title: '떨어질 보석을 그려요',
    asset: 'gem',
    why: [
      '어떤 색이 작은 화면에서도 잘 보일까요?',
      '보석은 어두운 하늘 위로 빠르게 떨어져요. 가장자리와 안쪽을 비슷한 색으로 채우면 작은 크기에서 윤곽이 흐려져요.',
      '가장 밝은 점을 한쪽에만 찍어 보세요. 확대해서 그린 다음 작은 미리보기에서 어느 면이 빛나는지 확인해요.',
    ],
    concept: '보석은 떨어지는 동안 잠깐만 보여요. 작은 크기에서도 배경과 구분되는 색을 찾아봐요.',
    task: '보석 프리셋에서 모양이나 빛나는 부분을 바꿔 보세요. 편집기의 맞춤 배율로 줄여서 처음 그림과 비교하세요.',
    hint: '한 칸이 한 픽셀이에요. 바둑판은 투명한 부분이에요. 16×16 그림은 게임에서 두 배로 보여요. 직접 그리거나 가지고 있는 PNG로 시작해도 돼요.',
    feedback: '기본 보석의 모양이나 색을 바꿔 보세요.',
    check: '작게 봐도 윤곽과 반짝이는 면이 구분되나요?',
  },
  {
    title: '내 그림을 게임에 불러와요',
    why: [
      '그림을 만들었는데 왜 게임에 안 보일까요?',
      '그림을 저장하면 assets/gem.png 파일이 생겨요. 게임이 어느 그림을 그릴지는 Lua 코드가 정해요.',
      'newImage가 파일을 읽어 만든 이미지를 gem에 담으면, 이미 준비된 rain.draw가 매번 같은 이미지를 새 위치에 그려요.',
    ],
    concept:
      '편집한 원본에서 게임용 PNG가 만들어져요. 시작할 때 딱 한 번 실행되는 love.load에서 이 그림을 읽고 gem에 넣어요.',
    task: 'love.load 안에서 rain.setup() 다음 줄을 찾으세요. love.graphics.newImage로 "assets/gem.png"를 읽어 gem에 넣으세요.',
    code: 'gem = love.graphics.newImage("assets/gem.png")',
    hint: 'assets는 폴더 이름이에요. love.draw 안의 rain.draw가 gem을 받아 위쪽에 그려요. 아래 네모는 주인공이 들어갈 자리예요.',
    feedback: 'love.load 안에서 gem에 assets/gem.png를 불러오세요.',
    check: '방금 고른 색과 모양의 보석이 위에 보이나요?',
  },
  {
    title: '슬라임에 움직임을 줘요',
    asset: 'hero',
    why: [
      'FPS를 바꾸면 점프가 어떻게 달라질까요?',
      '한 바퀴에 4장인 그림을 초당 5장씩 보여 주면 4 ÷ 5 = 0.8초가 걸려요. 초당 12장이면 약 0.33초예요.',
      '그림 순서를 그대로 두고 숫자만 바꾸면 느긋하게 뛰는 모습과 빠르게 튀는 모습을 비교할 수 있어요.',
    ],
    concept:
      '애니메이션은 조금씩 다른 그림을 차례로 보여 줘요. 그림 한 장이 프레임이고, FPS는 1초에 보여 줄 장수예요.',
    task: '슬라임 점프를 5 FPS와 12 FPS로 각각 재생해 보세요. 기본값 8과 다른 속도를 골라 저장하고 반복을 켜세요.',
    hint: '점프가 급해 보이면 FPS를 낮춰 보세요. 자세가 갑자기 바뀌는 곳은 ‘이전 그림 겹치기’로 찾을 수 있어요.',
    feedback: '서로 다른 두 장 이상을 준비하고, 반복을 켜고 8과 다른 FPS를 정하세요.',
    check: '한 바퀴에 걸리는 시간과 점프 느낌이 어떻게 달라졌나요?',
  },
  {
    title: '프레임 표를 연결해요',
    why: [
      '그림 한 장으로 어떻게 움직일까요?',
      '슬라임 네 동작이 긴 이미지 한 장에 나란히 있어요. 이 이미지 전체를 그리면 슬라임 네 마리가 동시에 보여요.',
      'slime_frames.lua에는 각 동작을 잘라 낼 위치와 보여 줄 시간이 있어요. rain.animation이 이 표를 읽어 한 번에 한 동작씩 보여 줘요.',
    ],
    concept:
      '편집기는 여러 장을 가로로 붙인 PNG와 각 그림의 위치·재생 속도를 적은 Lua 표를 만들어요. require는 다른 파일에서 그 표를 읽어 와요.',
    task: 'love.load에서 보석을 불러온 뒤 require로 assets/slime_frames.lua의 표를 읽으세요. 그 표를 rain.animation에 넘기고 결과를 hero에 담으세요.',
    code: 'hero = rain.animation(require("assets.slime_frames"))',
    hint: 'assets/slime_frames.lua를 읽을 때는 폴더 사이에 점을 찍고 .lua를 빼요. rain.lua의 animation 함수는 표를 보고 그림을 한 장씩 잘라 써요.',
    feedback: 'love.load에서 hero에 assets.slime_frames 표를 연결하세요.',
    check: '네모 대신 슬라임이 뛰고, 좌우로 움직이나요?',
  },
  {
    title: '시간에 맞춰 보석을 떨어뜨려요',
    why: [
      '화면이 느린 컴퓨터에서도 속도가 같을까요?',
      '초당 105픽셀로 떨어지면 0.1초 동안 10.5픽셀, 0.2초 동안 21픽셀을 움직여요.',
      'dt를 곱하면 0.1초씩 두 번 움직인 거리와 0.2초에 한 번 움직인 거리가 같아져요.',
    ],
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
    why: [
      '왼쪽으로 빗나가도 거리가 양수인 이유는?',
      '슬라임이 x = 320에 있고 보석이 290에 있다면 차이는 -30이에요. 보석이 350에 있으면 차이는 30이에요.',
      'math.abs를 씌우면 둘 다 30이라서 받아요. 다음 보석의 x를 뽑기 전에 지금 보석과 비교해야 해요.',
    ],
    concept:
      '보석이 슬라임 높이에 도착한 순간 두 중심의 가로 거리만 비교하면 돼요. math.abs는 음수의 부호를 없애서 어느 쪽으로 떨어져 있든 거리를 구해요.',
    task: 'if y >= 284 then 안에서 x를 바꾸기 전에, x와 player의 거리가 36 이하일 때만 score를 1 올리세요.',
    code: 'if math.abs(x - player) <= 36 then\n  score = score + 1\nend',
    hint: '가운데에 그대로 서서 첫 보석을 받아 보세요. 이번에는 다시 실행하고 바로 왼쪽으로 피하세요. 두 경우에 모두 점수가 오르면 조건 안에 덧셈이 있는지 보세요.',
    feedback: 'y 조건 안에서 math.abs(x - player) <= 36인 경우에만 1점을 더하세요.',
    check: '받으면 점수가 오르고 놓치면 그대로인가요?',
  },
  {
    title: '획득 소리를 디자인해요',
    asset: 'sound',
    why: [
      '음높이와 길이는 어떻게 다를까요?',
      '같은 길이에서 Hz만 높이면 더 높은 소리가 나요. 같은 음높이에서 길이만 줄이면 더 빨리 끝나요.',
      '한 번에 한 값만 바꾸고 이전 소리와 번갈아 들어 보세요. 빠르게 여러 번 받아도 다음 소리가 들리는 길이를 골라요.',
    ],
    concept: '짧은 효과음은 화면을 보지 않아도 성공을 알리는 신호예요. Hz가 높을수록 높은 소리가 나요.',
    task: '먼저 길이를 그대로 두고 시작 음높이만 바꿔 들어 보세요. 그다음 길이만 줄여 보세요. 마음에 드는 쪽을 골라 음높이나 길이를 기본값과 다르게 저장하세요.',
    hint: '끝 음높이를 시작보다 높이면 위로 튀는 소리가 나요. 빠르게 두 번 재생해도 두 번째 소리의 첫 음이 또렷한지 들어 보세요.',
    feedback: '프리셋에서 음높이나 길이를 바꾼 뒤 Enter로 확정하세요.',
    check: '연달아 들어도 부담이 없고, 성공한 느낌이 나나요?',
  },
  {
    title: '득점 순간에 소리를 재생해요',
    why: [
      '왜 두 군데에 코드를 넣을까요?',
      'love.load에서 newSource로 소리를 한 번 준비해 sound에 담아요. 이때는 아직 소리가 나지 않아요.',
      '보석을 받은 순간에만 sound:play()를 불러요. 첫 줄을 넣으면 다음 예시가 재생 코드로 바뀌니 한 번 더 넣어 주세요.',
    ],
    concept:
      '짧은 WAV는 처음에 한 번 메모리에 올려 두고 필요한 순간에만 재생해요. 보석을 놓쳤을 때는 소리가 나지 않아야 해요.',
    task: 'love.load에서 love.audio.newSource로 "assets/pickup.wav"를 읽어 sound에 담으세요. 그다음 점수를 더하는 줄 바로 아래에서 sound:play()를 호출하세요.',
    code: 'sound = love.audio.newSource("assets/pickup.wav", "static")',
    hint: 'newSource의 두 번째 값 "static"은 짧은 소리를 통째로 준비하라는 뜻이에요. 재생까지 love.load에 넣으면 첫 보석이 오기 전에 소리가 나요.',
    feedback: 'love.load에서 sound를 준비하고 득점 조건 안에서 sound:play()를 실행하세요.',
    check: '받으면 소리가 한 번 나고 놓치면 조용한가요?',
  },
  {
    title: '받은 보석마다 조금씩 빠르게 해요',
    why: [
      '어디에서 속도를 올려야 할까요?',
      '첫 속도가 105일 때 보석마다 10을 더하면 두 번 받은 뒤 125가 돼요. 중간에 한 번 놓쳐도 그대로여야 해요.',
      '점수와 소리처럼 받기 조건 안에서만 속도를 바꿔요. love.update 맨 위에 쓰면 보석을 받기 전에도 계속 빨라져요.',
    ],
    concept: '게임 초반에 조작을 익힐 시간을 주고, 성공할 때마다 조금씩 더 빠르게 만들어 보세요.',
    task: '보석을 받을 때만 속도를 5~30 사이에서 올리세요. 낮은 증가폭과 높은 증가폭으로 각각 한 판을 시험하고, 마지막 보석을 받기 위해 움직일 시간이 남는 설정을 고르세요.',
    hint: 'sound:play() 아래, 바로 다음 end 앞에 한 줄을 넣으세요. 10을 더하면 첫 보석을 받은 뒤 속도가 115가 돼요. 매번 다르게 올리려면 10 대신 math.random(5, 30)을 더해 보세요.',
    feedback: '점수가 오르는 조건 안에서 speed에 5~30 사이의 숫자나 math.random(5, 30)을 더하세요.',
    check: '놓치면 속도가 그대로이고, 다섯 개를 모은 뒤 새 판이 처음 속도로 시작하나요?',
  },
]

export function courseInfo(p: CourseProgress) {
  if (p.labCourse !== undefined)
    return {
      key: 'labCourse',
      title: labTitle,
      lessons: expedition as Lesson[],
      completed: foundationProgress(p),
    } as const
  if (p.basicsCourse !== undefined)
    return {
      key: 'basicsCourse',
      title: basicsTitle,
      lessons: flight as Lesson[],
      completed: foundationProgress(p),
    } as const
  if (p.advancedCourse) {
    const { id, completed } = p.advancedCourse
    const course = practiceCourses[id]
    return {
      key: 'advancedCourse',
      id,
      title: course.title,
      lessons: course.lessons as Lesson[],
      completed: Math.min(completed, course.lessons.length),
    } as const
  }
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
