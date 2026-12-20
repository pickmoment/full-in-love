import { visual } from '../project/vfx.ts'
import { decode, file, loadTemplate, project, type Project, type GenreId } from '../project/model.ts'
import { frame, putArt, strip, readArt } from '../project/art.ts'
import { artPresetFrames, artPresets, musicPresets } from '../project/asset-presets.ts'
import { audible, soundVoices, newEffect, putEffect, readEffect } from '../project/effects.ts'
import { built } from '../project/generation.ts'
import { stationBeats } from '../project/music-scores.ts'
import type { Music } from '../project/effects.ts'
import { hasAudibleNotes } from '../project/music.ts'
import { raster } from '../project/png.ts'
import { genreProps, genres } from './genres.ts'

export const assetTitle = '달 기지 표본 채집'
export const assetSteps = [
  {
    title: '표본의 픽셀과 색',
    path: 'assets/gem.png',
    preset: 'gem',
    task: '표본이 밤하늘에서 잘 보이게 만들어요. 보석 프리셋을 적용하고 그림 색상에서 한 색을 고른 뒤 같은 색 바꾸기로 명암을 바꿔 보세요.',
    check: '투명한 배경은 남고 같은 색인 픽셀만 바뀌어요. 실행 취소로 전후를 비교해 보세요.',
  },
  {
    title: '표본 위의 애니메이션',
    path: 'assets/glint.png',
    preset: 'star-twinkle',
    task: '표본을 찾기 쉽게 위에 반짝이는 별을 붙여요. 프레임 재생으로 크기 변화를 보고 FPS를 바꿔 보세요. 프레임을 복제하면 한 자세에 더 오래 머물러요.',
    check: '두 장 이상의 서로 다른 그림이 순서대로 보이고 별의 중심이 흔들리지 않아요.',
  },
  {
    title: '채집 순간의 효과음',
    path: 'assets/pickup.wav',
    preset: 'treasure',
    task: '보물 획득 프리셋을 적용하세요. 1번만 듣고 전체 듣기와 비교해 보세요. 2번과 3번을 음소거하면 뒤에 남는 높은 소리가 사라져요.',
    check:
      '음소거를 풀고 2번 레이어의 시작 지연을 95ms에서 180ms로 바꿔 보세요. 이전 설정 듣기로 두 음의 간격을 비교하세요.',
  },
  {
    title: '반복되는 배경음악',
    path: 'assets/loop.ogg',
    preset: 'moonlit',
    task: '달빛 정원을 적용하고 드럼만 들어 보세요. 1마디 킥 줄에서 빈칸을 눌러 박자를 하나 더 넣고, 상단 듣기로 멜로디와 어울리는지 확인하세요.',
    check: '곡 전체를 두 바퀴 들어 보세요. 마지막 마디가 첫 마디로 자연스럽게 이어져야 해요.',
  },
  {
    title: '채집 위치에 효과 겹치기',
    path: 'assets/spark.png',
    preset: 'magic',
    task: '별빛 소환을 적용하세요. 회전 문양만 단독으로 본 뒤 전체로 돌아가세요. 파동의 시작을 0.4초로 옮겨 빛이 먼저 터지고 원이 뒤따르게 해 보세요.',
    check:
      '표본을 누른 자리에 문양이 생기고 파동이 뒤따르는지 확인하세요. 다른 표본을 가리면 끝 크기를 줄여 보세요.',
  },
  {
    title: '세 표본을 모아 한 판 완성하기',
    path: '',
    preset: '',
    task: '게임을 실행해 표본 세 개를 차례로 누르거나 Space로 모으세요. 한 번 더 누르면 처음으로 돌아가요.',
    check: '표본과 애니메이션, 채집음과 반짝임, 반복 음악이 함께 동작해요.',
  },
]

export async function assetProject() {
  const paths = ['main.lua', 'conf.lua', 'assets/ko.ttf', 'licenses/NotoSansKR.txt']
  const files = await Promise.all(
    paths.map(async (path, i) =>
      file(path, await loadTemplate('templates/' + (i < 2 ? 'assets/' : 'story/') + path)),
    ),
  )
  let p = project(assetTitle, files)
  p.licenses = [paths[3]]
  p.assetCourse = 0
  for (const [i, kind] of (['pixel', 'animation'] as const).entries()) {
    const pictures = artPresetFrames(artPresets[kind].find((a) => a.id === (i ? 'gem-float' : 'star'))!)
    const doc = strip(kind, assetSteps[i].path, pictures[0])
    doc.frames.push(...pictures.slice(1).map(frame))
    p = putArt(p, doc)
  }
  p = putEffect(p, newEffect('sfx', assetSteps[2].path, 'click'))
  p = putEffect(p, {
    ...newEffect('music', assetSteps[3].path),
    ...musicPresets.find((item) => item.id === 'village')!.settings,
  })
  p = putEffect(p, newEffect('spark', assetSteps[4].path))
  return built(p)
}

