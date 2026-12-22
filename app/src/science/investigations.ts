import type { Guide } from './activities.ts'
import type { Topic } from './topic.ts'

export const predictions = { up: '커진다', down: '작아진다', same: '같다' }
export type Prediction = keyof typeof predictions
export const verdicts = {
  supports: '자료가 가설을 뒷받침해요',
  differs: '자료가 가설의 예측과 달라요',
  unclear: '이 자료만으로는 판단하기 어려워요',
}
export type Verdict = keyof typeof verdicts

type Design = {
  question: string
  choices: readonly [string, string, string]
  reason: string
}
function design(question: string, correct: string, other: string, another: string, reason: string): Design {
  return { question, choices: [correct, other, another], reason }
}

const designs: Record<string, Design> = {
  albedo: design(
    '표면의 반사율이 흡수 에너지에 주는 영향을 분리하려면 무엇을 비교할까요?',
    '같은 양의 빛을 받은 두 불투명한 표면에서 반사된 에너지를 각각 잰다.',
    '어두운 표면에 더 오랫동안 빛을 비춘 뒤 흡수량을 비교한다.',
    '한쪽은 투명한 유리로 바꾸고 통과한 빛까지 흡수량으로 센다.',
    '빛이 통과하지 않고 입사량이 같다면 반사된 에너지의 차이만큼 흡수량이 반대로 달라져요.',
  ),
  sampling: design(
    '표본화 빈도가 표본 수에 미치는 영향을 시험하려면 어떻게 녹음할까요?',
    '같은 소리를 2초 동안 녹음하고 초당 표본 수만 바꾼다.',
    '초당 표본 수는 유지하고 처음에는 1초, 다음에는 2초 녹음한다.',
    '초당 표본 수가 높은 쪽은 더 오래 녹음한다.',
    '표본 수는 기록 시간과 초당 표본 수 모두에 따라 달라져요. 시간을 같게 해야 표본화 빈도의 영향만 확인할 수 있어요.',
  ),
  water: design(
    '증발량 차이가 유출량에 미치는 영향을 알아내려면 어떤 두 유역을 비교할까요?',
    '같은 양의 비가 내리고 저장량 변화가 없는 유역에서 증발량만 다르게 한다.',
    '증발량이 많은 유역에 비를 더 많이 내리게 한다.',
    '한 유역에만 물을 가두는 저수지를 둔다.',
    '들어온 물은 증발하거나, 흘러나가거나, 그곳에 남아요. 강수량과 저장량 변화를 맞춘 뒤 증발량을 바꾸면 유출량 차이를 해석할 수 있어요.',
  ),
  catalyst: design(
    '효소에 따라 활성화 에너지가 달라지는지 어떤 모형으로 시험할까요?',
    '반응물과 생성물이 같은 경로에서 효소 종류만 바꾼다.',
    '효소마다 서로 다른 반응의 장벽을 비교한다.',
    '한 경로에는 효소가 있고 다른 경로에는 반응물의 양을 더 늘린다.',
    '같은 반응을 비교해야 장벽 높이 차이를 효소의 영향으로 해석할 수 있어요. 시작점과 끝점은 같습니다.',
  ),
  forecast: design(
    '어느 예보 모형의 기온 예측이 더 정확한지 검증할 자료를 고르세요.',
    '모든 모형이 예측한 같은 날의 실제 관측값을 쓴다.',
    '모형마다 예측이 잘 맞은 날만 골라 비교한다.',
    '실제 관측값 대신 모형 A의 예측값을 기준으로 삼는다.',
    '같은 날의 관측값을 기준으로 비교하면 각 모형의 오차를 같은 조건에서 잴 수 있어요. 여러 날을 추가하면 일반화할 근거가 강해져요.',
  ),
  bias: design(
    '표본에서 도시 쪽 비중만 바뀌면 평균이 어떻게 달라질지 시험하세요.',
    '도시와 농촌의 기온과 전체 표본 수를 고정하고 두 지역의 표본 비율만 바꾼다.',
    '도시의 비중을 높일 때 도시 기온도 높인다.',
    '농촌 표본만 두 번 재서 두 측정의 평균을 비교한다.',
    '기온을 고정한 채 지역별 비율을 바꿔야 평균이 얼마나 달라지는지 표본 구성의 영향으로 볼 수 있어요.',
  ),
  correlation: design(
    '물놀이 인원 차이와 판매량의 관계를 살펴볼 추가 자료를 고르세요.',
    '기온이 비슷하면서 물놀이 인원이 서로 다른 날의 판매량을 모은다.',
    '물놀이 인원이 많은 더운 날의 판매량만 추가한다.',
    '물놀이 인원이 비슷한 날 중 가장 덥고 가장 추운 날을 비교한다.',
    '기온은 물놀이 인원과 판매량 모두에 영향을 줄 수 있어요. 비슷한 기온끼리 비교하면 이 영향을 일부 통제할 수 있어요.',
  ),
  warning: design(
    '강수량 경보 기준을 고를 때 어떤 검증 계획이 적합할까요?',
    '같은 과거 날짜에서 기준만 바꾸고 놓친 위험과 불필요한 경보를 모두 센다.',
    '기준을 높이는 날은 실제로 위험했던 날짜를 빼고 계산한다.',
    '경보가 가장 적게 울린 설정을 가장 안전하다고 판정한다.',
    '기준을 높이면 경보 수는 줄지만 위험한 날을 더 놓칠 수 있어요. 같은 날짜로 두 종류의 오류를 비교해야 해요.',
  ),
  audit: design(
    '일부 측정값을 제외했을 때 평균이 달라지는 이유를 다른 사람이 확인하려면 무엇을 남길까요?',
    '원자료와 제외 기준을 남기고, 제외 전후 평균을 함께 공개한다.',
    '이상해 보이는 값을 지우고 남은 값으로 계산한 평균만 공개한다.',
    '반복한 횟수와 마지막 평균만 남긴다.',
    '어떤 값을 왜 뺐는지와 결과에 미친 영향을 확인하려면 원자료, 기준, 두 계산 결과가 모두 필요해요.',
  ),
  tower: design(
    '질량만 낙하 시간에 영향을 주는지 알아낼 실험을 설계하세요.',
    '같은 높이에서 두 공을 밀지 않고 진공 속에 놓는다.',
    '더 무거운 공을 더 높은 위치에서 놓는다.',
    '같은 높이에서 가벼운 공만 아래로 밀어 준다.',
    '높이와 처음 속도를 같게 두면 질량만 달라져요. 모형에서는 공기 저항도 없으므로 공의 모양이 영향을 주지 않아요.',
  ),
  table: design(
    '양쪽 원소로 가운데 원소의 질량을 예측해 검증하는 순서를 고르세요.',
    'Si와 Sn으로 예측값을 세운 뒤 처음 보는 Ge 관측값과 비교한다.',
    'Ge 관측값을 보고 난 뒤 일치하는 규칙을 만든다.',
    'Si를 두 번 재서 평균으로 Ge를 예측한다.',
    '예측을 만들 때 쓰지 않은 관측으로 검증해야 그 규칙이 새 자료에도 맞는지 확인할 수 있어요.',
  ),
  sealed: design(
    '기체가 생기는 반응 전후를 비교할 때 무엇을 저울에 올릴까요?',
    '반응 전후 모두 닫힌 용기 전체를 잰다.',
    '반응 뒤 뚜껑을 열고 남은 물질만 잰다.',
    '처음에는 용기 전체, 나중에는 고체만 잰다.',
    '닫힌 용기를 통째로 재면 기체도 빠지지 않고 포함돼요. 처음과 나중에 같은 경계 안의 물질을 비교해야 해요.',
  ),
  calibrate: design(
    '저울에 일정한 영점 오차가 있는지 확인할 계획을 고르세요.',
    '아무것도 올리지 않은 상태와 질량을 아는 추를 같은 저울로 잰다.',
    '질량을 모르는 두 물체의 측정값이 비슷한지 확인한다.',
    '추를 올릴 때마다 그 상태에서 저울을 0으로 맞춘다.',
    '참값과 표시값의 차이를 비교해야 해요. 빈 저울과 표준 추에서 오차가 같으면 일정한 영점 오차에 해당해요.',
  ),
  control: design(
    '빗면 각도 자체가 수레의 도달 시간에 영향을 주는지 알아보세요.',
    '같은 수레를 길이가 같은 빗면에서 밀지 않고 놓고 각도만 바꾼다.',
    '더 가파른 빗면에는 더 가벼운 수레를 쓴다.',
    '완만한 빗면에서만 수레를 밀어 준다.',
    '수레나 출발 속도도 도달 시간에 영향을 줘요. 같은 수레, 같은 길이, 정지 출발로 고정하면 경사 효과를 비교할 수 있어요.',
  ),
  safety: design(
    '완충 두께에 따라 평균 힘이 어떻게 달라지는지 비교할 시험을 고르세요.',
    '같은 물체를 같은 운동 에너지로 출발시키고, 모형에서 정지 거리만 바꾼다.',
    '더 두꺼운 매트를 통과하는 물체에는 더 큰 운동 에너지를 준다.',
    '정지 거리는 같게 유지하고 매트의 색만 바꾼다.',
    '처음 운동 에너지를 동일하게 맞추면 같은 에너지를 잃어요. 그 에너지를 더 긴 거리에 걸쳐 줄이면 평균 힘이 작아져요.',
  ),
  shade: design(
    '그늘 면적의 비율이 운동장 평균 표면 온도에 미치는 영향을 알아보세요.',
    '같은 재질에서 햇빛 아래 표면은 48°C, 그늘은 32°C로 고정하고 그늘 비율만 바꾼다.',
    '그늘이 많은 곳만 인조 잔디로 교체한다.',
    '그늘 쪽은 표면 온도를, 햇빛 쪽은 기온을 잰다.',
    '평균 표면 온도를 비교하려면 같은 재질과 표면 온도 기준이 필요해요. 그늘의 비율이 바뀌면 두 온도에 주는 가중치가 달라져요.',
  ),
  color: design(
    '필터의 색만 바뀌었을 때 빨간빛 투과율을 비교할 방법을 고르세요.',
    '같은 세기의 빨간빛을 같은 두께의 여러 필터에 비춘다.',
    '초록 필터에는 초록빛을, 파란 필터에는 파란빛을 비춘다.',
    '빨간 필터만 두 장 겹쳐 나머지 필터와 비교한다.',
    '광원과 두께가 바뀌면 투과율 차이를 필터 색에만 돌릴 수 없어요. 같은 빨간빛과 같은 두께로 비교하세요.',
  ),
  solarcar: design(
    '패널의 면적이 출력에 미치는 영향만 확인할 실험을 고르세요.',
    '그늘 없이 같은 빛과 같은 효율에서 패널 면적만 바꾼다.',
    '작은 패널은 그늘에 놓고 큰 패널만 햇빛에 둔다.',
    '큰 패널은 효율을 높이고 자동차의 속력만 잰다.',
    '빛의 세기와 변환 효율도 출력에 영향을 줘요. 이를 일정하게 두고 면적을 바꾸어 전기 출력을 비교할 수 있어요.',
  ),
  ai: design(
    '구름 분류 기준을 정하려면 어떤 오류를 살펴야 할까요?',
    '같은 영상에서 기준만 바꿔 오탐과 놓친 구름을 함께 센다.',
    '기준이 다를 때마다 전혀 다른 날의 영상으로 바꾼다.',
    '구름이 아닌 곳을 구름으로 판정한 횟수만 최소화한다.',
    '같은 영상에서 두 오류를 함께 세면 오탐을 줄이는 동안 실제 구름을 얼마나 놓치는지 알 수 있어요.',
  ),
}

