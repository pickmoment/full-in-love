import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { oceanCues, oceanSounds, oceanTheme } from '../src/course/master/ocean-audio.ts'
import { musicTracks } from '../src/project/music.ts'
import { encodeWav, renderPCM } from '../src/project/pcm-core.ts'

test('해류를 건너는 정원 · 14개 효과음과 6트랙 배경 음악을 2MB 내에서 끊김 없이 렌더링', () => {
  const sounds = oceanSounds()
  const theme = oceanTheme('assets/theme.wav')
  assert.equal(sounds.length, 14)
  assert.equal(new Set(sounds.map((sound) => sound.path)).size, sounds.length)
  assert.deepEqual(
    sounds.map((sound) => sound.path),
    Object.values(oceanCues).map((cue) => cue.path),
  )
  assert.equal(musicTracks(theme).length, 6)
  let bytes = 0
  for (const effect of [theme, ...sounds]) {
    const pcm = renderPCM(effect)
    bytes += encodeWav(pcm).length
    const peak = pcm.samples.reduce((m, sample) => Math.max(m, Math.abs(sample)), 0)
    assert.ok(peak > 8000 && peak < 32767, effect.path)
    assert.equal(pcm.samples[0], 0)
    assert.equal(pcm.samples.at(-1), 0)
    if (effect.kind === 'music') {
      assert.equal(pcm.samples.length, Math.round((32 * 60 * pcm.sampleRateHz) / theme.bpm))
    } else assert.ok(pcm.samples.length < pcm.sampleRateHz)
  }
  assert.ok(bytes < 2_000_000)
})

test('해류를 건너는 정원 · 연출은 게임 상태와 독립적으로 재생되며 저장과 재개 시 사라진다', (t) => {
  const input = `
    local fx=dofile("templates/master/ocean_fx.lua")
    local save=dofile("templates/master/save.lua")
    local drawn=0
    local function draw() drawn=drawn+1 end
    love={graphics=setmetatable({}, {__index=function() return draw end})}
    local played={}
    local ui={cue=function(k) played[k]=true end, text=draw}
    local s={time=0,sea=1,step=1,phase="fight",seed=11}
    for kind in ("${Object.keys(oceanCues).join(' ')}"):gmatch("%w+") do
      local before=save.encode(s)
      fx.trigger(s,ui,kind,4)
      assert(played[kind],kind)
      assert(before==save.encode(s),kind)
      s.time=s.time+.15
      drawn=0
      fx.draw(s,ui)
      assert(drawn>2,kind)
      s.time=s.time+1.4
      drawn=0
      fx.draw(s,ui)
      assert(drawn==0,kind)
    end
    fx.trigger(s,ui,"strike",8)
    fx.draw(save.decode(save.encode(s)),ui)
    assert(drawn==0)
  `
  const result = spawnSync('luajit', ['-'], { encoding: 'utf8', input, timeout: 10000 })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})
