import { masters } from './master/index.ts'
import { masterAssets, masterEdition } from './master/project.ts'
import { isMasterId, type MasterId } from '../project/model.ts'
import { stations, stationLanes, stationPitch } from '../project/music-scores.ts'
import { sceneSounds, courseAssetPath, stationMusicGuide, stationMusicReady } from './asset-practice.ts'
import { game } from '../build/game.ts'
import { frame, putArt, strip } from '../project/art.ts'
import { artPresetFrames, artPresets, musicPresets } from '../project/asset-presets.ts'
import { newEffect, putEffect, readEffect, presetSound } from '../project/effects.ts'
import { vfxPresets } from '../project/vfx-presets.ts'
import { settings } from '../project/vfx.ts'
import { built } from '../project/generation.ts'
import { validRelease } from '../project/manifest.ts'
import {
  decode,
  encode,
  file,
  loadTemplate,
  project,
  target,
  type Bytes,
  type GenreId,
  type Project,
  type ReleaseInfo,
} from '../project/model.ts'
import { blank, png, raster } from '../project/png.ts'
import { substitute } from '../recipes/merge.ts'
import { exercise } from './exercise.ts'
import { genreLessons, genreProps, genres } from './genres.ts'

export const genreAssetPaths = [
  'assets/hero.png',
  'assets/object.png',
  'assets/motion.png',
  'assets/action.wav',
  'assets/impact.png',
  'assets/reward.png',
  'assets/theme.ogg',
] as const
export const assetsForGenre = (id: GenreId | MasterId) =>
  isMasterId(id)
    ? id === 'reels'
      ? [...masterAssets, 'assets/insignia.png']
      : masterAssets
    : [...genreAssetPaths, ...sceneSounds(id).map(([path]) => path)]

const [heroPath, objectPath, motionPath, soundPath, impactPath, rewardPath, themePath] = genreAssetPaths
const fontNotice = 'licenses/NotoSansKR.txt'
const quote = (value: string) => JSON.stringify(value.replace(/[\u0000-\u001f\u007f]/g, ' '))

export function genreMusicReady(p: Project) {
  if (p.genreCourse?.id !== 'pulse') return true
  const musicPath = courseAssetPath(p, themePath)
  const group = p.assets.find((item) => item.outputPaths[0] === musicPath)
  const entry = p.files.find((file) => file.path === group?.sourcePaths[0])
  if (!entry) return false
  const music = readEffect(p, entry)
  return music.kind === 'music' && stationMusicReady(music)
}

function edition(id: GenreId | MasterId, details: Pick<ReleaseInfo, 'title' | 'creator' | 'version'>) {
  if (isMasterId(id)) return masterEdition(id, details)
  const color = genres[id].accent.join(', ')
  return encode(
    `return { genre=${quote(id)}, title=${quote(details.title)}, creator=${quote(details.creator)}, version=${quote(details.version)}, accent={${color}} }\n`,
  )
}
function configuration(p: Project, title: string) {
  return encode(`function love.conf(t)
  t.identity = ${quote('full-in-love-' + p.projectId)}
  t.window.title = ${quote(title)}
  t.window.width, t.window.height = 640, 360
end\n`)
}

export function draftFor(p: Project, id: GenreId | MasterId, reset = false): ReleaseInfo {
  return (
    (!reset ? (p.masterCourse ?? p.genreCourse)?.release : undefined) ?? {
      title: p.name,
      creator: '',
      version: '1.0.0',
      description: (isMasterId(id) ? masters[id] : genres[id]).pitch,
      credits: isMasterId(id)
        ? 'Full in Love 고급 제작 과정의 그림과 음원\nNoto Sans KR · SIL Open Font License 1.1'
        : 'Full in Love 장르 프리셋에서 만든 그림·애니메이션·효과와 음원\nNoto Sans KR · SIL Open Font License 1.1',
    }
  )
}

function stationChart() {
  const lanes = Object.entries(stationLanes).map(
    ([mark, keys]) => '[' + quote(mark) + ']={' + keys.join(',') + '}',
  )
  const stops = stations.map(({ name, hint, bars, chords }) => {
    const tones = bars.flatMap((line, bar) =>
      [...line].flatMap((mark, step) => {
        if (!'DFJK'.includes(mark)) return []
        const midi = stationPitch(chords[bar], bar, step, stationLanes[mark][0])
        return ['[' + (bar * 8 + step) + ']=' + midi]
      }),
    )
    return (
      '  {name=' +
      quote(name) +
      ',hint=' +
      quote(hint) +
      ',bars={' +
      bars.map(quote).join(',') +
      '},tones={' +
      tones.join(',') +
      '}},'
    )
  })
  return encode(
    [
      '-- 한 칸은 반 박, 한 줄은 여덟 마디예요. 점은 쉬는 칸이에요.',
      '-- 1~4는 D F J K 단타, 대문자 D F J K는 한 박 반 홀드예요.',
      '-- A B C W는 아래 lanes 표에 적힌 두 패드를 함께 눌러요.',
      '-- tones는 0부터 센 반 박 위치별 홀드 멜로디의 MIDI 음높이예요.',
      'local lanes={' + lanes.join(',') + '}',
      'local stops={',
      ...stops,
      '}',
      'return {lanes=lanes,stops=stops}',
      '',
    ].join('\n'),
  )
}

