import hashes from '../../catalog/files.json' with { type: 'json' }
import { file, project, sha, type Bytes } from '../project/model.ts'
import { installPackage, planPackage, type CatalogPackage } from '../packages/install.ts'

export type StaticFile = { source: string; sha256: string; size: number }
export function catalogFile(source: keyof typeof hashes): StaticFile {
  return { source, ...hashes[source] }
}

export const anim8: CatalogPackage = {
  name: 'anim8',
  version: '2.3.0',
  commit: '539cc26fee6517a37448ee70ee830e56921137be',
  url: 'https://github.com/kikito/anim8/tree/539cc26fee6517a37448ee70ee830e56921137be',
  licenseName: 'MIT · Enrique García Cota',
  license: 'licenses/anim8.txt',
  module: 'libs.anim8',
  dependencies: [],
  files: {
    'libs/anim8.lua': catalogFile('packages/anim8/anim8.lua'),
    'licenses/anim8.txt': catalogFile('packages/anim8/MIT.txt'),
  },
}

type Resource = {
  path: string
  file: StaticFile
  dimensions?: readonly [number, number]
  notice?: boolean
}

function asset(
  name: `assets/${string}` & keyof typeof hashes,
  dimensions?: Resource['dimensions'],
): Resource {
  return { path: name, file: catalogFile(name), dimensions }
}

export type Recipe = {
  id: string
  version: string
  title: string
  instructions: string
  edits: { symbol: string; initial: string; suggested: string }[]
  expected: { before: string; after: string }
  files: Record<string, StaticFile>
  assets: Resource[]
  help: string[]
  package?: { spec: CatalogPackage; main: StaticFile }
}

type Description = Omit<Recipe, 'id' | 'version' | 'files' | 'assets' | 'help'> & {
  assets?: Resource[]
  help?: string[]
}
const recipe = (id: string, main: keyof typeof hashes, data: Description): Recipe => ({
  id,
  version: '1.0.0',
  ...data,
  assets: data.assets ?? [],
  help: data.help ?? [],
  files: { 'main.lua': catalogFile(main), 'conf.lua': catalogFile('recipes/conf.lua') },
})
const value = (symbol: string, initial: string, suggested: string) => ({ symbol, initial, suggested })
const expected = (before: string, after: string) => ({ before, after })
const graphics = (...names: string[]) => names.map((n) => 'love.graphics.' + n)

