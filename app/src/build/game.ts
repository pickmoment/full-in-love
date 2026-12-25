import { isKitAsset, kitDependencies, readKitSource } from '../project/kit.ts'
import { dependencies } from '../project/vfx.ts'
import { fluidLicense } from '../project/fluid-license.ts'
import { isEffectAsset, readEffectSource } from '../project/effects.ts'
import { musicTracks, isSampled } from '../project/music.ts'
import { references } from '../analysis/lua.ts'
import { checkPaths, encode, paths, sha, type Project, type Files } from '../project/model.ts'
import { describe } from '../project/manifest.ts'

import { worlds, doorIssue } from '../project/routes.ts'
import { readStrip } from '../project/art.ts'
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
  for (const a of p.assets) {
    if (a.sourcePaths[0].endsWith('/animation.json')) {
      const strip = readStrip(a, bytes)
      for (const frame of strip.frames)
        if (frame.sound && !all.includes(frame.sound))
          throw Error(strip.path + ' · ' + missingMessage(frame.sound, all))
      continue
    }
    if (isKitAsset(a)) {
      const doc = readKitSource(a, bytes)
      for (const path of kitDependencies(doc.data)) {
        if (!all.includes(path)) throw Error(doc.path + ' · ' + missingMessage(path, all))
        if (doc.data.kind === 'cue' && path === doc.data.effect) {
          const group = p.assets.find((g) => isEffectAsset(g) && g.outputPaths.includes(path))
          const fx = group && readEffectSource(group, bytes)
          if (fx?.kind !== 'spark' || !fx.layers) throw Error(doc.path + ' · 레이어 효과를 다시 선택하세요.')
        }
      }
      continue
    }
    if (!isEffectAsset(a) || !a.sourcePaths[0].endsWith('/spark.json')) continue
    const d = readEffectSource(a, bytes)
    if (d.kind === 'spark')
      for (const l of d.layers ?? [])
        for (const path of dependencies(l)) {
          if (!path || !all.includes(path))
            throw Error(
              d.path +
                ' · ' +
                l.name +
                ' · ' +
                (path ? missingMessage(path, all) : '레이어에 사용할 그림을 선택하세요.'),
            )
        }
  }
  const rooms = worlds(p)
  for (const [name, room] of rooms)
    for (const [index, door] of room.exits.entries()) {
      const issue = doorIssue(rooms, room, door)
      if (issue) throw Error(name + ' · 문 ' + (index + 1) + ' → ' + door.destination + ' · ' + issue)
    }
  const missing = references(p).filter((r) => r.state === 'missing')
  if (missing.length)
    throw Error(missing.map((r) => r.path + ':' + r.line + ': ' + missingMessage(r.target!, all)).join('\n'))
  signal?.throwIfAborted()
  const output = Object.fromEntries(all.map((path) => [path, bytes[path]]))
  if (
    p.assets.some((a) => {
      if (!isEffectAsset(a) || !a.sourcePaths[0].endsWith('/music.json')) return false
      const song = readEffectSource(a, bytes)
      return song.kind === 'music' && musicTracks(song).some((t) => isSampled(t.instrument) && t.notes.length)
    })
  ) {
    const occupied = new Set(all.map((path) => path.split('/')[0].toLowerCase()))
    let notice = 'FluidR3-LICENSE.txt'
    for (let n = 2; occupied.has(notice.toLowerCase()); n++) notice = 'FluidR3-LICENSE-' + n + '.txt'
    output[notice] = encode(fluidLicense)
  }
  return output
}
