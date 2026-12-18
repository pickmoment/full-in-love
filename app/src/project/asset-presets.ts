import type { Strip } from './art.ts'
import type { Music, Spark, SfxPreset } from './effects.ts'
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

export const artPresets: Record<Strip['kind'], ArtPreset[]> = {
  pixel: [
    { id: 'star', name: '별', pictures: () => [star()] },
    { id: 'heart', name: '하트', pictures: () => [heart()] },
    { id: 'gem', name: '보석', pictures: () => [gem()] },
    { id: 'slime', name: '슬라임', pictures: () => [slime()] },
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
  ],
}

export function artPresetFrames(preset: ArtPreset) {
  return preset.pictures().map(png)
}

export const sfxPresetNames: Record<SfxPreset, string> = {
  coin: '코인',
  jump: '점프',
  click: '클릭',
  failure: '실패',
  land: '착지',
  hit: '피격',
  pickup: '밝은 획득',
  bounce: '가벼운 점프',
  softLand: '부드러운 착지',
}

export const sparkPresets = [
  { id: 'spark', name: '획득 반짝임' },
  {
    id: 'impact',
    name: '피격 불꽃',
    settings: { colorRGBA: [1, 0.29, 0.15, 1], count: 22, speedPxPerSec: 210, lifetimeSec: 0.22 },
  },
  {
    id: 'dust',
    name: '착지 먼지',
    settings: { colorRGBA: [0.76, 0.64, 0.49, 0.8], count: 18, speedPxPerSec: 46, lifetimeSec: 0.55 },
  },
  {
    id: 'magic',
    name: '마법 반짝임',
    settings: { colorRGBA: [0.67, 0.49, 1, 1], count: 26, speedPxPerSec: 90, lifetimeSec: 0.75 },
  },
] satisfies { id: string; name: string; settings?: Omit<Spark, 'id' | 'path' | 'kind'> }[]

const melody = (pitches: number[], lengthBeats: number): Music['notes'] =>
  pitches.map((midiNote, i) => ({ midiNote, startBeat: i * lengthBeats, lengthBeats }))

export const musicPresets = [
  { id: 'music', name: '빈 패턴' },
  {
    id: 'explore',
    name: '잔잔한 탐색',
    settings: { bpm: 90, notes: [...melody([60, 67, 64, 67, 62, 69, 65, 69], 0.5), ...melody([48, 50], 2)] },
  },
  {
    id: 'village',
    name: '밝은 마을',
    settings: {
      bpm: 132,
      notes: [...melody([72, 76, 79, 76, 74, 77, 81, 79], 0.5), ...melody([60, 55, 62, 55], 1)],
    },
  },
  {
    id: 'tension',
    name: '긴장',
    settings: { bpm: 106, notes: [...melody([45, 45, 46, 45, 45, 45, 46, 48], 0.5), ...melody([64, 65], 2)] },
  },
] satisfies { id: string; name: string; settings?: Pick<Music, 'bpm' | 'notes'> }[]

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