// Previously saved lessons keep their WAV file and the original main.lua reference.
export function courseAssetPath(p: Project, path: string) {
  if (!path.endsWith('.ogg')) return path
  const legacy = path.slice(0, -4) + '.wav'
  if (!p.assets.some((a) => a.outputPaths[0] === legacy)) return path
  const main = p.files.find((f) => f.path === 'main.lua')
  return !p.assets.some((a) => a.outputPaths[0] === path) || (main && decode(main.data).includes(legacy))
    ? legacy
    : path
}

export const holdPresets = [
  ['assets/hold-tone.wav', 'holdTone'],
  ['assets/hold-clear.wav', 'holdClear'],
  ['assets/hold-damp.wav', 'holdDamp'],
] as const

const knockPreset = [['assets/knock.wav', 'knock']] as const
export const sceneSounds = (id: GenreId) =>
  id === 'pulse' ? holdPresets : id === 'lighthouse' ? knockPreset : []

export function suggestedPreset(p: Project, path: string) {
  if (p.assetCourse !== undefined)
    return assetSteps.find((step) => courseAssetPath(p, step.path) === path)?.preset
  if (!p.genreCourse) return
  const { id } = p.genreCourse
  const cue = sceneSounds(id).find(([output]) => output === path)
  if (cue) return cue[1]
  const [hero, sound, music] = genres[id].assets
  return new Map([
    ['assets/hero.png', hero + '-night'],
    ['assets/object.png', genreProps[id] + '-night'],
    ['assets/motion.png', id + '-motion-plus'],
    ['assets/impact.png', id + '-impact'],
    ['assets/reward.png', id + '-reward'],
    ['assets/action.wav', sound + '-plus'],
    [courseAssetPath(p, 'assets/theme.ogg'), music + '-duet'],
  ]).get(path)
}

export const stationMusicReady = (d: Music) =>
  !d.introOnce && d.loopStartBeat === 0 && d.loopEndBeat === stationBeats
export const stationMusicGuide =
  '정거장 4박은 도입부 없이 여섯 구간 전체를 사용해요. 반복 범위를 0~' + stationBeats + '박으로 맞추세요.'

export function assetStatus(p: Project, path: string) {
  path = courseAssetPath(p, path)
  const group = p.assets.find((a) => a.outputPaths[0] === path)
  const entry = p.files.find((f) => f.path === group?.sourcePaths[0])
  const result = (message: string, ready = false) => ({ entry, message, ready, path })
  if (!group || !entry) return result('편집 원본을 찾을 수 없어요. ' + path)
  if (group.status !== 'ready') return result(group.error || '게임 파일을 만들고 있어요…')
  if (
    !p.genreCourse &&
    !group.sourcePaths.some((path) => p.files.some((f) => f.path === path && f.version > 0))
  )
    return result('추천 프리셋을 적용하거나 직접 편집하세요.')
  if (/\/(pixel|animation)\.json$/.test(entry.path)) {
    const doc = readArt(p, entry)
    if (doc.kind === 'scene') return result('그림 원본을 선택하세요.')
    const first = doc.frames[0].bytes
    if (
      doc.kind === 'animation' &&
      !doc.frames.some((f) => f.bytes.length !== first.length || f.bytes.some((v, i) => v !== first[i]))
    )
      return result('서로 다른 그림을 두 장 이상 준비하세요.')
    if (!doc.frames.some((f) => raster(f.bytes).data.some((v, i) => i % 4 === 3 && v > 0)))
      return result('그림이 모두 투명해요. 보이는 색을 추가하세요.')
  } else {
    const d = readEffect(p, entry)
    if (d.kind === 'spark' && p.genreCourse && d.loop)
      return result('한 번만 재생하도록 반복을 꺼 주세요. 다음 동작이 잘 보여야 해요.')
    if (d.kind === 'music') {
      if (!hasAudibleNotes(d)) return result('반복 범위 안에 음표를 놓고 트랙의 음량과 음소거를 확인하세요.')
      if (p.genreCourse?.id === 'pulse' && !stationMusicReady(d)) return result(stationMusicGuide)
    }
    if (d.kind === 'sfx' && !soundVoices(d).some(audible))
      return result('레이어의 음소거를 풀고 음량을 0보다 높여 주세요.')
    if (
      d.kind === 'spark' &&
      (d.layers
        ? !d.layers.some(
            (l) =>
              l.enabled &&
              visual(l.shape) &&
              (l.opacity || l.endOpacity) &&
              (l.size || l.endSize) &&
              (l.shape !== 'sprite' || l.sprite),
          )
        : !d.colorRGBA[3])
    )
      return result('그림 레이어를 켜고 크기와 불투명도를 확인하세요.')
  }
  return result('게임 파일이 준비됐어요.', true)
}

export const assetTest = `
expect("시작 표본",count,0)
love.draw()
love.touchpressed(1,5,5) expect("빈 곳",count,0)
love.touchpressed(1,x,y) expect("첫 채집",count,1)
love.update(0.04) love.draw()
love.keypressed("space") love.keypressed("space") expect("수집 완료",count,3)
love.keypressed("space") expect("다시 시작",count,0)
`
