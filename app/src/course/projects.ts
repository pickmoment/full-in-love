import { built, putArt, strip, frame, artEntry, readArt } from '../project/art.ts'
import { newEffect, putEffect, readEffect } from '../project/effects.ts'
import { artPresetFrames, artPresets } from '../project/asset-presets.ts'
import {
  encode,
  file,
  project,
  template,
  loadTemplate,
  type AdvancedId,
  type Project,
} from '../project/model.ts'
import { advanced } from './advanced.ts'

export function rainAssets(p: Project, rain?: Project) {
  // Copy only the three editable sources. Scripts, identity and progress stay in the original project.
  for (const [kind, path, preset] of [
    ['pixel', 'assets/gem.png', 'gem'],
    ['animation', 'assets/slime.png', 'slime-hop'],
  ] as const) {
    const group = rain?.assets.find((a) => a.outputPaths[0] === path)
    if (rain && group) {
      const art = readArt(rain, artEntry(rain, group))
      if (art.kind === kind) {
        p = putArt(p, art)
        continue
      }
    }
    const base = artPresets[kind].find((a) => a.id === preset)!
    const frames = artPresetFrames(base)
    p = putArt(p, { ...strip(kind, path, frames[0]), frames: frames.map(frame), fps: 8 })
  }
  const sound = rain?.assets.find((a) => a.outputPaths[0] === 'assets/pickup.wav')
  return putEffect(
    p,
    rain && sound ? readEffect(rain, artEntry(rain, sound)) : newEffect('sfx', 'assets/pickup.wav', 'pickup'),
  )
}

export async function advancedProject(id: AdvancedId, previous?: Project) {
  const name = advanced[id].title
  const progress = { id, completed: 0 }
  if (id === 'release') {
    if (previous?.advancedCourse?.id === 'magic')
      return { ...previous, projectId: crypto.randomUUID(), revision: 1, name, advancedCourse: progress }
    return { ...(await template('blank')), name, advancedCourse: progress }
  }
  async function resource(folder: string, path: string) {
    return file(path, await loadTemplate('templates/' + folder + '/' + path))
  }
  const notice = 'licenses/NotoSansKR.txt'
  const resources = [
    resource(id, 'main.lua'),
    resource('story', 'assets/ko.ttf'),
    resource('story', notice),
    ...(id === 'survival'
      ? [resource('rain', 'rain.lua')]
      : [resource('walk', 'assets/hero.png'), resource('walk', 'assets/dusk.png')]),
    ...(id === 'post' ? [resource(id, 'letter.lua')] : []),
  ]
  const conf = `function love.conf(t)
  t.identity = "full-in-love-${id}"
  t.window.title = "${name}"
  t.window.width, t.window.height = 640, 360
end
`
  let p = project(name, [...(await Promise.all(resources)), file('conf.lua', encode(conf))])
  p.licenses = [notice]
  if (id === 'survival') p = rainAssets(p, previous)
  if (id === 'forest') {
    const items = ['assets/dusk.png', 'assets/hero.png'].map((lastPath, i) => ({
      id: crypto.randomUUID(),
      assetId: p.files.find((f) => f.path === lastPath)!.id,
      lastPath,
      role: i ? ('character' as const) : ('background' as const),
      x: i ? 100 : 0,
      y: i ? 220 : 0,
      pivotX: i ? 16 : 0,
      pivotY: i ? 32 : 0,
      scale: i ? 1 : 2,
    }))
    p = putArt(p, { kind: 'scene', items })
  }
  if (id === 'magic') {
    p = putEffect(p, newEffect('spark', 'assets/spark.png'))
    p = putEffect(p, newEffect('sfx', 'assets/hit.wav', 'hit'))
    p = putEffect(p, {
      ...newEffect('music', 'assets/loop.ogg'),
      notes: [60, 67, 63, 70].map((midiNote, startBeat) => ({ midiNote, startBeat, lengthBeats: 0.5 })),
    })
  }
  return { ...(await built(p)), revision: 1, pathsVersion: 1, advancedCourse: progress }
}
