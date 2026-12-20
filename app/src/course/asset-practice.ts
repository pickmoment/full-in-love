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
    tip: '프리셋은 미리 준비한 그림이나 소리예요. 편집기 위쪽에서 ‘프리셋 적용’을 누르면 보석 그림으로 시작할 수 있어요.',
    task: '그림을 이루는 작은 점이 픽셀이에요. 보석 그림에서 가장 어두운 색을 고르고 ‘같은 색 바꾸기’로 조금 밝게 만들어 보세요.',
    check: '밤하늘 위에서 보석 가장자리가 잘 보이나요? 실행 취소와 다시 적용으로 비교해 보세요.',
  },
  {
    title: '표본 위의 애니메이션',
    path: 'assets/glint.png',
    preset: 'star-twinkle',
    tip: '‘별 반짝임’을 적용하고 FPS를 8에서 12로 바꿔 보세요. 프레임 수는 그대로예요.',
    task: '별이 커졌다 작아지는 그림을 한 장씩 보세요. 한 장이 한 프레임이에요. 1초에 보여 줄 장수(FPS)를 높인 뒤 다시 재생하세요.',
    check: '중심은 제자리에 있고 반짝이는 속도만 빨라졌나요?',
  },
  {
    title: '채집 순간의 효과음',
    path: 'assets/pickup.wav',
    preset: 'treasure',
    tip: '소리가 한꺼번에 들리면 2번 레이어의 시작을 95ms에서 180ms로 늦춰 보세요. 1000ms가 1초예요.',
    task: '한 효과음에 겹쳐 놓은 소리 하나하나를 레이어라고 해요. ‘보물 획득’에서 1번만 듣고, 2번과 3번을 켜서 어떤 소리가 더해지는지 들어 보세요.',
    check: '전체를 들을 때 첫 소리 뒤에 높은 음이 따라오나요?',
  },
  {
    title: '반복되는 배경음악',
    path: 'assets/loop.ogg',
    preset: 'moonlit',
    tip: '바꾼 박자가 잘 안 들리면 같은 칸을 다시 눌러 지운 뒤 전후를 비교하세요.',
    task: '‘달빛 정원’에서 드럼만 들어 보세요. 낮게 쿵 울리는 소리가 킥이에요. 첫 마디의 킥 줄에서 빈칸 하나를 눌러 박자를 더하세요.',
    check: '전체 듣기로 돌아가 보세요. 곡이 처음으로 돌아왔을 때도 새로 넣은 박자가 들리나요?',
  },
  {
    title: '채집 위치에 효과 겹치기',
    path: 'assets/spark.png',
    preset: 'magic',
    tip: '시작 시간을 바꿔도 원이 잘 안 보이면 파동만 따로 재생해 보세요.',
    task: '‘별빛 소환’의 회전 문양만 재생해 보세요. 전체를 다시 켜고 파동이 시작하는 시점을 0.4초로 옮기세요.',
    check: '표본을 누르면 빛이 먼저 터지고 원이 나중에 퍼지나요?',
  },
  {
    title: '세 표본을 모아 한 판 완성하기',
    path: '',
    preset: '',
    task: '실행한 뒤 표본 바깥을 한 번 눌러 보세요. 이번에는 빛나는 표본 세 개를 차례로 눌러 모으세요. Space로도 하나씩 모을 수 있어요.',
    check:
      '빈 곳에서는 그대로이고 채집할 때만 소리와 빛이 나나요? 3 / 3에서 한 번 더 누르면 0 / 3으로 돌아가나요?',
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
    !p.masterCourse &&
    !group.sourcePaths.some((path) => p.files.some((f) => f.path === path && f.version > 0))
  )
    return result('아직 원본에 저장된 변경이 없어요.')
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
