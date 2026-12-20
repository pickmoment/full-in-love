import { built, frame, putArt, strip } from './art.ts'
import { newEffect, putEffect } from './effects.ts'
import { blank, png, raster } from './png.ts'
import { file, project, type Bytes } from './model.ts'
export async function story(load: (path: string) => Promise<Bytes>) {
  const files = await Promise.all(
    Object.entries({
      story: [
        'main.lua',
        'game/dialogue.lua',
        'game/viewport.lua',
        'game/trail.lua',
        'game/scenery.lua',
        'assets/dusk.png',
        'assets/pines.png',
        'assets/cliff.png',
        'assets/ledge.png',
        'assets/star.png',
        'assets/glow.png',
        'assets/gate.png',
        'assets/flag.png',
        'assets/cabin.png',
        'assets/ko.ttf',
        'conf.lua',
        'licenses/NotoSansKR.txt',
      ],
      walk: ['game/move.lua', 'assets/tone.wav'],
    }).flatMap(([folder, paths]) =>
      paths.map(async (path) => file(path, await load('templates/' + folder + '/' + path))),
    ),
  )
  const p = project('별을 모으는 산책', files)
  p.licenses = ['licenses/NotoSansKR.txt']
  const sheet = raster(await load('catalog/assets/walk.png'))
  const frames = Array.from({ length: 4 }, (_, i) => {
    const cell = blank()
    for (let y = 0; y < 32; y++) {
      const start = 4 * (y * sheet.width + i * 32)
      cell.data.set(sheet.data.subarray(start, start + 128), y * 128)
    }
    return frame(png(cell))
  })
  const d = { ...strip('animation', 'assets/hero_walk.png'), frames, fps: 8 }
  const spark = newEffect('spark', 'assets/spark.png')
  const coin = newEffect('sfx', 'assets/coin.wav', 'coin')
  const flag = newEffect('sfx', 'assets/flag.wav', 'checkpoint')
  const arrival = newEffect('sfx', 'assets/arrival.wav', 'chime')
  const music = {
    ...newEffect('music', 'assets/meadow_loop.wav'),
    notes: [
      { midiNote: 60, startBeat: 0.25, lengthBeats: 0.5 },
      { midiNote: 64, startBeat: 1, lengthBeats: 0.5 },
      { midiNote: 67, startBeat: 1.75, lengthBeats: 0.75 },
      { midiNote: 64, startBeat: 2.75, lengthBeats: 0.75 },
    ],
  }
  const ready = await built([spark, coin, music, flag, arrival].reduce(putEffect, putArt(p, d)))
  const items = ['assets/dusk.png', d.path].map((lastPath, i) => ({
    id: crypto.randomUUID(),
    assetId: ready.files.find((f) => f.path === lastPath)!.id,
    lastPath,
    role: i ? ('character' as const) : ('background' as const),
    x: i ? 100 : 0,
    y: i ? 220 : 0,
    pivotX: i ? 16 : 0,
    pivotY: i ? 32 : 0,
    scale: i ? 1 : 2,
  }))
  return { ...putArt(ready, { kind: 'scene', items }), revision: 1, pathsVersion: 1 }
}
