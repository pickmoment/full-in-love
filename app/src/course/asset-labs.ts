import { type AssetLabId, type Entry, type Project } from '../project/model.ts'
import { assetStatus, assetSteps, assetTest, assetTitle, courseAssetPath } from './asset-practice.ts'
import { mediaProject, mediaStatus, mediaSteps, mediaTitle } from './media-practice.ts'
import { islandProject, islandStatus, islandSteps, islandTest, islandTitle } from './island-practice.ts'
import { balanceProject, balanceStatus, balanceSteps, balanceTest, balanceTitle } from './balance-practice.ts'
import { coastProject, coastStatus, coastSteps, coastTest, coastTitle } from './coast-practice.ts'
import type { Marker, Platform } from '../project/side-map.ts'

type Practice = {
  title: string
  topic: string
  intro: string
  outcome: string
  challenge?: string
  steps: readonly {
    target?: Marker | Platform
    title: string
    path: string
    task: string
    tip?: string
    check: string
  }[]
  status: (
    p: Project,
    index: number,
  ) => {
    entry: Entry | undefined
    path: string
    ready: boolean
    message: string
  }
  test: string
}

const basic: Practice = {
  title: assetTitle,
  topic: '기본기 3부',
  intro:
    '탐사차가 모은 표본으로 채집 게임을 만들어요. 에셋은 게임이 불러오는 그림과 소리예요. 원본을 고치면 아래 경로의 게임 파일도 바뀌어요.',
  outcome: '다섯 에셋을 하나의 게임에 연결했어요.',
  steps: assetSteps,
  status: (p, i) => assetStatus(p, assetSteps[i].path),
  test: assetTest,
}

type AssetLab = Practice & { create: () => Promise<Project>; focus: string }
export const assetLabs: Record<AssetLabId, AssetLab> = {
  media: {
    title: mediaTitle,
    topic: '그림과 소리',
    focus: '픽셀 확대 · 프레임 복제 · 효과음 레이어 · 음악 트랙과 반복 구간 · 시각 효과',
    intro:
      '표본을 하나 채집해 보고 눈과 귀에 어떤 신호가 먼저 닿는지 살펴보세요. 그림이 멈추는 순간과 소리, 빛이 퍼지는 시점을 직접 조절해요.',
    outcome: '채집 순간에 애니메이션과 효과음을 겹치고 배경음악의 도입부와 반복 구간을 나눴어요.',
    challenge:
      '두 번째 음의 시작 지연을 320ms로 바꿔 보세요. 충격파를 몇 초에 시작해야 두 신호가 다시 맞을까요?',
    create: mediaProject,
    steps: mediaSteps,
    status: mediaStatus,
    test:
      `
expect("한 번만 재생할 도입부", intro ~= nil, true)
expect("보석의 프레임 수", #clip.frames, 5)
expect("프레임 표시 시간", clip.frames[1].duration, 0.1)
expect("표본의 해상도", gem:getWidth(), 32)
` + assetTest,
  },
  island: {
    title: islandTitle,
    topic: '월드와 이벤트',
    focus: '캐릭터 데이터 · 타일셋과 충돌 · 판정 영역 · 오브젝트 배치 · 게이지와 대사 · 이벤트와 조명',
    intro:
      '여행자가 보석 세 개를 모으면 끝나는 게임이에요. 물길을 건너 네 번째 보석을 줍고 축제를 여는 모험으로 바꿔 보세요.',
    outcome: '네 번째 보석까지 가는 길을 만들고 획득 판정과 화면 안내, 축제 대사를 연결했어요.',
    challenge:
      '보석을 한 개 더 놓고, 다섯 번째 보석을 모았을 때 축제가 시작되도록 고쳐 보세요. 시작 대사와 게이지에 같은 수가 보이나요?',
    create: islandProject,
    steps: islandSteps,
    status: islandStatus,
    test: islandTest,
  },
  balance: {
    title: balanceTitle,
    topic: '규칙 표와 시작 릴',
    focus: '위력과 가격 · 행 복제 · 상점 가중치 · 장비별 인장 배치 · 릴 조합 실험',
    intro:
      '심해 우체국에서 인장은 릴 한 칸에 들어가는 그림이에요. 인장의 능력과 상점 가격을 바꾸고, 두 장비의 첫 전투를 다르게 설계해 보세요.',
    outcome: '새 인장을 만들고 상점에서 등장할 확률과 장비별 시작 릴을 조정했어요.',
    challenge:
      '항해사의 릴에도 파도창을 넣어 보세요. 상점 가중치를 그대로 두고 한 릴에서 파도창이 절반의 확률로 나오게 할 수 있나요?',
    create: balanceProject,
    steps: balanceSteps,
    status: balanceStatus,
    test: balanceTest,
  },
  harbor: {
    title: coastTitle,
    topic: '횡스크롤 월드맵',
    focus: '지도 확장 · 점프 궤적과 착지 · 깃발 부활 · 공중 발판과 보석 · 두 경로 완주',
    intro:
      '마지막 배가 절벽에서 먼 선착장으로 옮겨 가요. 여행자가 배를 놓치지 않도록 끊긴 해변을 잇고, 높은 길에는 보석을 숨겨 보세요.',
    outcome:
      '세 화면을 잇고 깃발에서 다시 출발할 수 있게 했어요. 아래 길과 숨은 길로 같은 배에 도착할 수 있어요.',
    challenge:
      '절벽 위의 발판을 보석과 함께 옮겨 보세요. 점프 초속을 낮추면 어느 높이까지 닿을까요? 궤적으로 예상하고 구간 시험으로 확인하세요.',
    create: coastProject,
    steps: coastSteps,
    status: coastStatus,
    test: coastTest,
  },
}

export async function assetLabProject(id: AssetLabId): Promise<Project> {
  const lab = assetLabs[id]
  const p = await lab.create()
  return { ...p, name: lab.title, assetLab: { id, completed: 0 } }
}

export function assetPractice(p: Project): Practice {
  return p.assetLab ? assetLabs[p.assetLab.id] : basic
}

// Several consecutive lessons can edit the same source. Opening one never changes the saved step.
export function practiceEntry(p: Project, index = p.assetLab?.completed ?? p.assetCourse) {
  if (index === undefined) return
  const path = assetPractice(p).steps[index]?.path
  if (!path) return
  const output = courseAssetPath(p, path)
  const source = p.assets.find((a) => a.outputPaths[0] === output)?.sourcePaths[0]
  return p.files.find((f) => f.path === source)
}
