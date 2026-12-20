import { built, frame, putArt, strip } from './art.ts'
import { artPresetFrames, artPresets, sparkPresets } from './asset-presets.ts'
import { newEffect, putEffect } from './effects.ts'
import { newPage, newWidget } from './content.ts'
import { designFor, illustration } from './illustration.ts'
import { makeWorld } from './world.ts'
import { putKit, type KitData } from './kit.ts'
import { file, project, type Bytes } from './model.ts'
import { png } from './png.ts'

// Build a normal editable project through the same generators as the studio.
export async function workshop(load: (path: string) => Promise<Bytes>) {
  const files = await Promise.all(
    ['main.lua', 'conf.lua', 'assets/ko.ttf', 'licenses/NotoSansKR.txt'].map(async (path) =>
      file(path, await load('templates/' + (path.endsWith('.lua') ? 'workshop/' : 'story/') + path)),
    ),
  )
  let p = project('달빛 섬의 보석', files)
  p.licenses = ['licenses/NotoSansKR.txt']
  const design = designFor('character')
  const traveler = { ...strip('pixel', 'assets/traveler.png', png(illustration(design))), design }
  const pictures = artPresetFrames(artPresets.animation.find((a) => a.id === 'gem-float')!)
  const gems = strip('animation', 'assets/gems.png', pictures[0])
  gems.frames = pictures.map((bytes) => ({
    ...frame(bytes),
    hitbox: { x: 0, y: 0, w: gems.w, h: gems.h },
    pivot: { x: gems.w / 2, y: gems.h / 2 },
  }))
  gems.fps = 6
  p = putArt(putArt(p, traveler), gems)
  const world = makeWorld(p)
  world.objects = [
    [-140, 0],
    [160, 0],
    [0, -100],
  ].map(([dx, dy]) => ({
    path: gems.path,
    role: 'character',
    x: world.start.x + dx,
    y: world.start.y + dy,
    scale: 1.75,
    pivotX: gems.w / 2,
    pivotY: gems.h / 2,
    frames: gems.frames.length,
    animated: true,
  }))
  const spark = {
    ...newEffect('spark', 'assets/shine.png'),
    ...sparkPresets.find((a) => a.id === 'spark')!.settings,
  }
  const bell = newEffect('sfx', 'assets/bell.wav', 'pickup')
  const music = {
    ...newEffect('music', 'assets/moon.wav'),
    bpm: 90,
    notes: [60, 67, 71, 74, 69, 67].map((midiNote, i) => ({
      midiNote,
      startBeat: i * 0.5,
      lengthBeats: 0.75,
    })),
  }
  p = [spark, bell, music].reduce(putEffect, p)
  function add(name: string, data: KitData) {
    p = putKit(p, { id: crypto.randomUUID(), path: 'assets/' + name + '.lua', data })
  }
  add('island', { kind: 'world', world })
  add('party', {
    kind: 'data',
    category: 'character',
    rows: [
      {
        id: 'traveler',
        name: '여행자',
        description: '이동 속도는 초당 픽셀 수입니다.',
        amount: 130,
        power: 1,
        cost: 1,
        image: traveler.path,
        sound: '',
      },
    ],
  })
  add('hud', {
    kind: 'ui',
    font: 'assets/ko.ttf',
    widgets: [
      {
        ...newWidget('bar', 'gems', 18, 16),
        label: '달빛 보석',
        color: '#386aa0',
        value: 0,
        max: 3,
        w: 158,
        h: 30,
      },
      { ...newWidget('panel', 'hintPanel', 415, 16), w: 207, h: 30, color: '#1b2441' },
      { ...newWidget('text', 'hint', 415, 16), w: 207, h: 30, label: '방향키 또는 클릭으로 이동', size: 14 },
    ],
  })
  add('guide', {
    kind: 'story',
    font: 'assets/ko.ttf',
    pages: [
      {
        ...newPage('welcome'),
        speaker: '달빛 섬',
        text: '길 위에 놓인 보석 세 개를 찾아주세요.  Enter 또는 클릭으로 출발합니다.',
      },
      {
        ...newPage('win'),
        speaker: '보석을 모두 찾았어요!',
        text: '달빛이 섬에 돌아왔어요.  Enter 또는 클릭으로 한 번 더 모아 보세요.',
      },
    ],
  })
  add('reward', {
    kind: 'cue',
    key: 'manual',
    text: '+1',
    sound: bell.path,
    effect: 'assets/shine.lua',
    x: 320,
    y: 180,
  })
  add('lantern', { kind: 'light', x: 320, y: 180, radius: 258, strength: 58, color: '#080e39' })
  const ready = await built(p)
  return { ...ready, revision: 1, pathsVersion: 1 }
}
