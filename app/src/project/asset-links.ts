import { references, type Reference } from '../analysis/lua.ts'
import { kitFor, isKitAsset, kitDependencies, readKit } from './kit.ts'
import { artEntry, scene, scenePath } from './art.ts'
import { isEffectAsset, readEffect } from './effects.ts'
import { dependencies } from './vfx.ts'
import type { Entry, Project } from './model.ts'

type Link = { entry: Entry; from: string; target: string; line?: number }
export function assetLinks(p: Project) {
  const links: Link[] = []
  let unknown = 0
  const paths = new Set(
    p.files.filter((f) => f.owner !== 'source' && /\.(png|wav|ogg|ttf)$/i.test(f.path)).map((f) => f.path),
  )
  for (const a of p.assets) {
    a.outputPaths.forEach((path) => paths.add(path))
    const entry = artEntry(p, a)
    if (!entry) continue
    const from = a.outputPaths[0]
    if (isKitAsset(a)) {
      for (const target of kitDependencies(readKit(p, a).data)) links.push({ entry, from, target })
    } else if (isEffectAsset(a) && a.sourcePaths[0].endsWith('/spark.json')) {
      const fx = readEffect(p, entry)
      if (fx.kind === 'spark')
        for (const l of fx.layers ?? [])
          for (const target of dependencies(l))
            if (target) links.push({ entry, from: from + ' · ' + l.name, target })
    }
  }
  const placement = p.files.find((f) => f.path === scenePath)
  if (placement)
    for (const item of scene(p).items)
      links.push({
        entry: placement,
        from: '장면 배치',
        target: p.files.find((f) => f.id === item.assetId)?.path ?? item.lastPath,
      })
  for (const ref of references(p)) {
    const entry = p.files.find((f) => f.path === ref.path)!
    if (entry.owner !== 'user') continue
    if (!ref.target) {
      unknown++
      continue
    }
    if (ref.state === 'missing' || paths.has(ref.target))
      links.push({ entry, from: entry.path, target: ref.target, line: ref.line })
  }
  links.forEach((l) => paths.add(l.target))
  return { links, paths: [...paths].sort(), unknown }
}

// Loader paths in generated modules come from the validated editor data.
// An arbitrary expression in a hand-written file remains unconfirmed.
const dependenciesBySource = new WeakMap<Entry, string[]>()
export function kitReferences(p: Project, path: string, refs: Reference[]): Reference[] {
  const a = kitFor(p, path)
  if (!a) {
    // Generated effects load synthesized SoundData as well as paths. Only the
    // latter can be missing files. Keep all user-authored dynamic expressions.
    if (p.assets.some((g) => isEffectAsset(g) && g.outputPaths.includes(path)))
      return refs.filter((r) => r.state !== 'unknown')
    return refs
  }
  const source = artEntry(p, a)
  const deps = dependenciesBySource.get(source) ?? kitDependencies(readKit(p, a).data)
  dependenciesBySource.set(source, deps)
  const resolved = refs.filter((r) => r.state !== 'unknown')
  for (const target of deps) {
    if (!resolved.some((r) => r.target === target) && !p.files.some((f) => f.path === target))
      resolved.push({ line: 1, path, target, value: target, from: 0, to: 0, state: 'missing' })
  }
  return resolved
}
