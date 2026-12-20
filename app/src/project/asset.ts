import {
  checkGeneratedModules,
  checkPaths,
  file,
  type Asset,
  type Bytes,
  type Entry,
  type Files,
  type Project,
} from './model.ts'

export const assetSourceRoot = '.fullinlove/sources/'

export function sourceFiles(p: Project, a: Asset): Files {
  return Object.fromEntries(
    a.sourcePaths.map((path) => [path, p.files.find((f) => f.owner === 'source' && f.path === path)?.data!]),
  )
}

function sameBytes(a: Bytes, b: Bytes) {
  return a === b || (a.length === b.length && a.every((byte, i) => byte === b[i]))
}

export function putGroup(
  p: Project,
  generatorVersion: string,
  input: Files,
  outputPaths: string[],
  convert?: Entry,
): Project {
  const sourcePaths = Object.keys(input)
  const root = sourcePaths[0].slice(0, sourcePaths[0].lastIndexOf('/') + 1)
  const old = p.assets.find((a) => a.sourcePaths[0].startsWith(root))
  const introChanged =
    old &&
    sourcePaths[0].endsWith('/music.json') &&
    old.outputPaths[0] === outputPaths[0] &&
    old.outputPaths.length !== outputPaths.length &&
    Math.min(outputPaths.length, old.outputPaths.length) === 1 &&
    Math.max(outputPaths.length, old.outputPaths.length) === 2
  if (
    old &&
    (old.sourcePaths[0] !== sourcePaths[0] ||
      old.generatorVersion !== generatorVersion ||
      (!introChanged &&
        (old.outputPaths.length !== outputPaths.length ||
          old.outputPaths.some((path, i) => path !== outputPaths[i]))))
  )
    throw Error('이미 다른 에셋이 사용 중입니다.')
  if (convert && old) throw Error('전환할 PNG를 다시 선택하세요.')

  const assets = p.assets.filter((a) => a !== old)
  const files = p.files.filter(
    (f) => f !== convert && !old?.sourcePaths.includes(f.path) && !old?.outputPaths.includes(f.path),
  )
  const reserved = new Set([
    ...files.map((f) => f.path),
    ...assets.flatMap((a) => a.outputPaths),
    ...p.packages.flatMap((pkg) => Object.keys(pkg.files)),
  ])
  const paths = [...reserved, ...sourcePaths, ...outputPaths]
  checkPaths(paths)
  checkGeneratedModules([...assets.flatMap((a) => a.outputPaths), ...outputPaths], paths)

  const sourceEntries = sourcePaths.map((path) => {
    const entry = p.files.find((f) => f.path === path && f.owner === 'source')
    const data = input[path]
    if (!entry) return file(path, data, 'source')
    return sameBytes(entry.data, data) ? entry : { ...entry, data, version: entry.version + 1 }
  })
  const pathsChanged =
    !old ||
    introChanged ||
    old.sourcePaths.length !== sourcePaths.length ||
    sourcePaths.some((path) => !old.sourcePaths.includes(path))
  if (!pathsChanged && sourceEntries.every((entry) => p.files.includes(entry))) return p

  const outputIds = outputPaths.map(
    (path, i) =>
      convert?.id ?? old?.outputIds?.[i] ?? p.files.find((f) => f.path === path)?.id ?? crypto.randomUUID(),
  )
  const group: Asset = {
    sourcePaths,
    outputPaths,
    outputIds,
    generatorVersion,
    status: 'pending',
    sourceHashes: {},
  }
  return {
    ...p,
    revision: p.revision + 1,
    pathsVersion: p.pathsVersion + Number(pathsChanged),
    files: [...files, ...sourceEntries],
    assets: [...assets, group],
  }
}
