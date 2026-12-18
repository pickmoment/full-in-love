import { moduleName } from '../analysis/lua.ts'
import {
  checkGeneratedModules,
  checkPaths,
  checkUserPath,
  decode,
  extension,
  file,
  sha,
  type Bytes,
  type Package,
  type Project,
} from '../project/model.ts'
import type { StaticFile } from '../recipes/catalog.ts'

type Version = { name: string; version: string }
export type CatalogPackage = Version & {
  commit: string
  url: string
  licenseName: string
  license: string
  module: string
  dependencies: Version[]
  files: Record<string, StaticFile>
}
type PlannedPackage = { spec: CatalogPackage; lock: Package; installed: boolean }
export type InstallPlan = { snapshot: Project; packages: PlannedPackage[] }

const label = ({ name, version }: Version) => name + '@' + version

function toLock(spec: CatalogPackage): Package {
  if (!Object.hasOwn(spec.files, spec.license))
    throw Error(label(spec) + ' · 라이선스 누락 · ' + spec.license)
  if (!Object.keys(spec.files).some((path) => extension(path) === 'lua' && moduleName(path) === spec.module))
    throw Error(label(spec) + ' · 모듈 경로 누락 · ' + spec.module)
  for (const path of Object.keys(spec.files)) checkUserPath(path)
  return {
    name: spec.name,
    version: spec.version,
    url: spec.url,
    files: Object.fromEntries(Object.entries(spec.files).map(([path, f]) => [path, f.sha256])),
    license: spec.license,
    dependencies: spec.dependencies.map((ref) => ref.name),
  }
}
export const sameLock = (a: Package, b: Package) =>
  a.name === b.name &&
  a.version === b.version &&
  a.url === b.url &&
  a.license === b.license &&
  a.dependencies.length === b.dependencies.length &&
  a.dependencies.every((dep) => b.dependencies.includes(dep)) &&
  Object.keys(a.files).length === Object.keys(b.files).length &&
  Object.entries(a.files).every(([path, hash]) => b.files[path] === hash)

export function planPackage(p: Project, catalog: CatalogPackage[], root: Version): InstallPlan {
  const ordered = new Map<string, PlannedPackage>()
  const visiting = new Map<string, Version>()
  function resolve(ref: Version) {
    const chain = () => [...visiting.values(), ref].map(label).join(' → ')
    if (visiting.has(ref.name)) throw Error('순환 의존성 · ' + chain())
    const done = ordered.get(ref.name)
    if (done) {
      if (done.spec.version !== ref.version) throw Error('버전 충돌 · ' + chain() + ' ↔ ' + label(done.spec))
      return
    }
    const spec = catalog.find((pkg) => pkg.name === ref.name && pkg.version === ref.version)
    if (!spec) throw Error('고정 패키지를 찾을 수 없습니다 · ' + chain())
    const lock = toLock(spec)
    const installed = p.packages.find((pkg) => pkg.name === spec.name)
    if (installed && !sameLock(installed, lock)) {
      const paths = new Set([...Object.keys(installed.files), ...Object.keys(lock.files)])
      const changed = [...paths].filter((path) => installed.files[path] !== lock.files[path])
      throw Error(
        '설치 정보 충돌 · ' +
          label(installed) +
          ' ↔ ' +
          label(spec) +
          ' · ' +
          (changed.join(', ') || lock.license),
      )
    }
    visiting.set(spec.name, spec)
    spec.dependencies.forEach(resolve)
    visiting.delete(spec.name)
    ordered.set(spec.name, { spec, lock, installed: !!installed })
  }
  resolve(root)

  const owners = new Map(p.files.map((f) => [f.path, f.owner as string]))
  for (const item of p.assets) for (const path of item.outputPaths) owners.set(path, 'generated')
  for (const pkg of p.packages) for (const path of Object.keys(pkg.files)) owners.set(path, label(pkg))
  const paths = [...owners.keys()]
  for (const { lock, installed } of ordered.values()) {
    for (const path of Object.keys(lock.files)) {
      if (installed) continue
      try {
        checkPaths([...paths, path])
      } catch (error) {
        const occupied = [...owners].filter(([candidate]) => {
          const a = candidate.normalize('NFC').toLowerCase()
          const b = path.normalize('NFC').toLowerCase()
          return (
            a === b ||
            a.startsWith(b + '/') ||
            b.startsWith(a + '/') ||
            (a.split('/')[0] === b.split('/')[0] && candidate.split('/')[0] !== path.split('/')[0])
          )
        })
        throw Error(
          label(lock) +
            ' · ' +
            error +
            ' · ' +
            occupied.map(([p, owner]) => p + ' (' + owner + ')').join(', '),
        )
      }
      paths.push(path)
      owners.set(path, label(lock))
    }
  }
  for (const { spec } of ordered.values()) {
    const provided = paths.filter(
      (path) =>
        extension(path) === 'lua' &&
        moduleName(path.normalize('NFC').toLowerCase()) === spec.module.normalize('NFC').toLowerCase(),
    )
    if (provided.length > 1)
      throw Error(
        '모듈 경로가 중복됩니다 · ' +
          spec.module +
          ' · ' +
          provided.map((path) => path + ' (' + owners.get(path) + ')').join(', '),
      )
  }
  checkGeneratedModules(
    p.assets.flatMap((a) => a.outputPaths),
    paths,
  )
  return { snapshot: p, packages: [...ordered.values()] }
}

export async function installPackage(
  plan: InstallPlan,
  current: Project,
  load: (file: StaticFile) => Promise<Bytes>,
): Promise<Project> {
  if (plan.snapshot !== current) throw Error('프로젝트가 바뀌었습니다. 설치 내용을 다시 확인하세요.')
  const results = await Promise.all(
    plan.packages.flatMap(({ spec, installed }) =>
      Object.entries(spec.files).map(async ([path, descriptor]) => {
        const existing = current.files.find((f) => f.path === path && f.owner === 'package')
        const data = installed ? existing?.data : await load(descriptor)
        if (!data || data.byteLength !== descriptor.size || (await sha(data)) !== descriptor.sha256)
          throw Error(label(spec) + ' · ' + (installed ? '복구 필요' : '해시 불일치') + ' · ' + path)
        if (['lua', 'txt'].includes(extension(path)) && !decode(data).trim())
          throw Error(label(spec) + ' · 빈 파일 · ' + path)
        return installed ? [] : [file(path, data, 'package')]
      }),
    ),
  )
  const added = plan.packages.filter((entry) => !entry.installed)
  return added.length
    ? {
        ...current,
        revision: current.revision + 1,
        pathsVersion: current.pathsVersion + 1,
        files: [...current.files, ...results.flat()],
        packages: [...current.packages, ...added.map((entry) => entry.lock)],
      }
    : current
}
