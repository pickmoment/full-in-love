import { genreAnimations, illuminated } from './genre-art.ts'
import type { Strip } from './art.ts'
import { scenePresets } from './music-patterns.ts'
import type { Music, SfxPreset } from './effects.ts'
import type { Project } from './model.ts'
import { blank, png, type Raster } from './png.ts'

type ArtPreset = { id: string; name: string; fps?: number; pictures: () => Raster[] }

function sprite(rows: string[], colors: string[]) {
  const image = blank(16, 16)
  const palette = colors.map((hex) => {
    const n = parseInt(hex, 16)
    return [n >> 16, (n >> 8) & 255, n & 255, 255]
  })
  for (const [y, row] of rows.entries()) {
    for (const [x, pixel] of [...row].entries()) {
      if (pixel !== '.') image.data.set(palette[Number(pixel) - 1], ((y + 2) * 16 + x + 2) * 4)
    }
  }
  return image
}

const star = () =>
  sprite(
    [
      '.....11.....',
      '.....12.....',
      '....1221....',
      '....1221....',
      '111122221111',
      '122222222221',
      '.1222332221.',
      '..12333221..',
      '..12211221..',
      '..121..121..',
      '.121....121.',
      '.11......11.',
    ],
    ['8d4a33', 'ffc65b', 'fff3c0'],
  )

const heart = () =>
  sprite(
    [
      '............',
      '..111..111..',
      '.1221112221.',
      '123322222221',
      '123222222221',
      '.1222222221.',
      '..12222221..',
      '...122221...',
      '....1221....',
      '.....11.....',
      '............',
      '............',
    ],
    ['7b294e', 'ec5276', 'ffacc1'],
  )

const gem = () =>
  sprite(
    [
      '............',
      '...111111...',
      '..12222221..',
      '.1232333321.',
      '123443322221',
      '122433322221',
      '.1233322221.',
      '..12332221..',
      '...123221...',
      '....1221....',
      '.....11.....',
      '............',
    ],
    ['20355d', '4586dd', '70ddf1', 'd1f8fb'],
  )

const slime = () =>
  sprite(
    [
      '............',
      '............',
      '.....11.....',
      '....1221....',
      '...122221...',
      '..12322221..',
      '.1232222221.',
      '.1224224221.',
      '122242242221',
      '122222222221',
      '123322223321',
      '.1111111111.',
    ],
    ['23574e', '68cb86', 'b4edb0', '213b47'],
  )

function pose(image: Raster, width: number, height: number, y: number) {
  const result = blank(image.width, image.height)
  const left = Math.floor((image.width - width) / 2)
  for (let row = Math.max(0, y); row < Math.min(y + height, image.height); row++) {
    for (let x = 0; x < width; x++) {
      const from =
        (Math.floor(((row - y) * image.height) / height) * image.width +
          Math.floor((x * image.width) / width)) *
        4
      result.data.set(image.data.subarray(from, from + 4), (row * result.width + x + left) * 4)
    }
  }
  return result
}

// Original 12-pixel silhouettes with two transparent pixels around each edge.
const genreProps = [
  [
    'orbit-block',
    '궤도 장애물 · 아케이드',
    [
      '..11111111..',
      '.1222222221.',
      '122333333221',
      '122322223221',
      '122333333221',
      '.1222222221.',
      '..11111111..',
    ],
    ['312857', 'a365d3', 'f5ccff'],
  ],
  [
    'relay-off',
    '꺼진 신호 · 퍼즐',
    [
      '...111111...',
      '..12222221..',
      '.1222222221.',
      '.1221112221.',
      '.1212221221.',
      '.1221112221.',
      '..12222221..',
      '...111111...',
    ],
    ['435970', '25394b'],
  ],
  [
    'post-envelope',
    '봉투 · 플랫포머',
    [
      '............',
      '.1111111111.',
      '122222222221',
      '123222222321',
      '122322223221',
      '122233332221',
      '122322223221',
      '123222222321',
      '122222222221',
      '.1111111111.',
    ],
    ['713948', 'ed9d68', 'fff0bd'],
  ],
  [
    'coast-marker',
    '체크포인트 깃발 · 레이싱',
    [
      '.1111111111.',
      '.1232323231.',
      '.1323232321.',
      '.1232323231.',
      '.1323232321.',
      '.1111111111.',
      '.11.........',
      '.11.........',
      '.11.........',
      '.11.........',
      '.11.........',
    ],
    ['234659', 'f5f6ed', 'fa945c'],
  ],
  [
    'greenhouse-crawler',
    '온실 침입자 · 디펜스',
    [
      '..1......1..',
      '..12....21..',
      '...111111...',
      '..12222221..',
      '.1232222321.',
      '.1222222221.',
      '..12222221..',
      '..11111111..',
      '.11.11.11.11',
    ],
    ['513647', 'ef9362', 'fff0b1'],
  ],
  [
    'pulse-note',
    '떨어지는 노트 · 리듬',
    [
      '....1111....',
      '...122221...',
      '..12333321..',
      '.1233333321.',
      '.1233443321.',
      '.1233443321.',
      '.1233333321.',
      '..12333321..',
      '...122221...',
      '....1111....',
    ],
    ['483177', '846af0', '9ef5ed', 'effffb'],
  ],
  [
    'case-file',
    '단서 문서 · 추리',
    [
      '..111111....',
      '..1222221...',
      '..12222321..',
      '..122223331.',
      '..123333321.',
      '..122222221.',
      '..123333321.',
      '..122222221.',
      '..123333221.',
      '..122222221.',
      '..111111111.',
    ],
    ['6a4b56', 'ffc880', 'ba7370'],
  ],
] as const

