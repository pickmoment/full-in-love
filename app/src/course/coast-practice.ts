import { built } from '../project/generation.ts'
import { kitFor, makeKit, putKit, readKit } from '../project/kit.ts'
import { file, loadTemplate, project, type Project } from '../project/model.ts'
import { jumpPath, makeSideMap, mapIssues, type SideMap } from '../project/side-map.ts'

export const coastTitle = '달빛 해안의 마지막 배'
const path = 'assets/coast.lua'
const reference = makeSideMap()
const targets = [...reference.platforms, ...reference.markers]
const target = (id: string) => targets.find((item) => item.id === id)!

export const coastSteps = [
  {
    title: '해안을 세 화면으로 늘리기',
    path,
    task: '축소 지도 아래의 큰 그림이 한 화면이에요. ‘지도 크기와 점프 설정’을 펼쳐 지도 너비를 1280에서 1920으로 바꾸고 Enter를 누르세요.',
    tip: '한 화면은 640×360px예요. 오른쪽으로 갈수록 X가 커지고 아래로 갈수록 Y가 커져요. 지도를 늘려도 놓아 둔 물체의 좌표는 그대로예요.',
    check: '축소 지도 오른쪽에 선착장을 그릴 빈 화면이 생겼나요?',
  },
  {
    title: '첫 틈을 건널 수 있게 고치기',
    target: target('beach'),
    path,
    task: '지면 beach를 선택하고 ‘점프 궤적’을 보세요. 첫 틈이 너무 넓어요. 오른쪽 분홍 네모를 다섯 칸 늘려 너비를 420에서 520으로 맞추세요.',
    tip: '발판의 ‘너비’에 520을 입력해도 돼요. ‘여기서 시험’을 누르고 →와 Space를 함께 눌러 건너세요. Esc로 돌아올 수 있어요.',
    check: '틈이 160px에서 60px로 줄고 ‘추락 예상’이 ‘착지 · flag-road’로 바뀌나요?',
  },
  {
    title: '높은 길을 위한 점프 조정',
    path,
    task: '물체 목록에서 지면 cliff를 고르고 점프 방향을 ‘제자리’로 바꾸세요. ‘지도 크기와 점프 설정’에서 점프 초속을 345에서 405로 높이세요.',
    tip: '이동 속도 120, 중력 850은 그대로 두세요. 초속은 뛰어오르는 순간의 속도예요. 중력은 위로 가는 속도를 조금씩 줄여요.',
    check: '절벽 윗면은 Y 180이에요. 궤적 꼭대기가 네 칸 위인 Y 100보다 높아졌나요?',
  },
  {
    title: '추락해도 돌아올 깃발',
    target: target('flag'),
    path,
    task: '축소 지도 가운데를 누르세요. ‘깃발’을 골라 두 번째 지면의 X 860, Y 220을 누르세요. 선택한 뒤 X와 Y를 숫자로 고칠 수 있어요.',
    tip: '‘전체 시험’에서 첫 틈을 건너 깃발을 지난 뒤 점프하지 말고 그대로 걸어 보세요. 발이 추락선 아래까지 내려가면 부활해요.',
    check: '처음으로 돌아가지 않고 깃발에서 다시 시작하나요? 이미 모은 보석도 남아 있어야 해요.',
  },
  {
    title: '절벽 위에 숨은 길 만들기',
    target: target('high'),
    path,
    task: '가운데 화면에서 ‘공중 발판’을 선택하세요. 절벽 위 X 1080, Y 100에서 오른쪽으로 여섯 칸 끌어 너비 120의 발판을 만드세요.',
    tip: '한 번 누른 뒤 X, Y, 너비를 입력해도 돼요. 아래 지면 cliff를 선택하고 출발 X 1140에서 방향을 ‘제자리’로 맞춰 보세요.',
    check: '‘여기서 시험’에서 Space를 누르면 아래에서 발판을 통과하고 내려올 때 윗면에 착지하나요?',
  },
  {
    title: '높은 길에 세 번째 보석 놓기',
    target: target('gem-c'),
    path,
    task: '‘보석’을 선택하고 새 발판의 가운데인 X 1140에서 윗면보다 살짝 위를 누르세요. 보석의 중심을 Y 86에 맞추세요.',
    tip: '발판 위 여행자의 가슴은 발보다 14px 높아요. 윗면 가까이에 놓으면 자동으로 그 높이에 붙어요.',
    check: '아래로 걸어갈 때는 보석이 남고 제자리 점프로 높은 길에 오르면 얻을 수 있나요?',
  },
  {
    title: '바다 위에 징검다리 놓기',
    target: target('stone'),
    path,
    task: '축소 지도 맨 오른쪽을 누르세요. ‘공중 발판’으로 X 1340, Y 220에서 오른쪽으로 열한 칸을 그리세요. 너비는 220이에요.',
    tip: '절벽 끝은 X 1280, Y 180이에요. 새 발판은 60px 떨어져 있고 40px 낮아요. cliff에서 방향을 오른쪽으로 바꿔 궤적을 보세요.',
    check: '절벽 끝보다 20px 앞인 X 1260에서 뛰면 징검다리에 착지하나요?',
  },
  {
    title: '지도 끝에 선착장 그리기',
    target: target('pier'),
    path,
    task: '마지막 화면에서 ‘지면’을 선택하세요. X 1620, Y 220에 놓고 너비를 300으로 맞춰 오른쪽 끝까지 채우세요.',
    tip: '지면과 공중 발판은 윗면에서 똑같이 착지해요. 지면은 아래가 꽉 차서 육지처럼 보여요. 징검다리를 선택한 뒤 ‘여기서 시험’으로 건너 보세요.',
    check: '마지막 틈도 60px인가요? 해안 끝에 가까워지면 카메라가 멈추고 여행자만 움직여요.',
  },
  {
    title: '배를 선착장으로 옮기기',
    target: target('goal'),
    path,
    task: '마지막 화면에서 ‘도착점’을 고른 뒤 선착장 위 X 1800, Y 220을 누르세요. 절벽에 있던 도착점이 이동해요.',
    tip: '‘전체 시험’으로 처음부터 걸어 보세요. →로 달리며 지면 끝 한 칸 앞에서 Space를 누르세요. 보석은 선택 사항이고 배 앞에 발을 디디면 완주해요.',
    check: '절벽에서 게임이 끝나지 않고 징검다리를 건너 선착장까지 갈 수 있나요?',
  },
  {
    title: '두 길로 마지막 배에 도착하기',
    path: '',
    task: '‘현재 게임 실행’을 누르세요. 첫 판은 아래 길로 가고, 다음 판은 절벽 가운데에서 →를 놓고 Space로 뛰어 높은 보석도 모아 보세요.',
    tip: '← →로 걷고 Space로 점프해요. 화면을 누르면 그곳까지 걷고 위쪽을 누르면 점프해요. R로 다시 출발하거나 도착 후 Enter를 누르세요.',
    check:
      '아래 길은 보석 2개, 높은 길은 3개로 완주하나요? 별도 실행기에서 두 경로와 깃발 부활, 새 판을 검사해요.',
  },
]

