import { makeCatalog, validateCatalog, catalogLua, type Catalog } from './catalog.ts'
import { assetSourceRoot, putGroup, sourceFiles } from './asset.ts'
import { checkUserPath, decode, encode, type Project, type Asset, type Files } from './model.ts'
import { makeWorld, worldDependencies, validateWorld, worldLua, type World } from './world.ts'
import { makeContent, contentDependencies, validateContent, contentLua, type Content } from './content.ts'
import { cueLua, lightLua, validateCue, validateLight, type Cue, type Light } from './cues.ts'

export type KitData = { kind: 'world'; world: World } | Content | Cue | Light | Catalog
export type KitKind = KitData['kind']
export type Kit = { id: string; path: string; data: KitData }
export const kitNames = {
  catalog: '규칙 표',
  world: '월드',
  ui: 'UI',
  story: '스토리',
  data: '게임 데이터',
  cue: '이벤트',
  light: '조명',
}
export const kitVersion = 'fullinlove-kit-1'
export const isKitAsset = (a: Asset) => a.generatorVersion === kitVersion
export const kitFor = (p: Project, path: string) =>
  p.assets.find((a) => isKitAsset(a) && (a.sourcePaths[0] === path || a.outputPaths[0] === path))

export function makeKit(p: Project, kind: KitKind, path: string, preset?: string): Kit {
  const data: KitData =
    kind === 'catalog'
      ? makeCatalog(preset)
      : kind === 'world'
        ? { kind, world: makeWorld(p, preset) }
        : kind === 'cue'
          ? { kind, key: 'space', text: '+100', sound: '', effect: '', x: 320, y: 180 }
          : kind === 'light'
            ? { kind, x: 320, y: 180, radius: 175, strength: 70, color: '#0c1233' }
            : makeContent(p, kind, preset)
  return { id: crypto.randomUUID(), path, data }
}

function validate(doc: Kit) {
  if (typeof doc.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(doc.id)) throw Error('에셋 ID 오류')
  checkUserPath(doc.path)
  if (!/^[^.]+\.lua$/.test(doc.path) || /^(main|conf|init)\.lua$/i.test(doc.path))
    throw Error('출력 경로에 .lua 확장자를 쓰세요. 중간에 점을 넣거나 실행 파일 이름을 사용할 수 없습니다.')
  const data = doc.data
  if (!data || !Object.hasOwn(kitNames, data.kind)) throw Error('알 수 없는 에셋 종류입니다.')
  switch (data.kind) {
    case 'catalog':
      return validateCatalog(data)
    case 'world':
      return validateWorld(data.world)
    case 'cue':
      return validateCue(data)
    case 'light':
      return validateLight(data)
    default:
      return validateContent(data)
  }
}
const sourcePath = (doc: Kit) => assetSourceRoot + doc.id + '/' + doc.data.kind + '.json'
export function putKit(p: Project, doc: Kit) {
  validate(doc)
  return putGroup(
    p,
    kitVersion,
    { [sourcePath(doc)]: encode(JSON.stringify({ schemaVersion: 1, ...doc })) },
    [doc.path],
  )
}
export function readKitSource(a: Asset, files: Files): Kit {
  const path = a.sourcePaths[0]
  try {
    const doc = JSON.parse(decode(files[path]))
    if (
      !isKitAsset(a) ||
      doc.schemaVersion !== 1 ||
      a.sourcePaths.length !== 1 ||
      a.outputPaths.length !== 1 ||
      doc.path !== a.outputPaths[0] ||
      sourcePath(doc) !== path
    )
      throw Error('경로나 원본 버전을 확인하세요.')
    validate(doc)
    return { id: doc.id, path: doc.path, data: doc.data }
  } catch (e) {
    throw Error(path + ' · ' + e)
  }
}
export function readKit(p: Project, a: Asset) {
  return readKitSource(a, sourceFiles(p, a))
}
export function kitDependencies(data: KitData): string[] {
  switch (data.kind) {
    case 'world':
      return worldDependencies(data.world)
    case 'cue':
      return [data.sound, data.effect].filter(Boolean)
    case 'catalog':
    case 'light':
      return []
    default:
      return contentDependencies(data)
  }
}
export function generateKit(a: Asset, files: Files): Files {
  const { path, data } = readKitSource(a, files)
  const source =
    data.kind === 'catalog'
      ? catalogLua(data)
      : data.kind === 'world'
        ? worldLua(data.world)
        : data.kind === 'cue'
          ? cueLua(data)
          : data.kind === 'light'
            ? lightLua(data)
            : contentLua(data)
  return { [path]: encode(source) }
}