const genreSprites = [
  [
    'reflector',
    '반사대 · 아케이드',
    [
      '....3333....',
      '...322223...',
      '..32222223..',
      '.3111331113.',
      '311113311113',
      '122223322221',
      '122222222221',
      '.1111111111.',
    ],
    ['235374', '3cbfcd', 'd7fff8'],
  ],
  [
    'relay-light',
    '신호등 · 퍼즐',
    [
      '...111111...',
      '..12222221..',
      '.1223332221.',
      '.1233333221.',
      '.1233333221.',
      '.1223332221.',
      '..12222221..',
      '...111111...',
      '....1111....',
      '...122221...',
    ],
    ['23435a', '48bfa7', 'e8ffac'],
  ],
  [
    'wind-courier',
    '우체부 · 플랫포머',
    [
      '...111111...',
      '..12222221..',
      '.1222222111.',
      '..123331....',
      '..133131....',
      '...1331.....',
      '..12222111..',
      '.1224224431.',
      '.1224224431.',
      '..12222111..',
      '..111..111..',
      '.1111..1111.',
    ],
    ['283858', '76ccbc', 'ffe2bb', 'fb9a61'],
  ],
  [
    'coast-car',
    '타임어택 차량',
    [
      '...111111...',
      '..14422441..',
      '..12222221..',
      '.1122222211.',
      '.1123333211.',
      '..13333331..',
      '..12222221..',
      '.1122222211.',
      '.1123333211.',
      '..12222221..',
      '..15511551..',
      '..11111111..',
    ],
    ['23364c', 'f08453', 'bcefed', 'fff0a0', 'ff4048'],
  ],
  [
    'glass-turret',
    '온실 포탑 · 디펜스',
    [
      '.....11.....',
      '.....21.....',
      '.....21.....',
      '...112111...',
      '..12232221..',
      '..12333221..',
      '..12222221..',
      '...111111...',
      '....1221....',
      '..11222211..',
      '.1222222221.',
      '..11111111..',
    ],
    ['283f55', '68c989', 'ffec9e'],
  ],
  [
    'beat-pad',
    '박자 패드 · 리듬',
    [
      '...111111...',
      '..12222221..',
      '.1233223321.',
      '123222222321',
      '122222222221',
      '123222222321',
      '.1233223321.',
      '..12222221..',
      '...111111...',
    ],
    ['453c73', '8268db', 'caffed'],
  ],
  [
    'beacon-lantern',
    '등대 랜턴 · 추리',
    [
      '....1111....',
      '...11..11...',
      '...11..11...',
      '..11111111..',
      '..12222221..',
      '..12333321..',
      '..12333321..',
      '..12333321..',
      '..12222221..',
      '...111111...',
      '..11111111..',
    ],
    ['443751', 'e49759', 'fff0b0'],
  ],
] as const

const alternate: Record<string, string[]> = {
  reflector: ['432760', 'fa758a', 'fff3ac'],
  'orbit-block': ['2a305a', '464688', 'a9e4ff'],
  'relay-light': ['464261', 'ffa839', 'fffac4'],
  'relay-off': ['5a4875', '312542'],
  'wind-courier': ['292149', 'ff706b', 'ffe5bd', '85eeff'],
  'post-envelope': ['36479b', '68bbff', 'f3faff'],
  'coast-car': ['35326e', '51ece0', '7c6ace', 'fff4ae', 'ff536c'],
  'coast-marker': ['252349', 'fffaed', 'ff5975'],
  'glass-turret': ['294375', '64ccff', 'ecfbff'],
  'greenhouse-crawler': ['65345d', 'fd6c91', 'ffffba'],
  'beat-pad': ['3c2967', 'f971ac', 'fff0a3'],
  'pulse-note': ['403068', 'ef539e', 'ffe377', 'fffce5'],
  'beacon-lantern': ['2e376f', '76c9fe', 'fcffbc'],
  'case-file': ['3b3659', 'd7e9ff', '5a6fb8'],
}

