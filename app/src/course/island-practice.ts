import { built, groupFor, putArt, readArt, strip } from '../project/art.ts'
import { designFor, illustration } from '../project/illustration.ts'
import { kitFor, putKit, readKit } from '../project/kit.ts'
import { loadTemplate, type Project } from '../project/model.ts'
import { png } from '../project/png.ts'
import { workshop } from '../project/workshop.ts'
import { cell, paintWorld, type World } from '../project/world.ts'

export const islandTitle = '달빛 섬의 네 번째 보석'
const map = 'assets/island.lua'
const gems = 'assets/gems.png'
const tiles = 'assets/autumn.png'

export const islandSteps = [
  {
    title: '여행자의 발걸음',
    path: 'assets/party.lua',
    task: '먼저 게임을 실행해 Enter로 출발하고 방향키로 걸어 보세요. 편집기에서 traveler 행의 이동 속도를 130에서 180으로 높이세요.',
    tip: '에셋의 ‘사용처 확인’에서 traveler.png를 찾으면 이 캐릭터 표와 연결된 걸 볼 수 있어요. 속도는 1초에 이동하는 픽셀 수예요.',
    check: '다시 실행해 같은 길을 걸어 보세요. 그림 크기는 그대로인데 보석에 더 빨리 닿나요?',
  },
  {
    title: '타일셋에서 흙길 꺼내기',
    path: map,
    task: '‘칠하기’에서 흙길을 누르고 ‘흙길 타일 그림’을 펼치세요. 준비된 assets/autumn.png를 선택하고 한 칸 16px, 열 1, 행 0을 지정하세요.',
    tip: '타일셋은 작은 그림 여러 개를 묶은 한 장의 이미지예요. 왼쪽 위가 0열 0행이라 두 번째 칸이 흙길이에요.',
    check: '지도의 흙길 전체가 새 무늬로 바뀌었나요? 16px 그림이 월드 한 칸인 20px로 확대돼요.',
  },
  {
    title: '물 위에 징검다리 놓기',
    path: map,
    task: '시작점에서 세 칸 아래에 가로로 난 물길을 찾으세요. ‘충돌 해제’를 고르고 가운데 물 한 칸만 누르세요.',
    tip: '캔버스 아래에서 24열 16행인지 확인하세요. 다른 칸까지 열었다면 ‘충돌 추가’로 닫으세요. 물 그림을 지울 필요는 없어요.',
    check: '시작점에서 ↓를 누르면 물을 건너고, 한 칸 옆으로 비켜서 내려가면 멈추나요?',
  },
  {
    title: '반짝여도 일정한 판정 영역',
    path: gems,
    task: '‘기준점 · 판정 영역’을 열고 ‘판정 영역 그리기’로 중심을 감싸는 작은 사각형을 그리세요. ‘모든 프레임에 복사’를 누르세요.',
    tip: '기준점은 X 8, Y 8로 두세요. 숫자로 맞출 때는 영역 W와 H를 먼저 10으로 줄인 뒤 X와 Y를 3으로 바꾸세요.',
    check: '프레임마다 보석의 높이는 달라져도 판정 영역이 같은 자리에 남나요?',
  },
  {
    title: '물길 너머에 보석 놓기',
    path: map,
    task: '‘그림 배치’에서 assets/gems.png를 골라 ‘캐릭터 추가’를 한 번 누르세요. 새 보석을 X 490, Y 390에 놓고 ‘애니메이션 재생’을 켜세요.',
    tip: '24열 19행의 흙길 가운데예요. 배율을 1.75로 맞추면 다른 보석과 같은 크기가 돼요. 실행 후 물길 위쪽 세 개부터 모아 보세요.',
    check:
      '보석이 아직 하나 남았는데 완료 대사가 떴나요? 게임이 몇 개에서 끝나는지 정하는 곳을 다음 단계에서 고쳐요.',
  },
  {
    title: '게이지와 승리 조건 맞추기',
    path: 'assets/hud.lua',
    task: '‘편집할 위젯’에서 gems 게이지를 고르고 최댓값을 3에서 4로 바꾸세요. 현재값은 0으로 두세요.',
    tip: '이 게임은 main.lua에서 count == hud.byId.gems.max일 때 끝나요. 게이지의 최댓값을 승리 조건으로도 쓰고 있어요.',
    check: '3 / 4에서도 계속 걸을 수 있고 마지막 보석을 얻으면 4 / 4가 되나요?',
  },
  {
    title: '길 안내와 축제 대사',
    path: 'assets/guide.lua',
    task: '‘편집할 장면’에서 welcome과 win을 차례로 고르세요. welcome 대사에 “물길 건너까지 보석 네 개를 찾아주세요.”, win 대사에 “달빛 축제가 시작돼요!”를 써 보세요.',
    tip: '자유롭게 써도 돼요. 안내에는 “네 개” 또는 “4개”와 물길이나 강을, 결말에는 “축제”를 넣으세요. 장면 ID는 유지하세요.',
    check:
      '‘이 장면 재생’으로 두 대사를 읽어 보세요. 처음 온 사람도 목표와 마지막 보석을 찾을 곳을 알 수 있나요?',
  },
  {
    title: '획득 순간에 소리와 빛 연결하기',
    path: 'assets/reward.lua',
    task: '표시 문구를 “달빛 +1”로 바꾸세요. 이벤트 소리에 assets/bell.wav, 이벤트 효과에 assets/shine.lua가 연결된 것을 확인하고 ‘이벤트 테스트’를 누르세요.',
    tip: '실행 조건은 ‘게임 코드에서 호출’로 두세요. 게임이 보석을 주웠을 때만 여행자의 화면 위치에서 이벤트를 재생해요.',
    check:
      '게임에서 획득할 때마다 소리와 빛, 문구가 함께 나오나요? 빈 자리를 다시 지나도 점수는 그대로여야 해요.',
  },
  {
    title: '여행자를 따라가는 조명',
    path: 'assets/lantern.lua',
    task: '‘빛 반경’을 258px에서 160px 근처로 줄이세요. 120~220px 사이에서 길이 잘 보이는 값을 고르고 어둡기는 0보다 높게 두세요.',
    tip: '빛 반경이 작을수록 가까운 곳만 환해요. 게임은 지도를 그린 뒤 조명을 얹고 마지막에 여행자와 게이지를 그려요.',
    check: '걷는 동안 빛의 중심이 여행자를 따라가고 화면 위 게이지는 어두워지지 않나요?',
  },
  {
    title: '네 개를 모아 달빛 축제 열기',
    path: '',
    task: '현재 게임을 실행하고 Enter로 출발하세요. 이번에는 ↓로 물길부터 건너 보석을 줍고, 돌아와 나머지 세 개를 모으세요.',
    tip: '방향키로 움직이거나 길을 클릭하세요. 막히면 시작점 바로 아래의 물 한 칸만 열었는지 확인하세요.',
    check:
      '축제 대사는 네 번째 보석을 주울 때만 뜨나요? Enter로 새 판을 열면 보석 네 개가 돌아오고 게이지가 0 / 4가 되나요?',
  },
]