// Use row indices so labels, readings and feedback always come from the same model.
const predictionRows: Record<string, readonly [number, number]> = {
  light: [0, 4],
  area: [1, 3],
  bits: [2, 3],
  cosmos: [0, 2],
  stars: [0, 4],
  salt: [0, 2],
  polymer: [0, 3],
  chip: [0, 3],
  throw: [0, 4],
  gravity: [0, 2],
  cells: [0, 2],
  osmosis: [2, 4],
  selection: [0, 4],
  cool: [0, 3],
  phase: [0, 3],
  sun: [0, 1],
  greenhouse: [0, 3],
  panel: [0, 3],
  outlier: [1, 4],
  incline: [1, 2],
  pendulum: [0, 2],
  kepler: [0, 3],
  noise: [0, 3],
  brake: [1, 3],
  coolroof: [0, 4],
  pixel: [0, 2],
  reuse: [0, 3],
}
const probeTopics = new Set(
  'echo units clock expansion helium fusion shell silicate carbon waves pair dna reduction neutral heat potential power efficiency drift swing rain lidar storage'.split(
    ' ',
  ),
)
const compareTopics = new Set(
  'resolution spectrum period ions lattice diode plates fall momentum impact strata eras variation richness habitat thermal limit wind induction battery repeat density insulate'.split(
    ' ',
  ),
)

