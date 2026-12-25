import type { AssetLabId, PracticeId, MasterId, GenreId } from './course-ids.ts'
import { sha } from '../runtime/integrity.ts'
import { raster } from './png.ts'
export const scenePath = '.fullinlove/sources/scene/placement.json'
export type Bytes = Uint8Array<ArrayBuffer>
export type Files = Record<string, Bytes>
export type Entry = {
  id: string
  imported?: true
  path: string
  owner: 'user' | 'package' | 'generated' | 'source'
  data: Bytes
  version: number
}
export type Asset = {
  sourcePaths: string[]
  outputPaths: string[]
  generatorVersion: string
  outputIds?: string[]
  error?: string
  status: 'ready' | 'failed' | 'pending'
  sourceHashes: Record<string, string>
}
export type Package = {
  name: string
  version: string
  url: string
  files: Record<string, string>
  license: string
  dependencies: string[]
}
export * from './course-ids.ts'
export type ReleaseInfo = {
  title: string
  creator: string
  version: string
  description: string
  credits: string
}
export type AssetRights = {
  fileId: string
  author: string
  source: string
  commercial: string
  redistribution: string
  noticeId: string
  confirmed: boolean
}
export type ReleaseDraft = ReleaseInfo & {
  controls: string
  coverId: string
  screenshots: string[]
  rights: AssetRights[]
  checks: string[]
  trial: string
  issues: { version: string; inputs: string; result: string }[]
}
export const validReleaseId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)
export const releaseMediaRoot = '.fullinlove/sources/release/'
export type CourseProgress = {
  foundationVersion?: 2
  basicsCourse?: number
  assetCourse?: number
  assetLab?: { id: AssetLabId; completed: number }
  labCourse?: number
  starCourse?: number
  rainCourse?: number
  advancedCourse?: { id: PracticeId; completed: number }
  masterCourse?: { id: MasterId; completed: number; release?: ReleaseInfo }
  genreCourse?: { curriculum?: 2 | 3; id: GenreId; completed: number; release?: ReleaseInfo }
}
export type Project = CourseProgress & {
  releaseId?: string
  release?: ReleaseDraft
  practiceNotes?: Record<string, string>
  projectId: string
  name: string
  revision: number
  pathsVersion: number
  files: Entry[]
  assets: Asset[]
  packages: Package[]
  licenses: string[]
}
export { runtimeHashes, target } from '../runtime/integrity.ts'
export { sha }
export const encode = (s: string) => new TextEncoder().encode(s)
export const decode = (data: Bytes) => new TextDecoder('utf-8', { fatal: true }).decode(data)
export function checkPaths(paths: string[]) {
  const nodes = new Map<string, { path: string; dir: boolean; explicit: boolean }>()
  for (const path of paths) {
    if (!path || /[\\:\x00-\x1f<>"|?*]/.test(path)) throw Error('잘못된 경로 · ' + path)
    const dir = path.endsWith('/')
    const parts = (dir ? path.slice(0, -1) : path).split('/')
    for (const [i, part] of parts.entries()) {
      if (!part || /[. ]$/.test(part) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part))
        throw Error('잘못된 경로 · ' + path)
      const name = parts.slice(0, i + 1).join('/')
      const key = name.normalize('NFC').toLowerCase()
      const explicit = i === parts.length - 1
      const directory = dir || !explicit
      const other = nodes.get(key)
      if (other && (other.dir !== directory || other.path !== name || (explicit && other.explicit))) {
        throw Error('경로 충돌 · ' + other.path + ' ↔ ' + path)
      }
      if (!other || explicit) nodes.set(key, { path: name, dir: directory, explicit })
    }
  }
}
export function checkUserPath(path: string) {
  checkPaths([path])
  if (/^\.fullinlove(\/|$)/i.test(path) || !/^.+\.(lua|png|wav|ogg|ttf|txt)$/i.test(path))
    throw Error('Lua, PNG, WAV, OGG, TTF, TXT 경로를 지정하세요 · ' + path)
}
export function checkGeneratedModules(outputs: string[], paths: string[]) {
  const modules = new Map<string, string>()
  for (const path of paths) {
    if (extension(path) !== 'lua') continue
    const name = path
      .normalize('NFC')
      .toLowerCase()
      .replace(/\.lua$/, '')
      .replace(/\/init$/, '')
      .replaceAll('/', '.')
    const other = modules.get(name)
    if (other && other !== path && (outputs.includes(path) || outputs.includes(other)))
      throw Error('Lua 모듈 경로 충돌 · ' + other + ' ↔ ' + path)
    if (!other || outputs.includes(path)) modules.set(name, path)
  }
}
export function file(path: string, data: Bytes, owner: Entry['owner'] = 'user'): Entry {
  return { path, data, id: crypto.randomUUID(), owner, version: 0 }
}
export function project(name: string, files: Entry[]): Project {
  checkPaths(files.map((f) => f.path))
  const projectId = crypto.randomUUID()
  return {
    projectId,
    releaseId: projectId,
    name,
    revision: 1,
    pathsVersion: 1,
    files,
    assets: [],
    packages: [],
    licenses: [],
  }
}
// A newly registered or graduation project starts a separate release and test history.
export function copyProject(source: Project, name: string): Project {
  const { files, assets, packages, licenses, release } = source
  const old = source.masterCourse?.release ?? source.genreCourse?.release
  const copy = project(name, files)
  if (release) copy.release = { ...release, checks: [], issues: [] }
  else if (old)
    copy.release = {
      ...old,
      controls: '',
      coverId: '',
      screenshots: [],
      rights: [],
      checks: [],
      trial: '',
      issues: [],
    }
  return { ...copy, assets, packages, licenses }
}
// Commands never write into previous entries or byte buffers. A shallow project
// snapshot can therefore safely outlive an asynchronous save, export or run.
export function change(p: Project, id: string | null, next?: { path: string; data: Bytes }): Project {
  const old = p.files.find((f) => f.id === id)
  if (id && (!old || old.owner !== 'user')) throw Error('편집할 수 없는 파일입니다.')
  if (next) {
    checkUserPath(next.path)
    if (old && extension(old.path) !== extension(next.path)) throw Error('파일 형식은 변경할 수 없습니다.')
    if (!old || old.path !== next.path) {
      // Paths of missing package files and pending generated outputs are still reserved.
      const reserved = new Set([
        ...p.files.filter((f) => f !== old).map((f) => f.path),
        ...p.packages.flatMap((pkg) => Object.keys(pkg.files)),
        ...p.assets.flatMap((a) => a.outputPaths),
      ])
      checkPaths([...reserved, next.path])
      if (extension(next.path) === 'lua')
        checkGeneratedModules(
          p.assets.flatMap((a) => a.outputPaths),
          [...reserved, next.path],
        )
    }
  }
  let files = p.files.filter((f) => f !== old)
  if (next) {
    if (old) files = p.files.map((f) => (f === old ? { ...f, ...next, version: f.version + 1 } : f))
    else files.push(file(next.path, next.data))
  }
  if (old && next && old.path !== next.path && extension(next.path) === 'png') {
    files = files.map((f) => {
      if (f.path !== scenePath) return f
      const placement = JSON.parse(decode(f.data))
      let changed = false
      for (const item of placement.items)
        if (item.assetId === old.id) {
          item.lastPath = next.path
          changed = true
        }
      return changed ? { ...f, version: f.version + 1, data: encode(JSON.stringify(placement)) } : f
    })
  }
  return {
    ...p,
    files,
    revision: p.revision + 1,
    pathsVersion: p.pathsVersion + Number(old?.path !== next?.path),
  }
}
export async function recoverPackageFile(p: Project, path: string, data: Bytes): Promise<Project> {
  const pkg = p.packages.find((pkg) => Object.hasOwn(pkg.files, path))
  if (!pkg || p.files.some((f) => f.path === path)) throw Error('복구할 패키지 파일이 없습니다.')
  if ((await sha(data)) !== pkg.files[path])
    throw Error(pkg.name + ' ' + pkg.version + '의 고정 해시와 다릅니다 · ' + path)
  if (['lua', 'txt'].includes(extension(path))) decode(data)
  return {
    ...p,
    revision: p.revision + 1,
    pathsVersion: p.pathsVersion + 1,
    files: [...p.files, file(path, data, 'package')],
  }
}
export const extension = (path: string) => path.split('.').pop()!.toLowerCase()
export const luaFiles = (p: Project) =>
  p.files.filter((f) => extension(f.path) === 'lua' && f.owner !== 'source')
export const paths = (p: Project) => p.files.filter((f) => f.owner !== 'source').map((f) => f.path)
// Reject other codecs in an Ogg container, including Opus.
export function isVorbis(data: Bytes) {
  if (data.length < 58 || data[26] !== 1 || data[27] !== 30) return false
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  return (
    view.getUint32(0) === 0x4f676753 &&
    data[4] === 0 &&
    data[5] === 2 &&
    data[28] === 1 &&
    view.getUint32(29) === 0x766f7262 &&
    view.getUint16(33) === 0x6973 &&
    view.getUint32(35) === 0 &&
    [1, 2].includes(data[39]) &&
    view.getUint32(40, true) > 0
  )
}

export async function validateFile(path: string, data: Bytes) {
  checkUserPath(path)
  try {
    switch (extension(path)) {
      case 'lua':
      case 'txt':
        if (decode(data).includes('\0')) throw Error()
        break
      case 'png': {
        if (data[0] !== 137 || decode(data.slice(1, 4)) !== 'PNG') throw Error()
        raster(data)
        break
      }
      case 'ttf': {
        if (new DataView(data.buffer, data.byteOffset).getUint32(0) !== 65536) throw Error()
        await new FontFace('Imported', data).load()
        break
      }
      case 'ogg':
      case 'wav':
        if (
          extension(path) === 'ogg'
            ? !isVorbis(data)
            : decode(data.slice(0, 4)) !== 'RIFF' || decode(data.slice(8, 12)) !== 'WAVE'
        )
          throw Error()
        await new OfflineAudioContext(2, 1, 44100).decodeAudioData(data.slice().buffer)
    }
  } catch (e) {
    throw Error('파일 형식을 확인할 수 없습니다 · ' + path + (extension(path) === 'png' ? ' · ' + e : ''))
  }
}
export async function loadTemplate(path: string) {
  const res = await fetch('./' + path)
  if (!res.ok) throw Error('예제 읽기 실패 · ' + path)
  return new Uint8Array(await res.arrayBuffer())
}
export async function template(kind: 'walk' | 'blank' | 'basics' | 'lab' | 'star' | 'rain') {
  if (kind === 'walk') {
    const { story } = await import('./story.ts')
    return story(loadTemplate)
  }
  const [main, font, license] = await Promise.all([
    loadTemplate('templates/' + kind + '/main.lua'),
    loadTemplate('templates/story/assets/ko.ttf'),
    loadTemplate('templates/story/licenses/NotoSansKR.txt'),
  ])
  const notice = 'licenses/NotoSansKR.txt'
  const files = [file('main.lua', main), file('assets/ko.ttf', font), file(notice, license)]
  if (kind !== 'blank') {
    const extras = {
      basics: ['space.lua', 'conf.lua'],
      lab: ['station.lua', 'rules.lua', 'conf.lua'],
      star: ['sky.lua', 'conf.lua', 'assets/star.png'],
      rain: ['rain.lua', 'conf.lua'],
    }[kind]
    files.push(
      ...(await Promise.all(
        extras.map(async (path) => file(path, await loadTemplate('templates/' + kind + '/' + path))),
      )),
    )
  }
  const result = project(
    {
      basics: '달까지 첫 비행',
      lab: '달 기지 탐사',
      star: '별콩 잡기',
      rain: '보석비',
      blank: '빈 프로젝트',
    }[kind],
    files,
  )
  result.licenses = [notice]
  if (kind === 'basics' || kind === 'lab') result.foundationVersion = 2
  if (kind === 'basics') result.basicsCourse = 0
  if (kind === 'lab') result.labCourse = 0
  if (kind === 'star') result.starCourse = 0
  if (kind === 'rain') result.rainCourse = 0
  return result
}
