export const gameSettings = {
  jump: {
    title: '별빛 점프',
    controls: [
      ['최고 높이(px)', 30, 200, 120],
      ['점프 거리(px)', 120, 500, 340],
    ],
    describe: (h: number, d: number) =>
      '포물선 꼭대기는 출발점에서 오른쪽 ' + d / 2 + 'px, 위로 ' + h + 'px예요. 골대에 착지해 보세요.',
  },
  cards: {
    title: '보석 카드',
    controls: [
      ['당첨 확률(%)', 1, 99, 30],
      ['당첨 보상', 1, 100, 20],
    ],
    describe: (p: number, v: number) =>
      '한 장의 기대 보상은 ' + ((p * v) / 100).toFixed(2) + '개예요. 확정 보상 5개와 비교해 보세요.',
  },
  brake: {
    title: '정지선 도전',
    controls: [
      ['속력(m/s)', 2, 10, 6],
      ['반응 시간(초)', 1, 2, 1],
    ],
    describe: (v: number, s: number) =>
      '반응 거리 ' +
      v * s +
      'm와 제동 거리 ' +
      (v * v) / 4 +
      'm를 더하면 ' +
      (v * s + (v * v) / 4) +
      'm예요. 정지선에 가장 가깝게 멈추세요.',
  },
} as const
export type GameKind = keyof typeof gameSettings
export type Design = { kind: GameKind; first: number; second: number }
export function normalized(kind: GameKind, a?: number, b?: number): Design {
  const [first, second] = gameSettings[kind].controls.map(([, min, max, initial], i) => {
    const value = i ? b : a
    return value !== undefined && Number.isFinite(value)
      ? Math.min(max, Math.max(min, Math.round(value)))
      : initial
  })
  return { kind, first, second }
}