export async function islandProject(load = loadTemplate) {
  const p = await workshop(load)
  const design = { ...designFor('tileset'), style: 1, palette: 1 }
  const sheet = { ...strip('pixel', tiles, png(illustration(design))), design }
  const doc = readKit(p, kitFor(p, map)!)
  if (doc.data.kind !== 'world') throw Error('달빛 섬의 지도를 찾을 수 없어요.')
  // Leave an unbroken stream across the existing south road for the collision lesson.
  doc.data.world = paintWorld(doc.data.world, 'paint', 3, 27, 16, { x: 21, y: 16 })
  const ready = await built(putKit(putArt(p, sheet), doc))
  return { ...ready, name: islandTitle, revision: 1, pathsVersion: 1 }
}

// A clear destination alone is not enough if learners wall off the path while painting.
function reachable(w: World) {
  const seen = new Set<number>()
  const visit = (x: number, y: number) => {
    if (w.blocked[y]?.[x] === '0') seen.add(y * w.cols + x)
  }
  visit(Math.floor(w.start.x / cell), Math.floor(w.start.y / cell))
  for (const n of seen) {
    const x = n % w.cols,
      y = Math.floor(n / w.cols)
    visit(x - 1, y)
    visit(x + 1, y)
    visit(x, y - 1)
    visit(x, y + 1)
  }
  return w.objects.every(
    ({ x, y }) =>
      x >= 0 && x < w.cols * cell && seen.has(Math.floor(y / cell) * w.cols + Math.floor(x / cell)),
  )
}

