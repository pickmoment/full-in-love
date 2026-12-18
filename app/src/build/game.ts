import { references } from '../analysis/lua.ts'
import { checkPaths, paths, sha, type Project, type Files } from '../project/model.ts'
import { describe } from '../project/manifest.ts'

import { built } from '../project/generation.ts'
export function missingMessage(path: string, all: string[]) {
  const leaf = path.split('/').at(-1)!.toLowerCase()
  const candidate = all.find((s) => s.split('/').at(-1)!.toLowerCase() === leaf)
  return path + ' 파일이 없습니다.' + (candidate ? ' 후보 · ' + candidate : '')
}
export async function game(p: Project, signal?: AbortSignal): Promise<Files> {
  p = await built(p, signal)
  const all = paths(p)
  checkPaths(all)
  if (!all.includes('main.lua')) throw Error('프로젝트 루트에 main.lua를 만드세요.')
  const { bytes, manifest } = await describe(p)
  for (const a of manifest.assets)
    if (a.status !== 'ready')
      throw Error('생성 필요 · ' + a.outputPaths.join(', ') + ' · ' + (a.error ?? a.sourcePaths[0]))
  for (const path of p.licenses) if (!all.includes(path)) throw Error('라이선스 누락 · ' + path)
  for (const pkg of p.packages) {
    for (const [path, hash] of Object.entries(pkg.files)) {
      if (!bytes[path] || (await sha(bytes[path])) !== hash)
        throw Error(pkg.name + ' ' + pkg.version + ' 복구 필요 · ' + path)
    }
    for (const dep of pkg.dependencies)
      if (!p.packages.some((item) => item.name === dep)) throw Error('패키지 누락 · ' + dep)
  }
  const missing = references(p).filter((r) => r.state === 'missing')
  if (missing.length)
    throw Error(missing.map((r) => r.path + ':' + r.line + ': ' + missingMessage(r.target!, all)).join('\n'))
  signal?.throwIfAborted()
  return Object.fromEntries(all.map((path) => [path, bytes[path]]))
}
