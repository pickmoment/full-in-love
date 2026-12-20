import { decode, type GenreId, type Project } from '../project/model.ts'
import { courses } from './records.ts'

// Previously saved lessons keep their WAV file and the original main.lua reference.
export function courseAssetPath(p: Project, path: string) {
  if (!path.endsWith('.ogg')) return path
  const legacy = path.slice(0, -4) + '.wav'
  if (!p.assets.some((a) => a.outputPaths[0] === legacy)) return path
  const main = p.files.find((f) => f.path === 'main.lua')
  return !p.assets.some((a) => a.outputPaths[0] === path) || (main && decode(main.data).includes(legacy))
    ? legacy
    : path
}

export const holdPresets = [
  ['assets/hold-tone.wav', 'holdTone'],
  ['assets/hold-clear.wav', 'holdClear'],
  ['assets/hold-damp.wav', 'holdDamp'],
] as const

const knockPreset = [['assets/knock.wav', 'knock']] as const
export const sceneSounds = (id: GenreId) =>
  id === 'pulse' ? holdPresets : id === 'lighthouse' ? knockPreset : []

export function suggestedPreset(p: Project, path: string) {
  if (p.assetCourse !== undefined)
    return courses.assets.presets[
      courses.assets.paths.findIndex((source) => courseAssetPath(p, source) === path)
    ]
  if (!p.genreCourse) return
  const { id } = p.genreCourse
  const cue = sceneSounds(id).find(([output]) => output === path)
  if (cue) return cue[1]
  const [hero, sound, music] = courses[id].assets
  return new Map([
    ['assets/hero.png', hero + '-night'],
    ['assets/object.png', courses[id].prop + '-night'],
    ['assets/motion.png', id + '-motion-plus'],
    ['assets/impact.png', id + '-impact'],
    ['assets/reward.png', id + '-reward'],
    ['assets/action.wav', sound + '-plus'],
    [courseAssetPath(p, 'assets/theme.ogg'), music + '-duet'],
  ]).get(path)
}

// Several consecutive lessons can edit the same source. Opening one never changes the saved step.
export function practiceEntry(p: Project, index = p.assetLab?.completed ?? p.assetCourse) {
  if (index === undefined) return
  const path = courses[p.assetLab?.id ?? 'assets'].paths[index]
  if (!path) return
  const output = courseAssetPath(p, path)
  const source = p.assets.find((a) => a.outputPaths[0] === output)?.sourcePaths[0]
  return p.files.find((f) => f.path === source)
}