export async function genreProject(id: GenreId, complete = false) {
  const spec = genres[id]
  const helpers =
    id === 'coast'
      ? ['track.lua']
      : id === 'greenhouse'
        ? ['field.lua', 'hud.lua']
        : id === 'pulse'
          ? ['platform.lua']
          : id === 'lighthouse'
            ? ['watch.lua']
            : []
  const [main, rules, font, notice, ...modules] = await Promise.all([
    loadTemplate('templates/genre/main.lua'),
    loadTemplate('templates/genre/' + id + '.lua'),
    loadTemplate('templates/story/assets/ko.ttf'),
    loadTemplate('templates/story/licenses/NotoSansKR.txt'),
    ...helpers.map((path) => loadTemplate('templates/genre/' + path)),
  ])
  let source = decode(rules)
  for (const [index, step] of genreLessons(id).entries()) {
    const placeholder = spec.lessons[index] ?? step
    if (!complete && step.initial === placeholder.initial) continue
    const lesson = { ...placeholder, code: complete ? step.code : step.initial }
    const edit = exercise(source, lesson).edit
    if (!edit) throw Error(lesson.title)
    source = substitute(source, [edit])
  }
  let p = project(spec.title, [
    file('main.lua', main),
    file('rules.lua', encode(source)),
    ...helpers.map((path, index) => file(path, modules[index])),
    ...(id === 'pulse' ? [file('score.lua', stationChart())] : []),
    file('edition.lua', edition(id, { title: spec.title, creator: 'Full in Love', version: '0.1.0' })),
    file('assets/ko.ttf', font),
    file(fontNotice, notice),
  ])
  p.files.push(file('conf.lua', configuration(p, spec.title)))
  p.licenses = [fontNotice]
  const [sprite, sfx, music] = spec.assets
  for (const [path, kind, preset] of [
    [heroPath, 'pixel', sprite + '-night'],
    [objectPath, 'pixel', genreProps[id] + '-night'],
    [motionPath, 'animation', id + '-motion-plus'],
  ] as const) {
    const choice = artPresets[kind].find((v) => v.id === preset)!
    const pictures = artPresetFrames(choice)
    const doc = strip(kind, path, pictures[0])
    doc.fps = choice.fps ?? doc.fps
    doc.frames.push(...pictures.slice(1).map(frame))
    p = putArt(p, doc)
  }
  p = putEffect(p, presetSound(soundPath, sfx + '-plus'))
  for (const [path, preset] of sceneSounds(id)) p = putEffect(p, newEffect('sfx', path, preset))
  for (const [path, event] of [
    [impactPath, 'impact'],
    [rewardPath, 'reward'],
  ] as const) {
    const preset = vfxPresets.find((v) => v.id === id + '-' + event)!
    const layers = preset.settings.layers
    p = putEffect(p, { ...newEffect('spark', path), ...settings(layers) })
  }
  const pattern = musicPresets.find((preset) => preset.id === music + '-duet')!
  p = putEffect(p, { ...newEffect('music', themePath), ...pattern.settings })
  if (!complete) p.genreCourse = { id, completed: 0, curriculum: 3 }
  return built(p)
}

function cover(sprite: Uint8Array, accent: readonly number[]) {
  const image = blank(960, 540)
  const icon = raster(new Uint8Array(sprite))
  const scale = Math.min(336 / icon.width, 336 / icon.height)
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const dx = x - 480,
        dy = y - 270
      const glow = Math.max(0, 1 - Math.hypot(dx, dy) / 510)
      const offset = (y * image.width + x) * 4
      const ix = Math.floor(dx / scale + icon.width / 2),
        iy = Math.floor(dy / scale + icon.height / 2)
      const source = (iy * icon.width + ix) * 4
      const fg = ix >= 0 && ix < icon.width && iy >= 0 && iy < icon.height ? icon.data[source + 3] / 255 : 0
      for (let channel = 0; channel < 3; channel++) {
        const behind = 14 + channel * 4 + accent[channel] * glow * 62
        image.data[offset + channel] = fg ? behind * (1 - fg) + icon.data[source + channel] * fg : behind
      }
      image.data[offset + 3] = 255
    }
  }
  return png(image)
}

