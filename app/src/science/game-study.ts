export type ReasonLevel = 0 | 1 | 2
export type ApplicationCheck = { correct: boolean; reason: ReasonLevel }
type Trial = { scenario: number; settings: number[]; success: boolean }
export type Study = {
  last?: Trial
  retries?: number
  voluntary?: number
  pause?: string
  immediate?: ApplicationCheck
  delayedReason?: ReasonLevel
}

export function readStudy(saved: Study): Study {
  const study: Study = {}
  const last = saved.last
  if (
    last &&
    Number.isInteger(last.scenario) &&
    last.scenario >= 0 &&
    last.scenario <= 1 &&
    Array.isArray(last.settings) &&
    last.settings.length >= 2 &&
    last.settings.length <= 3 &&
    last.settings.every((value) => Number.isInteger(value) && value >= 0 && value <= 32) &&
    typeof last.success === 'boolean'
  )
    study.last = { scenario: last.scenario, settings: [...last.settings], success: last.success }
  for (const key of ['retries', 'voluntary'] as const) {
    const count = saved[key]
    if (count !== undefined && Number.isSafeInteger(count) && count >= 0) study[key] = count
  }
  if (typeof saved.pause === 'string') study.pause = saved.pause.trim().slice(0, 80)
  if (typeof saved.immediate?.correct === 'boolean' && reasonLevel(saved.immediate.reason)) {
    study.immediate = { correct: saved.immediate.correct, reason: saved.immediate.reason }
  }
  if (reasonLevel(saved.delayedReason)) study.delayedReason = saved.delayedReason
  return study
}

const reasonLevel = (level: unknown): level is ReasonLevel => level === 0 || level === 1 || level === 2

export const immediateWindow = 24 * 60 * 60 * 1000
export const reasonNames = ['근거 없음', '관찰 사실', '관찰과 원리 연결'] as const

export function recordTrial(study: Study, attempt: Trial, free: boolean): Study {
  const previous = study.last
  const sameScenario = previous?.scenario === attempt.scenario
  const changed =
    previous &&
    (!sameScenario ||
      attempt.settings.length !== previous.settings.length ||
      attempt.settings.some((value, i) => value !== previous.settings[i]))
  return {
    ...study,
    last: attempt,
    retries:
      (study.retries ?? 0) + Number(!!changed && previous?.success === false && (sameScenario || free)),
    voluntary: (study.voluntary ?? 0) + Number(!!changed && free),
  }
}

type Transfer = {
  question: string
  answers: [string, string, string]
  correct: number
  reasons: [string, string, string]
  solution: string
}

export const applications: Record<'brake' | 'battery', Record<'immediate' | 'delayed', Transfer>> = {
  brake: {
    immediate: {
      question:
        '배송장 모형에서 자전거가 6 m/s로 이동해요. 반응 시간은 1.5초, 감속도 크기는 2 m/s²입니다. 지금 속력에서 정지선은 최소 몇 m 앞에 있어야 할까요?',
      answers: ['9 m', '18 m', '15 m'],
      correct: 1,
      reasons: [
        '속력이 같으니 반응 시간이 길어져도 정지 거리는 같아요.',
        '브레이크를 잡은 뒤 이동하는 거리는 9 m예요.',
        '반응 중 9 m를 이동하고 브레이크를 잡은 뒤 9 m를 더 이동해요.',
      ],
      solution:
        '반응 거리 6 × 1.5 = 9 m와 제동 거리 6² ÷ (2 × 2) = 9 m를 합쳐요. 정지선은 최소 18 m 앞에 있어야 해요.',
    },
    delayed: {
      question:
        '짐을 싣고 4 m/s로 달리는 자전거는 반응 시간 1초, 감속도 크기 1 m/s²입니다. 학습용 모형에서 정지선까지 11 m라면 어떻게 해야 하나요?',
      answers: ['속력을 유지한다.', '속력을 높인다.', '속력을 낮춘다.'],
      correct: 2,
      reasons: [
        '브레이크를 잡기 전 이동한 거리는 빼고 판단해요.',
        '브레이크를 잡은 뒤 이동하는 거리는 8 m예요.',
        '반응 거리 4 m와 제동 거리 8 m를 합치면 12 m로 정지선까지의 거리보다 길어요.',
      ],
      solution:
        '제동 거리는 4² ÷ (2 × 1) = 8 m예요. 먼저 움직인 4 m를 더하면 12 m라서 11 m 안에 멈추려면 속력을 낮춰야 해요.',
    },
  },
  battery: {
    immediate: {
      question:
        '마을 회관은 낮에 9 kWh를 발전하고 4 kWh를 써요. 배터리는 3 kWh까지 저장하고, 밤에 새로운 발전 없이 5 kWh를 써요. 밤에 몇 kWh가 부족할까요?',
      answers: ['0 kWh', '5 kWh', '2 kWh'],
      correct: 2,
      reasons: [
        '낮 전체 발전량이 밤 수요보다 크니 필요한 양을 항상 확보할 수 있어요.',
        '낮에 발전한 뒤 바로 쓰고 남은 양이 5 kWh예요.',
        '낮에 5 kWh가 남아도 3 kWh까지만 저장하니 밤 수요 5 kWh를 채우기에는 2 kWh가 모자라요.',
      ],
      solution:
        '낮에 남는 5 kWh 중에서 3 kWh만 저장해 밤에 쓸 수 있어요. 밤 수요 5 kWh에서 3 kWh를 빼면 2 kWh가 부족해요.',
    },
    delayed: {
      question:
        '작은 섬은 낮에 8 kWh를 발전하고 3 kWh를 씁니다. 배터리 용량은 2 kWh이고 밤 수요는 4 kWh예요. 밤에 새로 발전할 수 없다면 어느 변경으로 수요를 모두 채울 수 있나요?',
      answers: ['배터리 용량을 4 kWh로 늘린다.', '낮 발전량만 늘린다.', '밤 수요를 1 kWh만 줄인다.'],
      correct: 0,
      reasons: [
        '배터리가 가득 차도 발전량만 늘리면 남는 전기를 계속 저장할 수 있어요.',
        '낮에 발전한 뒤 바로 쓰고 남은 양이 5 kWh예요.',
        '낮에 남은 5 kWh 중 밤에 필요한 4 kWh를 저장할 수 있도록 배터리 용량을 높여요.',
      ],
      solution:
        '낮에 남는 양은 충분하지만 기존 배터리에는 2 kWh만 쌓여요. 4 kWh까지 저장할 수 있으면 밤 수요를 채울 수 있어요.',
    },
  },
}
