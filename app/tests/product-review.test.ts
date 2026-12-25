import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { backup, restore } from '../src/archive/backup.ts'
import { game } from '../src/build/game.ts'
import { gameSource } from '../src/learn/game-project.ts'
import { normalized } from '../src/learn/settings.ts'
import {
  strip,
  frame,
  indexAt,
  timeline,
  readArt,
  putArt,
  tableLua,
  transformStrip,
  built,
} from '../src/project/art.ts'
import { makeCatalog, isWaveTable } from '../src/project/catalog.ts'
import { waveStats, defense, draws } from '../src/project/balance.ts'
import { scoreBars, withClicks, compareTiming } from '../src/project/rhythm-check.ts'
import { newEffect } from '../src/project/effects.ts'
import { makeWorld, worldLua } from '../src/project/world.ts'
import { putKit, type Kit } from '../src/project/kit.ts'
import { distance, doorIssue } from '../src/project/routes.ts'
import { decode, encode, file, project } from '../src/project/model.ts'
import { proposeKitUsage } from '../src/recipes/kit-usage.ts'
import { parse } from '../src/recipes/merge.ts'

const empty = () => project('검증', [file('main.lua', encode('function love.draw() end'))])
function script(code: string) {
  parse(code)
  const result = spawnSync('luajit', ['-'], { encoding: 'utf8', input: code })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') return
  assert.equal(result.status, 0, result.stderr || String(result.error))
}
test('학습에서 만든 점프·카드·제동 게임을 Lua로 입력하고 그린다', () => {
  for (const kind of ['cards', 'brake', 'jump'] as const) {
    const source = gameSource(normalized(kind))
    script(`local noop=function()end
      love={graphics=setmetatable({}, {__index=function() return noop end}),math=math}
      ${source}
      love.load()
      love.draw()
      for i=1,14 do love.keypressed('left');love.keypressed('right');love.keypressed('space');love.update(10);love.draw() end
      love.touchpressed(1,300,300); love.mousepressed(50,300,1,false)`)
  }
  assert.deepEqual(normalized('cards', Infinity, -99), { kind: 'cards', first: 30, second: 1 })
})
test('동작별 시간·판정·소리를 백업 복원하고 Lua에서 프레임 진입 시 한 번만 보낸다', async () => {
  const d = strip('animation', 'hero.png')
  d.frames.push(frame(d.frames[0].bytes), frame(d.frames[0].bytes))
  Object.assign(d.frames[0], { action: 'attack', durationMs: 50, attackBox: { x: 3, y: 4, w: 6, h: 7 } })
  Object.assign(d.frames[1], { action: 'idle', durationMs: 100 })
  Object.assign(d.frames[2], { action: 'attack', durationMs: 150, sound: 'hit.wav' })
  assert.deepEqual(timeline(d, 'attack'), { length: 0.2, frames: [0, 2] })
  assert.equal(indexAt(d, 0.06), 1)
  assert.equal(indexAt(d, 0.3), 0)
  assert.equal(indexAt(d, 0.6, 'attack'), 0)
  assert.equal(indexAt(d, 0.06, 'attack'), 2)
  assert.equal(transformStrip(d, 0, false, 'flipX').frames[0].attackBox!.x, d.w - 9)
  const p = putArt(empty(), d)
  const r = await restore(await backup(p))
  const doc = readArt(
    r,
    r.files.find((f) => f.path.endsWith('animation.json'))!,
  )
  assert.deepEqual(doc, d)
  await assert.rejects(game(r), /hit.wav/)
  script(`local data=(function() ${tableLua(d)} end)()
    local a=data.clips.attack
    assert(data.sample(a,.06)==3 and data.sample(a,.21)==1)
    assert(data.sample(data.clips.walk,.3)==1 and data.sample(a,.6)==1)
    local hits=0
    for i=1,20 do data.events(a,(i-1)/100,i/100,function(id) if data.frames[id].sound then hits=hits+1 end end) end
    assert(hits==1 and data.frames[1].attackBox.w==6)`)
})
test('연결 월드 왕복·저장 상태 유지와 잘못된 도착 위치 차단', async () => {
  const p = empty()
  const a = makeWorld(p, 'blank'),
    b = makeWorld(p, 'blank')
  a.exits = [{ x: 30, y: 30, target: 'B', destination: 'maps/b.lua' }]
  b.exits = [{ ...b.start, target: 'A', destination: 'maps/a.lua', arrival: { x: 30, y: 30 } }]
  const ka: Kit = { id: 'worlda', path: 'maps/a.lua', data: { kind: 'world', world: a } }
  const kb: Kit = { id: 'worldb', path: 'maps/b.lua', data: { kind: 'world', world: b } }
  assert.ok(distance(a, a.start, a.exits[0]) > 0)
  assert.ok(doorIssue(new Map(), a, a.exits[0]))
  const q = await built(putKit(putKit(p, ka), kb))
  const files = await game(await restore(await backup(q)))
  const change = proposeKitUsage(
    q,
    q.files.find((f) => f.path === 'main.lua')!,
    ka,
  )
  assert.match(change.after ?? '', /:travel/)
  script(`love={graphics={},filesystem={}}
    package.preload['maps.a']=function() ${decode(files['maps/a.lua'])} end
    package.preload['maps.b']=function() ${worldLua(b)} end
    local a=require('maps.a')
    a:load(); a.quest=15
    local b,x,y=a:travel(30,30)
    assert(x==b.start.x and y==b.start.y)
    local again,u,v=b:travel(x,y)
    assert(again==a and again.quest==15 and u==30 and v==30)`)
  b.exits[0].arrival = { x: 10, y: 10 }
  await assert.rejects(game(putKit(q, kb)), /도착할 문/)
})
test('웨이브 시간축, 고정 시드의 실제 분류별 추첨과 방어 모형', () => {
  const d = makeCatalog('waves')
  assert.ok(isWaveTable(d))
  const [a, b] = waveStats(d)
  assert.equal(a.end, 9.9)
  assert.ok(b.rate > a.rate)
  assert.ok(defense(d, 100)!.damage < defense(d, 1000)!.damage)
  const c = makeCatalog('cards')
  assert.deepEqual(draws(c, 42), draws(c, 42))
  assert.equal(draws(c, 42, 'attack').results.get('fang'), 1000)
  assert.equal(draws(c, 42, 'none').total, 0)
})
test('채보에서 리터럴만 읽고 악보·판정 차이를 음원 원본과 분리한다', () => {
  const bars = scoreBars('local stops={{bars={"1...D..."}}}')
  assert.deepEqual(bars, ['1...D...'])
  assert.equal(scoreBars('local stops={{bars=make()}}'), undefined)
  const song = newEffect('music', 'test.wav')
  song.notes = []
  assert.equal(compareTiming(song, bars!, 0)[0].off, 2)
  const pcm = { sampleRateHz: 48000 as const, samples: new Int16Array(48000) }
  const clicks = withClicks(pcm, [8])
  assert.ok(clicks.samples[24001] !== 0)
  assert.equal(pcm.samples[24001], 0)
})