export async function genreRelease(
  p: Project,
  details: ReleaseInfo,
  includeWeb = false,
  screenshots: Bytes[] = [],
) {
  const id = (p.masterCourse ?? p.genreCourse)?.id
  if (!id || !validRelease(details)) throw Error('제목, 제작자, 버전, 소개, 에셋 출처를 확인하세요.')
  if (!genreMusicReady(p)) throw Error(stationMusicGuide)
  const spec = isMasterId(id) ? masters[id] : genres[id]
  const files = await game(p)
  // Older projects predate their game's optional audio module and cue files.
  files['edition.lua'] =
    id === 'expedition' || id === 'reels'
      ? masterEdition(id, details, !!files[id === 'reels' ? 'post_fx.lua' : 'ocean_fx.lua'])
      : edition(id, details)
  files['conf.lua'] = configuration(p, details.title)
  const stem = id + '-' + details.version
  const controls =
    spec.controls + '\nEnter 또는 터치로 시작 · P 일시정지/계속 · M 음소거' + ' · C 이어하기 · T 제목으로'
  const instructions = `${details.title} ${details.version}\n제작 ${details.creator}\n\n${details.description}\n\n조작\n${controls}\n\n플레이 방법\n${spec.play.join('\n')}\n\nLÖVE ${target.loveVersion}에서 ${stem}.love를 열어 실행하세요. 실행기가 별도로 필요합니다.\n`
  const notices = [
    ...p.licenses,
    ...Object.keys(files).filter(
      (path) => /^FluidR3-LICENSE(-[0-9]+)?\.txt$/.test(path) && !p.files.some((f) => f.path === path),
    ),
  ]
  const credits = `${details.title} · 에셋 출처\n${details.credits}\n\n라이선스 원문\n${notices.join('\n')}\n`
  files['PLAY.txt'] = encode(instructions)
  files['CREDITS.txt'] = encode(credits)
  const { zip } = await import('../archive/backup.ts')
  const love = zip(files)
  const artwork = cover(files[heroPath], spec.accent)
  const web = includeWeb
    ? await (await import('./web-release.ts')).webRelease(love, details, p.projectId, controls, artwork)
    : undefined
  const licenses = Object.fromEntries(notices.map((path) => [path, files[path]]))
  return {
    filename: stem + '-release.zip',
    bytes: zip({
      [stem + '.love']: love,
      ...(web
        ? {
            'web.zip': web,
            'WEB.txt': encode(
              'web.zip을 HTML 게임으로 올리거나 압축을 풀고 index.html과 runner 폴더 등 전체 내용을 같은 HTTPS 경로에 게시하세요. 로컬 시험에는 localhost 정적 서버가 필요합니다. 파일을 더블클릭해서 실행할 수 없습니다. WebAssembly, OffscreenCanvas와 WebGL을 지원하는 최신 브라우저에서 확인하세요. 기록은 브라우저별로 보관합니다.',
            ),
          }
        : {}),
      'PLAY.txt': files['PLAY.txt'],
      'CREDITS.txt': files['CREDITS.txt'],
      'STORE.txt': encode(
        `${details.title}\n${spec.genre} · 싱글 플레이 · ${details.version}\n제작 ${details.creator}\n\n${details.description}\n\n지원 실행기 LÖVE ${target.loveVersion}\n조작 ${spec.controls}\n\n동봉 이미지는 프리셋 그림을 바탕으로 만든 커버입니다.\n상점 제출 전에 실제 플레이 화면과 지원 운영체제, 가격을 등록하세요.\n`,
      ),
      'cover.png': artwork,
      ...Object.fromEntries(screenshots.map((bytes, i) => ['screenshots/play-' + (i + 1) + '.png', bytes])),
      ...licenses,
    }),
  }
}

export const genreFlowTest = `
expect("제목 화면",phase,"title")
love.keypressed("return") expect("조작 시작",phase,"play")
love.keypressed("p") expect("일시정지",phase,"pause")
love.keypressed("p") expect("이어하기",phase,"play")
finish("win") expect("기록이 파일에 저장됨",love.filesystem.read("progress.txt"),"1")
love.touchpressed(1,320,220) expect("다음 라운드",round,2)
finish("lose") love.touchpressed(1,320,220)
expect("실패한 라운드부터 재도전",round,2) expect("새 상태",phase,"play")
love.draw()
`