export function islandStatus(p: Project, index: number) {
  const path = islandSteps[index].path
  const group = path === gems ? groupFor(p, path) : kitFor(p, path)
  const entry = p.files.find((f) => f.path === group?.sourcePaths[0])
  const result = (message: string, ready = false) => ({ entry, path, message, ready })
  if (!entry || !group) return result('편집 원본을 찾을 수 없어요. ' + path)
  if (group.status !== 'ready') return result(group.error || '게임 파일을 만들고 있어요…')
  if (path === gems) {
    const d = readArt(p, entry)
    if (d.kind !== 'animation' || d.frames.length < 2)
      return result('보석 애니메이션을 두 장 이상 남겨 주세요.')
    const box = d.frames[0].hitbox
    if (
      !box ||
      box.x <= 0 ||
      box.y <= 0 ||
      box.x + box.w >= d.w ||
      box.y + box.h >= d.h ||
      box.x > d.w / 2 ||
      box.x + box.w <= d.w / 2 ||
      box.y > d.h / 2 ||
      box.y + box.h <= d.h / 2
    )
      return result('첫 프레임의 가장자리에 여백을 남기고 중심을 포함하도록 그리세요.')
    if (
      !d.frames.every(
        ({ pivot, hitbox }) =>
          pivot?.x === d.w / 2 &&
          pivot.y === d.h / 2 &&
          hitbox?.x === box.x &&
          hitbox.y === box.y &&
          hitbox.w === box.w &&
          hitbox.h === box.h,
      )
    )
      return result('기준점을 그림 중심에 두고 판정 영역을 모든 프레임에 복사하세요.')
  } else {
    const data = readKit(p, group).data
    if (data.kind !== ['data', 'world', 'world', 'animation', 'world', 'ui', 'story', 'cue', 'light'][index])
      return result('단계에 맞는 편집 원본을 확인하세요.')
    switch (data.kind) {
      case 'data': {
        const traveler = data.rows.find((row) => row.id === 'traveler')
        if (traveler?.amount !== 180 || traveler.image !== 'assets/traveler.png')
          return result('traveler의 여행자 그림을 유지하고 이동 속도를 180으로 바꾸세요.')
        break
      }
      case 'world': {
        const w = data.world
        if (index === 1) {
          const sand = w.tiles[2]
          if (sand.path !== tiles || sand.column !== 1 || sand.row !== 0 || sand.size !== 16)
            return result('흙길 타일 그림에서 autumn.png의 16px짜리 1열 0행을 고르세요.')
          if (!p.files.some((f) => f.path === tiles)) return result('autumn.png가 준비됐는지 확인하세요.')
        } else if (index === 2) {
          if (w.terrain[16].slice(21, 28) !== '3333333' || w.blocked[16].slice(21, 28) !== '1110111')
            return result('16행 21~27열을 물로 칠하고 24열만 충돌을 해제하세요.')
        } else {
          if (
            w.objects.length !== 4 ||
            !w.objects.every((o) => o.path === gems && o.role === 'character' && o.animated)
          )
            return result('애니메이션을 켠 캐릭터 보석이 총 네 개여야 해요.')
          if (!w.objects.some((o) => o.x === 490 && o.y === 390))
            return result('추가한 보석을 X 490, Y 390으로 옮기세요.')
          if (
            w.objects.some((o, i) =>
              w.objects.slice(0, i).some((a) => Math.hypot(o.x - a.x, o.y - a.y) < cell),
            )
          )
            return result('보석끼리 한 칸 이상 떨어지게 놓으세요.')
          if (!reachable(w)) return result('시작점에서 보석 네 개까지 걸을 수 있게 막힌 길을 열어 주세요.')
        }
        break
      }
      case 'ui': {
        const bar = data.widgets.find((w) => w.id === 'gems')
        if (bar?.type !== 'bar' || bar.max !== 4 || bar.value !== 0)
          return result('gems 게이지의 현재값은 0, 최댓값은 4로 맞추세요.')
        break
      }
      case 'story': {
        const welcome = data.pages.find((page) => page.id === 'welcome')?.text ?? ''
        if (!/(네|4)\s*개/.test(welcome) || !/물길|강/.test(welcome))
          return result('welcome 대사에 물길이나 강과 목표 수량 “네 개”를 적으세요.')
        if (!data.pages.find((page) => page.id === 'win')?.text.includes('축제'))
          return result('win 장면의 대사에 축제 소식을 넣으세요.')
        break
      }
      case 'cue':
        if (data.key !== 'manual' || data.sound !== 'assets/bell.wav' || data.effect !== 'assets/shine.lua')
          return result('게임 코드에서 호출하도록 설정하고 bell.wav와 shine.lua를 연결하세요.')
        if (!/^달빛\s*\+1$/.test(data.text.trim())) return result('표시 문구를 “달빛 +1”로 바꾸세요.')
        break
      case 'light':
        if (data.radius < 120 || data.radius > 220 || data.strength <= 0)
          return result('빛 반경을 120~220px로 줄이고 어둡기를 0보다 높게 설정하세요.')
        break
    }
  }
  return result('변경한 설정이 게임에 반영됐어요.', true)
}

export const islandTest = `
expect("시작 대사", guide.current and guide.current.id, "welcome")
expect("시작 보석", count, 0)
expect("게이지 목표", hud.byId.gems.max, 4)
expect("보석 수", #island.objects, 4)
expect("징검다리", island:isBlocked(490, 330), false)
expect("옆 물길", island:isBlocked(470, 330), true)
love.keypressed("return")
expect("출발", guide.current, nil)
love.draw()
for i, gem in ipairs(island.objects) do
  x, y = gem.x, gem.y
  love.update(0.05)
  expect("획득 "..i, count, i)
  expect("게이지 "..i, hud.byId.gems.value, i)
  expect("보상 "..i, reward.age, 0)
  expect("승리 판정 "..i, finished, i == 4)
  love.update(0.05)
  expect("중복 획득 방지 "..i, count, i)
end
expect("축제 대사", guide.current and guide.current.id, "win")
love.draw()
love.keypressed("return")
expect("새 판", count, 0)
expect("게이지 초기화", hud.byId.gems.value, 0)
expect("다시 출발", guide.current and guide.current.id, "welcome")
for i, gem in ipairs(island.objects) do expect("보석 복원 "..i, gem.image ~= nil, true) end
love.keypressed("return")
love.mousepressed(490 - island.camera.x, 390 - island.camera.y, 1)
for i=1,20 do love.update(0.05) end
expect("물길을 건너 첫 보석", count, 1)
expect("새 길 끝", y, 390)
`