export type Investigation =
  | { kind: 'design'; plan: Design; rows: number[] }
  | { kind: 'predict'; rows: readonly [number, number] }
  | { kind: 'measure' | 'compare' | 'read'; rows: number[] }

export function investigation(t: Topic, guide: Guide): Investigation {
  const pair = predictionRows[t.id]
  if (pair) return { kind: 'predict', rows: pair }
  const rows = t.settings.flatMap((condition, i) =>
    guide.evidence.some((value) => value === condition) ? [i] : [],
  )
  if (designs[t.id]) return { kind: 'design', plan: designs[t.id], rows }
  if (probeTopics.has(t.id)) return { kind: 'measure', rows }
  if (compareTopics.has(t.id)) return { kind: 'compare', rows }
  return { kind: 'read', rows }
}

export const investigationNames: Record<Investigation['kind'], string> = {
  measure: '모형 측정',
  predict: '변화 예측',
  compare: '조건 비교',
  design: '실험 설계',
  read: '자료 판독',
}

export function measuredChange(t: Topic, [from, to]: readonly [number, number]) {
  return Number((t.values[to] - t.values[from]).toFixed(4))
}

export function actualPrediction(t: Topic, rows: readonly [number, number]): Prediction {
  const difference = measuredChange(t, rows)
  return difference > 0 ? 'up' : difference < 0 ? 'down' : 'same'
}