export async function coastProject(load = loadTemplate) {
  const paths = ['main.lua', 'conf.lua', 'assets/ko.ttf', 'licenses/NotoSansKR.txt']
  const files = await Promise.all(
    paths.map(async (name, i) => file(name, await load('templates/' + (i < 2 ? 'coast/' : 'story/') + name))),
  )
  const p = project(coastTitle, files)
  p.licenses = [paths[3]]
  // Start with a valid two-screen level, so the first gap can be tested before any edits.
  const doc = makeKit(p, 'side', path)
  const map = doc.data
  if (map.kind !== 'side') throw Error('횡스크롤 지도를 만들 수 없어요.')
  map.width = 1280
  map.jump = 345
  map.platforms = map.platforms.filter((p) => ['beach', 'flag-road', 'cliff'].includes(p.id))
  map.platforms[0].w = 420
  map.markers = map.markers.filter((m) => m.type !== 'flag' && m.id !== 'gem-c')
  const goal = map.markers.find((m) => m.type === 'goal')!
  goal.x = 1200
  goal.y = 180
  return built(putKit(p, doc))
}

function checkLayout(d: SideMap, index: number) {
  // Compare the geometry, not the editor-assigned IDs. Recreated pieces are valid too.
  const platform = (x: number, y: number, w: number, floating: boolean) =>
    d.platforms.find((p) => p.x === x && p.y === y && p.w === w && p.floating === floating)
  const marker = (type: string, x: number, y: number) =>
    d.markers.some((m) => m.type === type && m.x === x && m.y === y)
  const count = (type: string) => d.markers.filter((m) => m.type === type).length
  switch (index) {
    case 0:
      if (d.width !== 1920) return '지도 너비를 640 × 3인 1920으로 맞추세요.'
      break
    case 1: {
      if (!platform(0, 220, 520, false)) return '첫 지면을 X 0, Y 220, 너비 520으로 맞추세요.'
      const road = platform(580, 220, 360, false)
      if (!road) return '두 번째 지면을 X 580, Y 220, 너비 360으로 되돌리세요.'
      if (jumpPath(d, { x: 500, y: 220 }, 1).landed !== road.id)
        return '첫 점프가 두 번째 지면에 닿지 않아요. 중간에 다른 발판이 있거나 이동 설정이 바뀌었는지 확인하세요.'
      break
    }
    case 2:
      if (d.speed !== 120 || d.jump !== 405 || d.gravity !== 850)
        return '이동 속도 120, 점프 초속 405, 중력 850으로 맞추세요.'
      if (!platform(1000, 180, 280, false)) return '절벽 지면을 X 1000, Y 180, 너비 280으로 되돌리세요.'
      break
    case 3:
      if (count('flag') !== 1 || !marker('flag', 860, 220)) return '깃발 한 개를 X 860, Y 220에 놓으세요.'
      break
    case 4: {
      const high = platform(1080, 100, 120, true)
      if (!high) return '공중 발판을 X 1080, Y 100, 너비 120으로 맞추세요.'
      if (jumpPath(d, { x: 1140, y: 180 }, 0).landed !== high.id)
        return '절벽에서 높은 발판까지 제자리로 뛸 수 있도록 절벽 위치와 점프 설정을 확인하세요.'
      break
    }
    case 5:
      if (!marker('gem', 260, 206) || !marker('gem', 760, 206))
        return '아래 길의 보석 두 개를 X 260과 760, Y 206에 놓으세요.'
      if (count('gem') !== 3 || !marker('gem', 1140, 86))
        return '보석은 모두 세 개예요. 마지막 보석을 X 1140, Y 86으로 맞추세요.'
      break
    case 6:
      if (!platform(1340, 220, 220, true)) return '징검다리는 X 1340, Y 220, 너비 220인 공중 발판이에요.'
      break
    case 7:
      if (!platform(1620, 220, 300, false)) return '선착장은 X 1620, Y 220, 너비 300인 지면이에요.'
      break
    case 8: {
      const issue = mapIssues(d)[0]
      if (issue) return issue.message
      if (!marker('goal', 1800, 220)) return '도착점을 선착장 위 X 1800, Y 220으로 옮기세요.'
      if (!marker('start', 100, 220)) return '시작점을 해변의 X 100, Y 220으로 되돌리세요.'
      if (d.platforms.length !== 6)
        return '지면 네 개와 공중 발판 두 개만 남기세요. 겹친 발판은 물체 목록에서 찾을 수 있어요.'
      break
    }
  }
}