export const artPresets: Record<Strip['kind'], ArtPreset[]> = {
  pixel: [
    { id: 'star', name: '별', pictures: () => [star()] },
    { id: 'heart', name: '하트', pictures: () => [heart()] },
    { id: 'gem', name: '보석', pictures: () => [gem()] },
    { id: 'slime', name: '슬라임', pictures: () => [slime()] },
    ...[...genreSprites, ...genreProps].map(([id, name, rows, palette]) => ({
      id,
      name,
      pictures: () => [sprite([...rows], [...palette])],
    })),
    ...[...genreSprites, ...genreProps].map(([id, name, rows]) => ({
      id: id + '-night',
      name: name + ' · 야간',
      pictures: () => [illuminated(sprite([...rows], alternate[id]))],
    })),
  ],
  animation: [
    {
      id: 'slime-hop',
      name: '슬라임 점프',
      fps: 8,
      pictures: () => {
        const image = slime()
        return [pose(image, 16, 12, 4), image, pose(image, 14, 16, -3), pose(image, 15, 16, -1)]
      },
    },
    {
      id: 'star-twinkle',
      name: '별 반짝임',
      fps: 8,
      pictures: () => {
        const image = star()
        return [pose(image, 10, 10, 3), pose(image, 13, 13, 1), image, pose(image, 13, 13, 1)]
      },
    },
    {
      id: 'gem-float',
      name: '떠다니는 보석',
      fps: 6,
      pictures: () => {
        const image = gem()
        return [image, pose(image, 16, 16, -1), pose(image, 16, 16, -2), pose(image, 16, 16, -1)]
      },
    },
    ...genreAnimations,
  ],
}

export function artPresetFrames(preset: ArtPreset) {
  return preset.pictures().map(png)
}

export const sfxPresetNames: Record<SfxPreset, string> = {
  treasure: '보물 획득 · 3겹',
  slam: '묵직한 충돌 · 3겹',
  warp: '순간 이동 · 3겹',
  chime: '레벨 업 · 4겹',
  coin: '코인',
  jump: '점프',
  click: '클릭',
  failure: '실패',
  land: '착지',
  hit: '피격',
  pickup: '밝은 획득',
  bounce: '가벼운 점프',
  softLand: '부드러운 착지',
  reflector: '반사대 · 반사 · 3겹',
  relay: '배선소 · 신호 전환 · 3겹',
  courier: '바람 우편 · 도약 · 3겹',
  checkpoint: '해안선 · 체크포인트 · 3겹',
  turret: '온실 · 포탑 설치 · 3겹',
  beat: '정거장 · 박자 판정 · 3겹',
  holdTone: '정거장 · 홀드 건반 · 4겹',
  holdClear: '정거장 · 홀드 완주 · 4겹',
  holdDamp: '정거장 · 홀드 끊김 · 2겹',
  clue: '등대 · 단서 발견 · 3겹',
  knock: '등대 · 세 번의 노크 · 3겹',
  breeze: '환경음 · 밤바람',
  drizzle: '환경음 · 빗방울',
}

export { vfxPresets as sparkPresets } from './vfx-presets.ts'

export const musicPresets: {
  id: string
  name: string
  settings?: Pick<Music, 'bpm' | 'notes'> &
    Partial<
      Pick<
        Music,
        | 'tracks'
        | 'bars'
        | 'loopEndBeat'
        | 'instrument'
        | 'gainPercent'
        | 'sections'
        | 'introOnce'
        | 'loopStartBeat'
      >
    >
}[] = [
  {
    id: 'music',
    name: '빈 패턴 · 피아노 · 8마디',
    settings: { instrument: 'piano', bpm: 120, notes: [], bars: 8, loopEndBeat: 32 },
  },
  ...scenePresets,
]

export function availableAssetPath(project: Project, initial: string, luaSuffix?: string) {
  const normalize = (path: string) => path.normalize('NFC').toLowerCase()
  const module = (path: string) =>
    normalize(path)
      .replace(/(?:\/init)?\.lua$/, '')
      .replaceAll('/', '.')
  const reserved = [
    ...project.files.map((file) => file.path),
    ...project.assets.flatMap((asset) => asset.outputPaths),
    ...project.packages.flatMap((pkg) => Object.keys(pkg.files)),
  ]
  const used = new Set(reserved.map(normalize))
  const modules = new Set([...used].filter((path) => path.endsWith('.lua')).map(module))
  const folders = new Map<string, string>()
  for (const path of reserved) {
    for (let slash = path.lastIndexOf('/'); slash > 0; slash = path.lastIndexOf('/', slash - 1)) {
      const folder = path.slice(0, slash)
      folders.set(normalize(folder), folder)
    }
  }
  const dot = initial.lastIndexOf('.')
  const slash = initial.lastIndexOf('/')
  const folder = slash < 0 ? undefined : folders.get(normalize(initial.slice(0, slash)))
  const name = folder === undefined ? initial.slice(0, dot) : folder + '/' + initial.slice(slash + 1, dot)
  const extension = initial.slice(dot)
  const occupied = (path: string) => used.has(normalize(path)) || folders.has(normalize(path))
  let stem = name
  for (
    let i = 2;
    occupied(stem + extension) ||
    (luaSuffix && (occupied(stem + luaSuffix) || modules.has(module(stem + luaSuffix))));
    i++
  )
    stem = name + '_' + i
  return stem + extension
}