export const recipes = [
  recipe('R01', 'recipes/movement/main.lua', {
    title: '이동',
    instructions: '방향키를 눌러 도형을 움직여 보세요.',
    edits: [value('speed', '120', '240')],
    expected: expected('오른쪽 키를 0.5초 누르면 x=160', '같은 시간에 x=220'),
    help: [...graphics('setColor', 'rectangle'), 'love.keyboard.isDown'],
  }),
  recipe('R02', 'recipes/scene/main.lua', {
    title: '장면 전환',
    instructions: 'Enter를 눌러 초원과 숲을 오가세요.',
    edits: [value('delay', '0.25', '1')],
    expected: expected('요청 후 0.5초면 숲', '요청 후 0.5초에는 초원, 1초 뒤에는 숲'),
    help: graphics('setColor', 'rectangle', 'print'),
  }),
  recipe('R03', 'recipes/dialogue/main.lua', {
    title: '대화 분기',
    instructions: '왼쪽으로 남기 또는 오른쪽으로 가기를 고르고 Enter로 대화를 닫으세요.',
    edits: [value('requiredStars', '3', '4')],
    expected: expected('가기를 고르면 숲으로 가자!', '가기를 골라도 조금 더 걸어 볼까?'),
    assets: [
      asset('assets/ko.ttf'),
      { path: 'licenses/NotoSansKR.txt', file: catalogFile('assets/NotoSansKR.txt'), notice: true },
    ],
    help: graphics('newFont', 'setFont', 'setColor', 'print'),
  }),
  recipe('R04', 'recipes/image/main.lua', {
    title: '이미지',
    instructions: '캐릭터가 그려지는 위치와 크기를 확인하세요.',
    edits: [value('scale', '1', '2')],
    expected: expected('(100, 100)에 32 × 32', '같은 위치에서 64 × 64'),
    assets: [asset('assets/hero.png', [32, 32])],
    help: graphics('setDefaultFilter', 'newImage', 'setColor', 'draw'),
  }),
  recipe('R05', 'recipes/animation/main.lua', {
    title: '걷기 애니메이션',
    instructions: '네 장의 시트가 재생되는 속도를 비교하세요.',
    edits: [value('fps', '4', '8')],
    expected: expected('0.25초에 두 번째 프레임 · 한 주기 1초', '0.25초에 세 번째 프레임 · 한 주기 0.5초'),
    assets: [asset('assets/walk.png', [128, 32])],
    help: [
      ...graphics('newImage', 'newQuad', 'setColor', 'draw'),
      'Texture:setFilter',
      'Texture:getDimensions',
    ],
    package: { spec: anim8, main: catalogFile('recipes/animation/anim8.lua') },
  }),
  recipe('R06', 'recipes/fit/main.lua', {
    title: '화면 크기 대응',
    instructions: '가상 출력 영역의 크기를 바꿔 Fit 배율과 여백을 비교하세요.',
    edits: [value('outputWidth', '1280', '1024'), value('outputHeight', '720', '768')],
    expected: expected('2배 · 여백 없음', '1.6배 · 내용 1024 × 576 · 상하 여백 각 96px'),
    help: graphics('setColor', 'rectangle', 'push', 'translate', 'scale', 'pop', 'print'),
  }),
  recipe('R07', 'recipes/particles/main.lua', {
    title: '파티클',
    instructions: 'Space로 반짝임을 한 번씩 방출하세요.',
    edits: [value('count', '8', '16')],
    expected: expected('입자 8개 · 0.6초 뒤에 사라짐', '입자 16개 · 같은 시간에 사라짐'),
    assets: [asset('assets/particle.png')],
    help: [
      ...graphics('newImage', 'newParticleSystem', 'setColor', 'draw'),
      ...['setParticleLifetime', 'setEmissionArea', 'setLinearAcceleration', 'emit', 'update'].map(
        (key) => 'ParticleSystem:' + key,
      ),
    ],
  }),
  recipe('R08', 'recipes/sound/main.lua', {
    title: '효과음',
    instructions: 'Space를 누르세요. 키를 놓고 다시 누르면 처음부터 재생합니다.',
    edits: [value('soundPath', '"assets/tone.wav"', '"assets/chime.wav"')],
    expected: expected('0.25초 톤', '0.5초 차임'),
    assets: [asset('assets/tone.wav'), asset('assets/chime.wav')],
    help: [...graphics('setColor', 'print'), 'love.audio.newSource', 'Source:play', 'Source:stop'],
  }),
  recipe('R09', 'recipes/music/main.lua', {
    title: '음악 반복',
    instructions: '재생 중 Enter로 장면을 오가세요.',
    edits: [value('looping', 'true', 'false')],
    expected: expected('2.5초 뒤에도 2초짜리 스트림 반복', '2.5초 뒤에는 재생 종료'),
    assets: [{ path: 'assets/walk.wav', file: catalogFile('assets/walk.wav') }],
    help: [
      ...graphics('setColor', 'rectangle', 'print'),
      'love.audio.newSource',
      'Source:setLooping',
      'Source:play',
      'Source:isPlaying',
    ],
  }),
]

export type Variant = 'basic' | 'package'
// The dialogue recipe and editable projects share the exact same font and OFL.
export function staticURL(f: StaticFile) {
  if (f.source === 'assets/ko.ttf') return './templates/story/assets/ko.ttf'
  if (f.source === 'assets/NotoSansKR.txt') return './templates/story/licenses/NotoSansKR.txt'
  return './catalog/' + f.source
}
export async function readStatic(f: StaticFile, signal?: AbortSignal): Promise<Bytes> {
  const response = await fetch(staticURL(f), { signal }).catch((error) => {
    if (signal?.aborted) throw error
    throw Error('카탈로그 읽기 실패 · ' + f.source + ' · ' + error)
  })
  if (!response.ok) throw Error('카탈로그 읽기 실패 · ' + f.source + ' · ' + response.status)
  const data = new Uint8Array(await response.arrayBuffer())
  if (data.byteLength !== f.size || (await sha(data)) !== f.sha256)
    throw Error('카탈로그 해시 불일치 · ' + f.source)
  return data
}

export async function prepareRecipe(recipe: Recipe, variant: Variant, signal?: AbortSignal) {
  const packaged = variant === 'package' ? recipe.package : undefined
  if (variant === 'package' && !packaged) throw Error('지원하는 예제 변형이 없습니다.')
  const files = {
    ...recipe.files,
    ...Object.fromEntries(recipe.assets.map((asset) => [asset.path, asset.file])),
    ...(packaged && { 'main.lua': packaged.main }),
  }
  const entries = await Promise.all(
    Object.entries(files).map(async ([path, item]) => file(path, await readStatic(item, signal))),
  )
  const p = project('예제 · ' + recipe.title, entries)
  p.licenses = recipe.assets.filter((asset) => asset.notice).map((asset) => asset.path)
  if (!packaged) return p
  const plan = planPackage(p, [packaged.spec], packaged.spec)
  return installPackage(plan, p, (f) => readStatic(f, signal))
}
