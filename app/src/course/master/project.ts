import {
  decode,
  encode,
  file,
  project,
  loadTemplate,
  type MasterId,
  type Project,
} from '../../project/model.ts'
import { postCues, postSounds, postTheme } from './post-audio.ts'
import { oceanCues, oceanSounds, oceanTheme } from './ocean-audio.ts'
import { arenaCues, arenaSounds, arenaTheme } from './arena-audio.ts'
import { starCues, starSounds, starTheme } from './star-audio.ts'
import { observatory, telescope } from './star-art.ts'
import { insignia } from './insignia.ts'
import { stormBoss, stormFoes, stormHero } from './storm-sprites.ts'
import { starterReels } from '../../project/catalog.ts'
import { putKit } from '../../project/kit.ts'
import { built, strip, putArt } from '../../project/art.ts'
import { newEffect, putEffect } from '../../project/effects.ts'
import { exercise } from '../exercise.ts'
import { substitute } from '../../recipes/merge.ts'
import { masters } from './index.ts'
import { luaValue } from '../../project/kit-utils.ts'

export const masterAssets = [
  'assets/hero.png',
  'assets/object.png',
  'assets/action.wav',
  'assets/reward.wav',
  'assets/theme.wav',
]

export function masterRules(id: MasterId, source: string) {
  const edits = masters[id].lessons.map((step) => {
    const result = exercise(source, { ...step, initial: step.code, code: step.initial }, true)
    if (!result.edit) throw Error(step.fn + ' · ' + (result.error || result.tip || '실습 준비 실패'))
    return result.edit
  })
  return substitute(source, edits)
}

export function masterEdition(
  id: MasterId,
  details: { title: string; creator?: string; version?: string },
  hasAudio = true,
) {
  const spec = masters[id]
  return encode(
    'return ' +
      luaValue({
        genre: id,
        title: details.title,
        creator: details.creator,
        version: details.version,
        accent: spec.accent,
        play: spec.play,
        cues: hasAudio
          ? { arena: arenaCues, constellation: starCues, expedition: oceanCues, reels: postCues }[id]
          : undefined,
      }) +
      '\n',
  )
}

export async function masterProject(id: MasterId, complete = false, load = loadTemplate): Promise<Project> {
  const spec = masters[id]
  const [main, code, save, font, license] = await Promise.all(
    [
      'master/main.lua',
      'master/' + id + '.lua',
      'master/save.lua',
      'story/assets/ko.ttf',
      'story/licenses/NotoSansKR.txt',
    ].map((path) => load('templates/' + path)),
  )
  const notice = 'licenses/NotoSansKR.txt'
  let p = project(complete ? '완성 예제 · ' + spec.title : spec.title, [
    file('main.lua', main),
    file('save.lua', save),
    file('rules.lua', complete ? code : encode(masterRules(id, decode(code)))),
    file('edition.lua', masterEdition(id, { title: spec.title })),
    file('assets/ko.ttf', font),
    file(notice, license),
  ])
  p.files.push(
    file(
      'conf.lua',
      encode(`function love.conf(t)
  t.identity = "full-in-love-${p.projectId}"
  t.window.title = ${luaValue(spec.title)}
  t.window.width,t.window.height = 640,360
end
`),
    ),
  )
  if (id === 'constellation') p.files.push(file('guide.lua', await load('templates/master/guide.lua')))
  const modules =
    id === 'reels'
      ? ['post_art.lua', 'post_fx.lua', 'post_view.lua', 'post_play.lua']
      : id === 'expedition'
        ? ['ocean_art.lua', 'ocean_fx.lua', 'ocean_view.lua']
        : []
  const helpers = await Promise.all(
    modules.map(async (name) => file(name, await load('templates/master/' + name))),
  )
  p.files.push(...helpers)
  p.licenses = [notice]
  const n = { arena: 0, constellation: 1, expedition: 2, reels: 3 }[id]
  for (const [i, path] of masterAssets.slice(0, 2).entries()) {
    if (id === 'arena') {
      p = putArt(p, strip('pixel', path, i === 0 ? stormHero(1) : stormBoss()))
      continue
    }
    if (id === 'constellation') {
      p = putArt(p, strip('pixel', path, i === 0 ? observatory() : telescope()))
      continue
    }
    if (id === 'expedition') {
      const image = i === 0 ? 'ocean-ship.png' : 'ocean-lotus.png'
      p = putArt(p, strip('pixel', path, await load('templates/master/' + image)))
      continue
    }
    const image = i === 0 ? 'post-hero.png' : 'post-ship.png'
    p = putArt(p, strip('pixel', path, await load('templates/master/' + image)))
  }
  if (id === 'arena') {
    for (const i of [2, 3]) p = putArt(p, strip('pixel', 'assets/hero' + i + '.png', stormHero(i)))
    p = putArt(p, strip('pixel', 'assets/foes.png', stormFoes()))
  }
  if (id === 'reels') p = putArt(p, strip('pixel', 'assets/insignia.png', insignia()))
  p = putEffect(
    putEffect(p, newEffect('sfx', masterAssets[2], n % 2 ? 'click' : 'hit')),
    newEffect('sfx', masterAssets[3], 'pickup'),
  )
  if (id === 'arena') {
    for (const sound of arenaSounds()) p = putEffect(p, sound)
    p = putEffect(p, arenaTheme(masterAssets[4]))
  } else if (id === 'constellation') {
    for (const sound of starSounds()) p = putEffect(p, sound)
    p = putEffect(p, starTheme(masterAssets[4]))
  } else if (id === 'expedition') {
    for (const sound of oceanSounds()) p = putEffect(p, sound)
    p = putEffect(p, oceanTheme(masterAssets[4]))
  } else {
    for (const sound of postSounds()) p = putEffect(p, sound)
    p = putEffect(p, postTheme(masterAssets[4]))
  }
  p = putKit(p, {
    id: crypto.randomUUID(),
    path: 'assets/catalog.lua',
    data: {
      kind: 'catalog',
      labels: spec.labels,
      rows: spec.rows,
      ...(id === 'reels' ? { reels: starterReels(spec.rows) } : {}),
    },
  })
  if (!complete) p.masterCourse = { id, completed: 0 }
  return built(p)
}