export function coastStatus(p: Project, index: number) {
  const group = kitFor(p, path)
  const entry = p.files.find((f) => f.path === group?.sourcePaths[0])
  const result = (message: string, ready = false) => ({ entry, path, message, ready })
  if (!group || !entry) return result('횡스크롤 월드맵 원본을 찾을 수 없어요. ' + path)
  if (group.status !== 'ready') return result(group.error || '지도를 게임에 반영하고 있어요…')
  const { data } = readKit(p, group)
  if (data.kind !== 'side') return result('횡스크롤 월드맵을 열어 주세요.')
  const problem = checkLayout(data, index)
  if (problem) return result(problem)
  return result('편집한 해안을 게임에 반영했어요.', true)
}

// Drive the game's public callbacks in the isolated checker. Never change the learner's live run.
export const coastTest = `
local walking = true
love.keyboard.isDown = function(key) return walking and key == "right" end
local function cross(high)
  local r = coast.runner
  expect("해변에서 출발", r.x, 100)
  expect("보석 총수", coast.total, 3)
  expect("빈 가방", #r.collected, 0)
  expect("추락 기록 초기화", r.falls, 0)
  local climbed = false
  for frame = 1, 1500 do
    if r.won then break end
    if r.grounded then
      if high and r.x == 1140 and not climbed then
        walking = false
        climbed = true
        love.keypressed("space")
      else
        walking = true
        if r.x == 500 or (r.x == 920 and (high or r.falls > 0)) or r.x == 1260 or r.x == 1540 then
          love.keypressed("space")
        end
      end
    end
    local falls = r.falls
    love.update(1/60)
    if r.falls ~= falls then
      expect("깃발에서 다시 출발", r.x, 860)
      expect("깃발에서 보석 유지", #r.collected, 2)
    end
  end
  expect("깃발 위치", r.spawn.x, 860)
  expect("깃발 부활 횟수", r.falls, high and 0 or 1)
  expect(high and "높은 길 완주" or "아래 길 완주", r.won, true)
  expect("도착 위치", r.x >= 1788 and r.x <= 1812, true)
  expect("선착장의 보석 수", #r.collected, high and 3 or 2)
  expect("마지막 화면", coast:cameraX(r.x), 1280)
  love.draw()
end
love.draw()
cross(false)
love.keypressed("return")
cross(true)
love.keypressed("r")
expect("해변으로 돌아오기", coast.runner.x, 100)
expect("새 판의 보석", #coast.runner.collected, 0)
expect("새 판의 깃발", coast.runner.spawn.x, 100)
expect("완주 상태 초기화", coast.runner.won, false)
`
