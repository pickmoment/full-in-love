import { courses } from '../course/records.ts'
import { isKitAsset } from './kit.ts'
import {
  practiceIds,
  isAcademyId,
  isAssetLabId,
  isMasterId,
  genreIds,
  checkGeneratedModules,
  checkPaths,
  checkUserPath,
  decode,
  encode,
  extension,
  validReleaseId,
  sha,
  target,
  type Project,
  type Files,
  type Bytes,
  type Entry,
  type ReleaseInfo,
  type ReleaseDraft,
} from './model.ts'
import { scene, scenePath } from './art.ts'
import { isEffectAsset } from './effects.ts'
import {
  collectOutputs,
  generateAsset,
  hashSources,
  supportsGeneration,
  validateSources,
  type Generator,
} from './generation.ts'
export type { Generator } from './generation.ts'
export const metaPath = '.fullinlove/project.json'
export const lockPath = '.fullinlove/packages.lock.json'
const json = (value: unknown) => encode(JSON.stringify(value, null, 2))
export type Manifest = Omit<Project, 'packages' | 'files'> & {
  files: (Omit<Entry, 'data'> & { hash: string })[]
  packageLockHash: string
  schemaVersion: 1
  target: typeof target
}
const hashPattern = /^[a-f0-9]{64}$/
const name = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const count = (v: number) => Number.isSafeInteger(v) && v >= 0
const field = (v: unknown, max: number) => typeof v === 'string' && v.length <= max
const strings = (v: unknown) => Array.isArray(v) && v.every(name) && new Set(v).size === v.length
// Incomplete drafts must survive autosave and backup while a creator is typing.
function validDraft(d: ReleaseDraft) {
  return (
    !!d &&
    field(d.title, 60) &&
    field(d.creator, 60) &&
    field(d.version, 24) &&
    field(d.description, 600) &&
    field(d.credits, 800) &&
    field(d.controls, 1200) &&
    typeof d.coverId === 'string' &&
    strings(d.screenshots) &&
    d.screenshots.length <= 3 &&
    strings(d.checks) &&
    field(d.trial, 600) &&
    Array.isArray(d.issues) &&
    d.issues.every((i) => i && field(i.version, 24) && field(i.inputs, 600) && field(i.result, 600)) &&
    Array.isArray(d.rights) &&
    d.rights.every(
      (r) =>
        r &&
        name(r.fileId) &&
        field(r.author, 120) &&
        field(r.source, 600) &&
        field(r.commercial, 300) &&
        field(r.redistribution, 300) &&
        typeof r.noticeId === 'string' &&
        typeof r.confirmed === 'boolean',
    ) &&
    strings(d.rights.map((r) => r.fileId))
  )
}
export function validRelease(data: unknown): data is ReleaseInfo {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false
  const { title, creator, version, description, credits } = data as ReleaseInfo
  return (
    name(title) &&
    title.length <= 60 &&
    name(creator) &&
    creator.length <= 60 &&
    typeof version === 'string' &&
    version.length <= 24 &&
    /^\d+\.\d+\.\d+$/.test(version) &&
    name(description) &&
    description.length <= 600 &&
    name(credits) &&
    credits.length <= 800
  )
}
const hashes = (v: Record<string, string>) =>
  !!v &&
  typeof v === 'object' &&
  !Array.isArray(v) &&
  Object.values(v).every((h) => typeof h === 'string' && hashPattern.test(h))
