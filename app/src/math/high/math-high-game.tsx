import { Game } from '../game.tsx'
import type { GameProps } from '../lesson.ts'
import source from './orbit.lua?raw'

const missions = [
  [
    [1, 3],
    [2, 4],
    [1, 6],
  ],
  [
    [4, 8, 20],
    [5, 11, 35],
    [6, 18, 63],
  ],
  [
    [1, 0],
    [2, 1],
    [3, 2],
  ],
]
const guides = [
  ['계수 a', '상수 b', '궤도 시험', '두 별의 x좌표를 p, q라 두고 (x − p)(x − q)를 전개해 보세요.'],
  [
    '첫째항 a',
    '공차 d',
    '불 밝히기',
    '첫째항과 마지막 항의 평균에 항 수를 곱하면 합이에요. 합으로 첫째항을 구해 보세요.',
  ],
  [
    '기울기 a',
    '절편의 반댓값 b',
    '혜성 발사',
    '접점에서 도함수 2x의 값이 기울기예요. 그 기울기와 접점의 좌표로 b를 구하세요.',
  ],
]
export default function Orbit(props: GameProps) {
  const index = props.grade - 1
  return (
    <Game
      {...props}
      source={source}
      levels={missions[index]}
      guide={guides[index]}
      bounds={[0, 9, 0, 9]}
      describe={([x, y, z], round, a, b) => {
        const note = round === 1 ? '' : ' 이번에는 실행할 때 결과가 보여요.'
        if (index === 0) {
          const f = (t: number) => t * t - a * t + b
          return {
            task: `궤도 y = x² − ax + b가 두 별 (${x}, 0), (${y}, 0)을 모두 지나게 하세요.` + note,
            feedback: `x = ${x}에서 높이 ${f(x)}, x = ${y}에서 높이 ${f(y)}예요. 둘 다 0으로 맞춰요.`,
            explanation: `(x − ${x})(x − ${y}) = x² − ${a}x + ${b}예요. 두 근의 합은 ${a}, 곱은 ${b}예요.`,
          }
        }
        if (index === 1) {
          const last = a + (x - 1) * b
          return {
            task:
              `${x}단 계단의 불빛 수가 등차수열을 이뤄요. 마지막 단에 ${y}개, 전체에 ${z}개의 불을 켜세요.` +
              note,
            feedback: `마지막 단은 ${last}개, 전체는 ${(x * (a + last)) / 2}개예요.`,
            explanation: `첫째항은 2 × ${z} ÷ ${x} − ${y} = ${a}예요. ${x - 1}번에 걸쳐 ${b}개씩 늘렸어요.`,
          }
        }
        const h = x * x + y
        return {
          task:
            `혜성의 직선 경로 y = ax − b가 궤도 y = x² + ${y}에 점 (${x}, ${h})에서 접하게 하세요.` + note,
          feedback: `x = ${x}에서 직선의 높이는 ${a * x - b}, 기울기는 ${a}예요. 점을 지나고 기울기도 맞아야 해요.`,
          explanation: `접선의 기울기는 2 × ${x} = ${a}이고, b = ${a} × ${x} − ${h} = ${b}예요.`,
        }
      }}
    />
  )
}
