import { kitFor, readKit } from '../project/kit.ts'
import { loadTemplate, type Project } from '../project/model.ts'

export const balanceTitle = '심해 우체국의 인장 공방'
const path = 'assets/catalog.lua'

export const balanceSteps = [
  {
    title: '작살의 위력과 가격 맞추기',
    path,
    task: '규칙 표에서 작살(blade)을 선택하세요. 표 아래에서 위력을 6에서 7로, 구입 가격을 4에서 5로 높이세요. 숫자를 입력하고 Enter를 누르면 적용돼요.',
    tip: '위력은 발동할 때 쓰이고 가격은 부두에서 사는 데 필요한 돈이에요. 같은 ID를 쓰는 모든 릴의 작살이 함께 바뀌어요.',
    check: '시작 릴 편집을 펼치면 종지기의 첫 칸 네 곳에 모두 작살 · 7이 보이나요?',
  },
  {
    title: '행을 복제해 파도창 만들기',
    path,
    task: '작살 행을 선택해 ‘행 복제’를 누르세요. 새 행의 ID에 tide를 입력하고 Enter를 누르세요. 이름은 파도창, 위력은 9, 구입 가격은 7로 바꾸세요.',
    tip: '분류는 blade를 유지하세요. ID가 달라 별개의 인장이지만 분류가 같아 작살 옆에서 연결돼요. 실수로 원본을 바꿨다면 실행 취소로 돌아가세요.',
    check: '규칙 검색에 blade를 넣어 보세요. 작살, 쌍작살, 파도창이 서로 다른 ID로 보이나요?',
  },
  {
    title: '부두의 희귀 인장 설계하기',
    path,
    task: '파도창을 선택해 상점 가중치를 3으로 낮추세요. ‘가중치 분포’를 켜고 검색어를 blade로 바꿨다가 지워 보세요.',
    tip: '비율은 검색 결과 안에서 계산해요. 작살 12, 쌍작살 3, 파도창 3이면 파도창은 3/18이에요. 검색을 지우면 다른 분류도 분모에 들어가요.',
    check: '기본 표에서 blade로 검색하면 파도창은 16.7%예요. 가중치가 4 이하라 게임에서는 희귀로 표시돼요.',
  },
  {
    title: '축전과 메아리로 공격 잇기',
    path,
    task: '‘시작 릴 편집’을 펼쳐 시작 장비를 종지기로 고르세요. 아래쪽 네 릴의 1번 칸을 왼쪽부터 축전, 작살, 파도창, 메아리로 맞추고 ‘실험 초기화’를 누르세요.',
    tip: '축전 6이 작살 7에 더해져 13, 파도창은 9 × 2, 메아리는 앞의 분류를 따라 5 × 3이에요. 종지기는 연결마다 공격 3을 더해요.',
    check:
      '연결 2회, 공격 52가 나오나요? 실험 초기화는 표시 위치와 고정만 되돌려요. 편집한 칸은 그대로 남아요.',
  },
  {
    title: '릴에서 파도창이 나올 확률 바꾸기',
    path,
    task: '종지기 3번 릴의 2번 칸에도 파도창을 넣으세요. 1·2·4번 릴을 고정하고 ‘한 번 돌리기’로 3번만 돌려 보세요.',
    tip: '릴은 여섯 칸을 똑같은 확률로 뽑아요. 상점 가중치가 낮아도 이 릴에 두 칸을 차지하면 2/6이에요. 화살표로 1번과 2번 칸을 오가며 공격을 비교해 보세요.',
    check: '3번 릴 아래 파도창 비율이 33.3%인가요? 몇 번만 돌렸을 때의 실제 횟수는 매번 다를 수 있어요.',
  },
  {
    title: '갑각 기사에게 방어와 반격 달기',
    path,
    task: '시작 장비를 갑각 기사로 바꾸세요. 네 릴의 1번 칸을 왼쪽부터 갑판, 메아리, 방패타, 붕대로 설정하고 ‘실험 초기화’를 누르세요.',
    tip: '갑판 7과 메아리 5 × 2로 방어 17을 얻어요. 방패타는 그 절반에서 소수점을 버린 8을 위력 5에 더해요. 장비 방어 3은 마지막에 붙어요.',
    check: '공격 13, 방어 20, 회복 4가 나오나요? 종지기로 돌아가 공격 조합이 그대로인지도 확인하세요.',
  },
  {
    title: '새 항해에서 두 장비 시험하기',
    path: '',
    task: '게임을 실행하고 Enter로 새 항해를 시작하세요. 1로 종지기를 고르고 3번 릴에서 파도창을 찾아보세요. T로 제목에 돌아가 Enter와 2로 갑각 기사도 시험하세요.',
    tip: '새 항해는 릴을 무작위로 돌려요. 편집기의 실험 초기화와 달라요. 연습 모드는 정해진 예시를 쓰고 이어하기는 저장 당시의 장비를 불러와요.',
    check:
      '검사에서는 두 장비를 각각 첫 칸에 맞춰 발동 결과를 비교해요. 직접 플레이할 때는 숫자로 고정하고 R로 다시 돌린 뒤 Space로 발동하세요.',
  },
]

