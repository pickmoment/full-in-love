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
    '2kg 상자 수 A',
    '5kg 상자 수 B',
    '출항',
    '모두 2kg 상자라고 가정하세요. 하나를 5kg으로 바꾸면 총 무게가 3kg 늘어요.',
  ],
  [
    '기울기 a',
    'y절편 b',
    '열차 출발',
    '오른쪽 역의 높이에서 왼쪽 역의 높이를 빼고 가로 거리로 나누면 기울기 a예요. 한 역의 좌표를 b = y − ax에 대입하세요.',
  ],
  [
    '꼭짓점의 x좌표 p',
    '최고 높이 q',
    '물 뿌리기',
    '두 꽃의 높이가 같으면 두 x좌표의 평균이 p예요. 높이가 다르면 두 꽃의 좌표를 각각 q = y + (x − p)²에 대입해 두 q값이 같아지는 p를 찾으세요.',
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
            ? `상자 수는 ${a} + ${b} = ${x}개, 무게는 2 × ${a} + 5 × ${b} = ${y}kg이에요.`
            : grade === 2
              ? `기울기 a = (${v} − ${y}) ÷ (${u} − ${x}) = ${a}예요. y절편 b = ${y} − (${a}) × ${x} = ${b}예요.`
              : `대칭축 x = ${a}에서 두 꽃까지 가로 거리는 각각 ${Math.abs(a - x)}칸, ${Math.abs(a - u)}칸이에요. 두 높이는 ${b} − ${Math.abs(a - x)}² = ${y}, ${b} − ${Math.abs(a - u)}² = ${v}예요.`
        const feedback =
          grade === 1
            ? a + b !== x
              ? `현재 ${a + b}개예요. 상자 수를 ${x}개로 맞추세요.`
              : 2 * a + 5 * b > y
                ? `지금은 ${2 * a + 5 * b}kg이에요. 5kg 상자를 2kg 상자로 바꿔 보세요.`
                : `지금은 ${2 * a + 5 * b}kg이에요. 2kg 상자를 5kg 상자로 바꿔 보세요.`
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
