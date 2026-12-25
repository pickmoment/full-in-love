export const brakeSpeeds = [4, 6, 8] as const
export const brakeRounds = [
  { title: '학교 앞 정지선', distance: 15, reaction: 1 },
  { title: '늦게 보인 정지선', distance: 15, reaction: 2 },
] as const

export function stoppingDistance(speed: number, reactionTime: number) {
  const reaction = speed * reactionTime
  const braking = speed ** 2 / (2 * 2)
  return { reaction, braking, total: reaction + braking }
}

export function brakeRun(speed: number, round: { distance: number; reaction: number }) {
  const result = stoppingDistance(speed, round.reaction)
  const completed = result.total <= round.distance
  const fasterSafe = brakeSpeeds.some(
    (v) => v > speed && stoppingDistance(v, round.reaction).total <= round.distance,
  )
  return { ...result, completed, fastest: completed && !fasterSafe }
}

export const batteryCapacity = 4
export const gridTimes = ['아침', '한낮', '저녁', '밤'] as const
export const eveningPump = 1
export const cityForecasts = [
  {
    title: '맑은 낮, 바람이 약한 밤',
    shifts: [
      { sunlight: 1, wind: 2, demand: 3 },
      { sunlight: 8, wind: 1, demand: 4 },
      { sunlight: 0, wind: 1, demand: 6 },
      { sunlight: 0, wind: 2, demand: 3 },
    ],
  },
  {
    title: '구름 낀 낮, 바람이 부는 밤',
    shifts: [
      { sunlight: 1, wind: 2, demand: 3 },
      { sunlight: 6, wind: 2, demand: 4 },
      { sunlight: 0, wind: 1, demand: 6 },
      { sunlight: 0, wind: 4, demand: 3 },
    ],
  },
]

export function gridDispatch(
  shift: { sunlight: number; wind: number; demand: number },
  battery: number,
  demandAdjustment: number,
  backup: number,
) {
  const demand = shift.demand + demandAdjustment
  const generation = shift.sunlight + shift.wind + backup
  const balance = generation - demand
  const charge = Math.min(Math.max(0, balance), batteryCapacity - battery)
  const discharge = Math.min(Math.max(0, -balance), battery)
  return {
    demand,
    generation,
    battery: battery + charge - discharge,
    spilled: Math.max(0, balance - charge),
    shortage: Math.max(0, -balance - discharge),
    charge,
    discharge,
    backup,
  }
}

export const transferDelay = 7 * 24 * 60 * 60 * 1000
