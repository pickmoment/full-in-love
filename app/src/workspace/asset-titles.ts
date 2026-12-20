import { scenePath, type Project, type Entry, type Asset } from '../project/model.ts'
import type { Effect } from '../project/effects.ts'

export const effectNames = { spark: '효과', sfx: '효과음', music: '음악' } as const
export function effectTitle(a: Asset) {
  const kind = a.sourcePaths[0].split('/').at(-1)!.slice(0, -5) as Effect['kind']
  return effectNames[kind] + ' · ' + a.outputPaths[0].replace(/^assets\//, '')
}
export function title(p: Project, f: Entry) {
  if (f.path === scenePath) return '장면 배치'
  const group = p.assets.find((a) => a.sourcePaths[0] === f.path)
  if (group)
    return (
      (group.outputPaths.length === 2 ? '애니메이션 · ' : '픽셀 · ') +
      group.outputPaths[0].replace(/^assets\//, '')
    )
  return f.path
}