export async function balanceProject(load = loadTemplate) {
  const { masterProject } = await import('./master/project.ts')
  const p = await masterProject('reels', true, load)
  return { ...p, name: balanceTitle }
}

export function balanceStatus(p: Project, index: number) {
  const group = kitFor(p, path)
  const entry = p.files.find((f) => f.path === group?.sourcePaths[0])
  const result = (message: string, ready = false) => ({ entry, path, message, ready })
  if (!group || !entry) return result('인장 규칙 표의 편집 원본을 찾을 수 없어요.')
  if (group.status !== 'ready') return result(group.error || '규칙 표를 게임에 반영하고 있어요…')
  const { data } = readKit(p, group)
  if (data.kind !== 'catalog' || !data.reels) return result('시작 릴이 있는 인장 규칙 표를 열어 주세요.')
  const row = (id: string) => data.rows.find((r) => r.id === id)
  const blade = row('blade')
  const tide = row('tide')
  const [bell, armor] = data.reels
  const first = (kit: string[][], ids: string[]) => ids.every((id, i) => kit[i][0] === id)
  const original = (id: string, power: number) => row(id)?.tag === id && row(id)?.power === power
  switch (index) {
    case 0:
      if (!blade || blade.tag !== 'blade') return result('작살의 ID와 분류를 모두 blade로 유지하세요.')
      if (blade.power !== 7 || blade.cost !== 5) return result('작살의 위력은 7, 구입 가격은 5로 맞추세요.')
      return result('작살을 쓰는 모든 릴에 위력 7이 적용됐어요.', true)
    case 1:
      if (!tide) return result('복제한 행의 ID를 tide로 바꾸고 Enter를 누르세요.')
      if (tide.name !== '파도창' || tide.tag !== 'blade')
        return result('tide 행의 이름은 파도창, 분류는 blade로 맞추세요.')
      if (tide.power !== 9 || tide.cost !== 7) return result('파도창의 위력은 9, 구입 가격은 7로 맞추세요.')
      return result('작살과 연결할 수 있는 파도창을 만들었어요.', true)
    case 2:
      if (tide?.weight !== 3) return result('파도창의 상점 가중치를 3으로 맞추세요.')
      return result('파도창을 부두의 희귀 인장으로 설정했어요.', true)
    case 3:
      if (!first(bell, ['charge', 'blade', 'tide', 'echo']))
        return result('종지기의 1번 칸 네 곳에 축전 → 작살 → 파도창 → 메아리를 놓으세요.')
      if (!original('charge', 6) || !original('echo', 5))
        return result('축전(charge)은 위력 6, 메아리(echo)는 위력 5로 복원하세요.')
      return result('종지기의 첫 줄에 두 번 연결되는 조합을 넣었어요.', true)
    case 4:
      if (
        bell[2][0] !== 'tide' ||
        bell[2][1] !== 'tide' ||
        bell[2].filter((id) => id === 'tide').length !== 2
      )
        return result('종지기 3번 릴의 1·2번 칸에만 파도창을 놓으세요.')
      return result('3번 릴에서 파도창이 나올 확률은 2/6이에요.', true)
    case 5:
      if (!first(armor, ['ward', 'echo', 'smash', 'heal']))
        return result('갑각 기사의 첫 줄을 갑판 → 메아리 → 방패타 → 붕대로 맞추세요.')
      if (!original('ward', 7) || !original('smash', 5) || !original('heal', 4))
        return result('갑판(ward) 7, 방패타(smash) 5, 붕대(heal) 4로 분류와 위력을 복원하세요.')
      return result('갑각 기사에게 방어를 반격에 쓰는 조합을 넣었어요.', true)
    default:
      return result('현재 게임을 실행해 두 장비의 발동 결과를 확인하세요.')
  }
}

// Test equipped reels at known positions without depending on the player's random spin.
export const balanceTest = `
local catalog = require("assets.catalog")
local tide = catalog:get("tide")
expect("파도창 등급", rules.rarity(tide), "희귀")
expect("파도창의 첫 부두 가격", rules.price(tide.cost, 1), 7)
local function equipped(kit)
  local s = rules.new(101)
  rules.equip(s, kit)
  s.pos = {1,1,1,1}
  return s
end
local bell = equipped(1)
expect("종지기 파도창", rules.at(bell,3,0).id, "tide")
expect("이웃 칸의 파도창", rules.at(bell,3,1).id, "tide")
local attack = rules.preview(bell)
expect("연결 횟수", attack.links, 2)
expect("종지기 공격", attack.attack, 52)
rules.resolve(bell,ui)
expect("첫 전투 승리", bell.phase, "shop")
local armor = equipped(2)
armor.hp = armor.hp - 10
local defense = rules.resolve(armor,ui)
expect("갑각 기사 공격", defense.attack, 13)
expect("갑각 기사 방어", defense.guard, 20)
expect("갑각 기사 회복", defense.recover, 4)
expect("첫 반격 방어", defense.taken, 0)
`