export async function describe(p: Project) {
  const { packages, files, assets, ...header } = p
  const lock = json({ packages })
  const all = await Promise.all(files.map(async ({ data, ...f }) => ({ ...f, hash: await sha(data) })))
  const byPath = new Map(all.map((f) => [f.path, f]))
  const excluded = new Set<string>()
  const groups = assets.map((a) => {
    const ready =
      a.status === 'ready' &&
      a.sourcePaths.every((path) => byPath.get(path)?.hash === a.sourceHashes[path]) &&
      a.outputPaths.every((path) => byPath.get(path)?.owner === 'generated')
    if (!ready) a.outputPaths.forEach((path) => excluded.add(path))
    const sourceHashes = supportsGeneration(a)
      ? Object.fromEntries(
          a.sourcePaths.map((path) => {
            const source = byPath.get(path)
            if (source?.owner !== 'source') throw Error('필수 원본 누락 · ' + path)
            return [path, source.hash]
          }),
        )
      : a.sourceHashes
    return {
      ...a,
      sourceHashes,
      status: ready ? ('ready' as const) : a.status === 'failed' ? ('failed' as const) : ('pending' as const),
    }
  })
  const manifest: Manifest = {
    ...header,
    schemaVersion: 1,
    target,
    assets: groups,
    packageLockHash: await sha(lock),
    files: all.filter((f) => !excluded.has(f.path)),
  }
  const bytes: Files = Object.fromEntries(
    files.filter((f) => !excluded.has(f.path)).map((f) => [f.path, f.data]),
  )
  return { manifest, bytes, lock }
}
function validate(m: Manifest, packages: Project['packages'], fromBackup: boolean) {
  if (!m || m.schemaVersion !== 1) throw Error('지원하지 않는 프로젝트 형식입니다.')
  if (m.releaseId !== undefined && !validReleaseId(m.releaseId)) throw Error('출시 ID 오류')
  if (m.release !== undefined && !validDraft(m.release)) throw Error('출시 정보 오류')
  const { loveVersion, webRuntimeId } = m.target ?? {}
  const currentTarget = loveVersion === target.loveVersion && webRuntimeId === target.webRuntimeId
  // Local projects can be reopened after the upgrade. Imported backups use the current target.
  const previousLocalTarget =
    !fromBackup && loveVersion === '11.4' && webRuntimeId === 'love.js-11.4.1-compat'
  if (!currentTarget && !previousLocalTarget)
    throw Error(`LÖVE ${target.loveVersion} 대상의 ${fromBackup ? '편집용 백업' : '저장본'}이 필요합니다.`)
  if (
    !name(m.name) ||
    !name(m.projectId) ||
    !count(m.revision) ||
    !count(m.pathsVersion) ||
    ![m.files, m.assets, m.licenses, packages].every(Array.isArray)
  )
    throw Error(metaPath + ' · 잘못된 목록')
  const ids = new Set<string>()
  const registry = new Map<string, Entry['owner']>()
  for (const f of m.files) {
    if (
      !name(f.id) ||
      (f.imported !== undefined && f.imported !== true) ||
      ids.has(f.id) ||
      !name(f.path) ||
      f.path.endsWith('/') ||
      !count(f.version) ||
      !hashPattern.test(f.hash) ||
      !['user', 'source', 'package', 'generated'].includes(f.owner)
    )
      throw Error('잘못된 파일 정보 · ' + f.path)
    if (f.owner === 'user') checkUserPath(f.path)
    if (
      f.owner === 'source' ? !f.path.startsWith('.fullinlove/sources/') : /^\.fullinlove(\/|$)/i.test(f.path)
    )
      throw Error('원본 경로 오류 · ' + f.path)
    ids.add(f.id)
    registry.set(f.path, f.owner)
  }
  const outputs = new Set<string>()
  for (const a of m.assets) {
    if (
      !name(a.generatorVersion) ||
      !['ready', 'failed', 'pending'].includes(a.status) ||
      !hashes(a.sourceHashes) ||
      !Array.isArray(a.sourcePaths) ||
      !a.sourcePaths.length ||
      !Array.isArray(a.outputPaths) ||
      !a.outputPaths.length
    )
      throw Error('생성 원본 정보 오류')
    for (const path of a.sourcePaths)
      if (registry.get(path) !== 'source') throw Error('필수 원본 누락 · ' + path)
    for (const path of a.outputPaths) {
      if (
        !name(path) ||
        path.endsWith('/') ||
        /^\.fullinlove(\/|$)/i.test(path) ||
        outputs.has(path) ||
        (registry.has(path) && registry.get(path) !== 'generated')
      )
        throw Error('생성 경로 충돌 · ' + path)
      outputs.add(path)
    }
  }
  const locked = new Set<string>()
  const names = new Map<string, string[]>()
  for (const pkg of packages) {
    if (
      !pkg ||
      !name(pkg.name) ||
      names.has(pkg.name) ||
      !name(pkg.version) ||
      !name(pkg.url) ||
      !hashes(pkg.files) ||
      !Object.hasOwn(pkg.files, pkg.license) ||
      !Array.isArray(pkg.dependencies) ||
      !pkg.dependencies.every(name) ||
      new Set(pkg.dependencies).size !== pkg.dependencies.length
    )
      throw Error(lockPath + ' · 잘못된 패키지 정보')
    names.set(pkg.name, pkg.dependencies)
    for (const path of Object.keys(pkg.files)) {
      if (
        !name(path) ||
        path.endsWith('/') ||
        /^\.fullinlove(\/|$)/i.test(path) ||
        locked.has(path) ||
        outputs.has(path) ||
        (registry.has(path) && registry.get(path) !== 'package')
      )
        throw Error(lockPath + ' · ' + path)
      locked.add(path)
    }
  }
  const visiting = new Set<string>()
  const resolved = new Set<string>()
  function follow(name: string) {
    if (resolved.has(name)) return
    const deps = names.get(name)
    if (!deps || visiting.has(name))
      throw Error(lockPath + ' · 의존성 오류 · ' + [...visiting, name].join(' → '))
    visiting.add(name)
    deps.forEach(follow)
    visiting.delete(name)
    resolved.add(name)
  }
  for (const name of names.keys()) follow(name)
  for (const [path, owner] of registry)
    if ((owner === 'package' && !locked.has(path)) || (owner === 'generated' && !outputs.has(path)))
      throw Error('소유자 정보 누락 · ' + path)
  const reserved = [
    ...m.files.map((f) => f.path),
    ...[...outputs, ...locked].filter((p) => !registry.has(p)),
    metaPath,
    lockPath,
  ]
  checkPaths(reserved)
  checkGeneratedModules(
    m.assets.filter(supportsGeneration).flatMap((a) => a.outputPaths),
    reserved,
  )
  checkPaths(m.licenses)
}
export async function hydrate(
  m: Manifest,
  lock: Bytes,
  bytes: Files,
  restore = false,
  generate?: Generator,
): Promise<Project> {
  if (!lock || !m || (await sha(lock)) !== m.packageLockHash)
    throw Error(lockPath + ' · 잠금 파일 누락 또는 손상')
  let packages: Project['packages']
  try {
    packages = JSON.parse(decode(lock)).packages
  } catch {
    throw Error(lockPath + ' · 읽기 실패')
  }
  validate(m, packages, restore)
  const files: Entry[] = []
  const repairable = new Set(m.assets.filter(supportsGeneration).flatMap((a) => a.outputPaths))
  const locked = new Map(packages.flatMap((pkg) => Object.entries(pkg.files)))
  for (const { hash, ...f } of m.files) {
    const data = bytes[f.path]
    if (!data || (await sha(data)) !== hash || (f.owner === 'package' && locked.get(f.path) !== hash)) {
      if ((restore && (f.owner === 'generated' || f.owner === 'package')) || repairable.has(f.path)) continue
      throw Error('파일 누락 또는 해시 불일치 · ' + f.path)
    }
    if (['lua', 'txt'].includes(extension(f.path))) {
      try {
        decode(data)
      } catch {
        if (repairable.has(f.path)) continue
        throw Error('UTF-8 읽기 실패 · ' + f.path)
      }
    }
    files.push({ ...f, data })
  }
  const assets = structuredClone(m.assets)
  const reservedIds = new Set(m.files.map((f) => f.id))
  const knownSources = new Set<string>()
  const sourceRoots = new Set<string>()
  for (const a of assets) {
    const sources = Object.fromEntries(a.sourcePaths.map((path) => [path, bytes[path]]))
    const current = await hashSources(a, sources)
    const supported = supportsGeneration(a)
    if (supported) {
      validateSources(a, sources)
      // putGroup identifies a single editable asset by its source directory.
      const source = a.sourcePaths[0]
      const root = source.slice(0, source.lastIndexOf('/'))
      if (
        sourceRoots.has(root) ||
        ((isEffectAsset(a) || isKitAsset(a)) && Object.keys(a.sourceHashes).length !== 1)
      )
        throw Error('원본 해시 또는 경로 오류 · ' + source)
      sourceRoots.add(root)
      if (!Array.isArray(a.outputIds) || a.outputIds.length !== a.outputPaths.length)
        throw Error('출력 ID 누락 · ' + a.outputPaths[0])
      for (const [i, path] of a.outputPaths.entries()) {
        const id = a.outputIds[i],
          entry = m.files.find((f) => f.path === path)
        if (!name(id) || (entry ? entry.id !== id : reservedIds.has(id)))
          throw Error('출력 ID 오류 · ' + path)
        reservedIds.add(id)
      }
      for (const path of a.sourcePaths) {
        if (knownSources.has(path) || current[path] !== a.sourceHashes[path])
          throw Error('원본 해시 또는 경로 오류 · ' + path)
        knownSources.add(path)
      }
    }
    if (
      !(supported && restore) &&
      a.status === 'ready' &&
      a.sourcePaths.every((path) => current[path] === a.sourceHashes[path]) &&
      a.outputPaths.every((path) => files.some((f) => f.path === path))
    )
      continue
    for (const path of a.outputPaths) {
      const i = files.findIndex((f) => f.path === path)
      if (i >= 0) files.splice(i, 1)
    }
    if (!restore && isEffectAsset(a) && a.status === 'failed') continue
    const generator = generate ?? (supported ? generateAsset : undefined)
    if (!generator) {
      if (a.status === 'ready') a.status = 'pending'
      continue
    }
    try {
      const generated = await generator(a, sources)
      const outputs = collectOutputs(a, generated, (path, i) => {
        const old = m.files.find((f) => f.path === path)
        return {
          id: old?.id ?? (supported ? a.outputIds![i] : crypto.randomUUID()),
          version: (old?.version ?? 0) + 1,
        }
      })
      files.push(...outputs)
      a.sourceHashes = current
      a.status = 'ready'
      delete a.error
    } catch (e) {
      a.status = 'failed'
      a.error = String(e)
    }
  }
  for (const f of files)
    if (
      f.owner === 'source' &&
      /\/(pixel|animation|spark|sfx|music|world|side|story|ui|data|light|cue|catalog)\.json$/.test(f.path) &&
      !knownSources.has(f.path)
    )
      throw Error('원본 등록 오류 · ' + f.path)
  const progress = m.advancedCourse
  const master = m.masterCourse
  const lab = m.assetLab
  if (
    lab !== undefined &&
    (!lab ||
      !isAssetLabId(lab.id) ||
      !count(lab.completed) ||
      lab.completed > courses[lab.id].total ||
      [
        m.assetCourse,
        m.genreCourse,
        m.basicsCourse,
        m.labCourse,
        m.rainCourse,
        m.starCourse,
        progress,
        master,
      ].some((v) => v !== undefined))
  )
    throw Error('고급 에셋 편집 과정 진도 오류')
  if (
    master !== undefined &&
    (!master ||
      !isMasterId(master.id) ||
      !count(master.completed) ||
      master.completed > courses[master.id].total ||
      (master.release !== undefined && !validRelease(master.release)) ||
      [m.assetCourse, m.genreCourse, m.basicsCourse, m.labCourse, m.rainCourse, m.starCourse, progress].some(
        (v) => v !== undefined,
      ))
  )
    throw Error('고급 제작 과정 진도 오류')
  const genre = m.genreCourse
  if (
    m.assetCourse !== undefined &&
    (!count(m.assetCourse) ||
      genre !== undefined ||
      progress !== undefined ||
      m.labCourse !== undefined ||
      m.basicsCourse !== undefined ||
      m.starCourse !== undefined ||
      m.rainCourse !== undefined)
  )
    throw Error('에셋 과정 진도 오류')
  if (
    genre !== undefined &&
    (!genre ||
      !genreIds.includes(genre.id) ||
      (genre.curriculum !== undefined && genre.curriculum !== 2 && genre.curriculum !== 3) ||
      !count(genre.completed) ||
      (genre.release !== undefined && !validRelease(genre.release)) ||
      m.basicsCourse !== undefined ||
      m.labCourse !== undefined ||
      progress !== undefined ||
      m.starCourse !== undefined ||
      m.rainCourse !== undefined)
  )
    throw Error('장르 과정 진도 오류')
  if (
    (m.foundationVersion !== undefined &&
      (m.foundationVersion !== 2 || (m.labCourse === undefined && m.basicsCourse === undefined))) ||
    (m.practiceNotes !== undefined &&
      ((m.foundationVersion !== 2 && progress?.id !== 'solo' && progress?.id !== 'release') ||
        !m.practiceNotes ||
        typeof m.practiceNotes !== 'object' ||
        Array.isArray(m.practiceNotes) ||
        Object.entries(m.practiceNotes).some(
          ([key, text]) =>
            !/^(step|challenge)\d{1,2}$/.test(key) || typeof text !== 'string' || text.length > 8192,
        )))
  )
    throw Error('기본기 연습장 진도 오류')
  if (
    (m.basicsCourse !== undefined || m.labCourse !== undefined) &&
    ((m.basicsCourse !== undefined && m.labCourse !== undefined) ||
      (m.basicsCourse !== undefined && !count(m.basicsCourse)) ||
      (m.labCourse !== undefined && !count(m.labCourse)) ||
      progress !== undefined ||
      m.starCourse !== undefined ||
      m.rainCourse !== undefined)
  )
    throw Error('기본기 과정 진도 오류')
  if (
    progress !== undefined &&
    (!progress ||
      !practiceIds.includes(progress.id) ||
      !count(progress.completed) ||
      ((progress.id === 'orbit' || progress.id === 'solo' || isAcademyId(progress.id)) &&
        progress.completed > courses[progress.id].total) ||
      m.rainCourse !== undefined ||
      m.starCourse !== undefined)
  )
    throw Error('심화 과정 진도 오류')
  const projectId = restore ? crypto.randomUUID() : m.projectId
  const project = {
    ...(lab ? { assetLab: { id: lab.id, completed: lab.completed } } : {}),
    ...(master ? { masterCourse: master } : {}),
    ...(genre
      ? {
          genreCourse: {
            ...(genre.curriculum ? { curriculum: genre.curriculum } : {}),
            id: genre.id,
            completed: genre.completed,
            ...(genre.release ? { release: genre.release } : {}),
          },
        }
      : {}),
    ...(m.foundationVersion ? { foundationVersion: m.foundationVersion } : {}),
    ...(m.practiceNotes ? { practiceNotes: m.practiceNotes } : {}),
    ...(m.assetCourse !== undefined ? { assetCourse: m.assetCourse } : {}),
    ...(m.labCourse !== undefined ? { labCourse: m.labCourse } : {}),
    ...(m.basicsCourse !== undefined ? { basicsCourse: m.basicsCourse } : {}),
    ...(progress ? { advancedCourse: { id: progress.id, completed: progress.completed } } : {}),
    ...(m.rainCourse !== undefined && count(m.rainCourse) ? { rainCourse: m.rainCourse } : {}),
    ...(m.starCourse !== undefined && count(m.starCourse) ? { starCourse: m.starCourse } : {}),
    projectId,
    releaseId: m.releaseId ?? (validReleaseId(m.projectId) ? m.projectId : projectId),
    ...(m.release ? { release: m.release } : {}),
    name: m.name,
    revision: m.revision,
    pathsVersion: m.pathsVersion,
    licenses: m.licenses,
    assets,
    packages,
    files,
  }
  if (files.some((f) => f.path === scenePath)) scene(project)
  return project
}
export const metadata = json
