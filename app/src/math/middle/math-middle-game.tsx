import { Game } from '../game.tsx'
import type { GameProps } from '../lesson.ts'
import source from './expedition.lua?raw'

const missions = [
  [
    [5, 16],
    [7, 26],
    [9, 27],
  ],
  [
    [1, 3, 4, 6],
    [1, 4, 3, 8],
    [2, 6, 6, 2],
  ],
  [
    [1, 3, 3, 3],
    [2, 4, 6, 4],
    [3, 5, 6, 8],
  ],
]
const guides = [
  [
    '2kg 상자 A',
    '5kg 상자 B',
    '출항',
    '모두 2kg 상자라고 가정하세요. 하나를 5kg으로 바꾸면 총 무게가 3kg 늘어요.',
  ],
  [
    '기울기 a',
    '절편 b',
    '열차 출발',
    '두 역의 높이 차를 가로 거리로 나누면 기울기예요. 한 역의 좌표를 대입해 절편을 구하세요.',
  ],
  [
    '중심 p',
    '높이 q',
    '물 뿌리기',
    '높이가 같은 두 꽃은 가운데가 대칭축이에요. 높이가 다르면 각 꽃에서 중심까지 거리의 제곱을 꽃 높이에 더한 두 값이 같도록 하세요.',
  ],
]

export default function Expedition(props: GameProps) {
  const { grade } = props
  return (
    <Game
      {...props}
      source={source}
      levels={missions[grade - 1]}
      guide={guides[grade - 1]}
      bounds={[grade === 2 ? -3 : 0, grade === 2 ? 3 : grade === 1 ? 9 : 8, 0, 9]}
      describe={([x, y, u, v], round, a, b) => {
        const explanation =
          grade === 1
            ? '상자 ' +
              x +
              '개가 모두 2kg이면 ' +
              2 * x +
              'kg이에요. ' +
              b +
              '개를 5kg으로 바꿔 ' +
              3 * b +
              'kg을 더했어요.'
            : grade === 2
              ? '오른쪽으로 ' +
                (u - x) +
                '칸 갈 때 높이 변화는 ' +
                (v - y) +
                '예요. 기울기는 ' +
                a +
                ', 출발 높이는 ' +
                b +
                '예요.'
              : '중심 ' +
                a +
                '에서 두 꽃까지 가로 거리는 ' +
                Math.abs(a - x) +
                '칸과 ' +
                Math.abs(a - u) +
                '칸이에요. 최고 높이 ' +
                b +
                '에서 각각 ' +
                (a - x) ** 2 +
                ', ' +
                (a - u) ** 2 +
                '만큼 내려와요.'

        const feedback =
          grade === 1
            ? a + b !== x
              ? '상자 수부터 맞춰 보세요.'
              : 2 * a + 5 * b > y
                ? '무게를 줄여야 해요.'
                : '무게를 늘려야 해요.'
            : [
                [x, y],
                [u, v],
              ]
                .map(([i, j]) => {
                  const h = grade === 2 ? a * i + b : b - (i - a) ** 2
                  return (
                    'x = ' +
                    i +
                    '에서 ' +
                    (h === j ? '통과' : Math.abs(h - j) + '만큼 ' + (h < j ? '낮아요' : '높아요'))
                  )
                })
                .join(' · ')

        const task =
          grade === 1
            ? '상자 ' + x + '개를 실어 화물 무게를 정확히 ' + y + 'kg으로 맞추세요.'
            : (grade === 2 ? '직선 y = ax + b로 두 역' : '물줄기 y = q − (x − p)²으로 두 꽃') +
              ' (' +
              x +
              ', ' +
              y +
              '), (' +
              u +
              ', ' +
              v +
              ')을 모두 지나세요.' +
              (round > 1 ? ' 이번에는 출발 후 경로가 보여요.' : '')
        return { task, explanation, feedback }
      }}
    />
  )
}
