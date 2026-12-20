import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { postCues, postSounds, postTheme } from '../src/course/master/post-audio.ts'
import { musicTracks } from '../src/project/music.ts'
import { encodeWav, renderPCM } from '../src/project/pcm-core.ts'

test('심해 우체국 · 릴과 전투의 14개 효과음, 6트랙 배경 음악을 편집 가능한 WAV로 렌더링', () => {
  const sounds = postSounds()
  const theme = postTheme('assets/theme.wav')
  assert.deepEqual(
    sounds.map((s) => s.path),
    Object.values(postCues).map((cue) => cue.path),
  )
  assert.equal(new Set(sounds.map((s) => s.path)).size, 14)
  assert.equal(musicTracks(theme).length, 6)
  let bytes = 0
  for (const effect of [...sounds, theme]) {
    const pcm = renderPCM(effect)
    bytes += encodeWav(pcm).length
    const peak = pcm.samples.reduce((a, v) => Math.max(a, Math.abs(v)), 0)
    assert.ok(peak > 8000 && peak < 32767, effect.path)
    assert.equal(pcm.samples[0], 0)
    assert.equal(pcm.samples.at(-1), 0)
    if (effect.kind === 'music')
      assert.equal(pcm.samples.length, Math.round((32 * 60 * pcm.sampleRateHz) / theme.bpm))
    else assert.ok(pcm.samples.length < pcm.sampleRateHz)
  }
  assert.ok(bytes < 2_000_000)
})

test('심해 우체국 · 정지음과 연쇄음의 상승 순서, 장면 분리, 이어하기의 잔상 제거', (t) => {
  const input = `
    local fx=dofile("templates/master/post_fx.lua")
    local save=dofile("templates/master/save.lua")
    local lines,depth=0,0
    local function draw() lines=lines+1 end
    local g=setmetatable({
      push=function() depth=depth+1 end,
      pop=function() depth=depth-1 assert(depth>=0) end,
    },{__index=function() return draw end})
    local s={phase="fight",time=0,floor=1,seed=91,lock={false,true},seal=3}
    fx.trigger(s,nil,"spin")
    fx.draw(s,nil)
    love={graphics=g}
    local played={}
    local ui={text=draw,cue=function(k,n) played[k]=n end}
    for k in ("${Object.keys(postCues).join(' ')}"):gmatch("%w+") do
      s.phase=(k=="win" or k=="buy" or k=="fuse") and "shop" or "fight"
      local before=save.encode(s)
      fx.trigger(s,ui,k,4,3)
      assert(played[k],k)
      assert(before==save.encode(s),k)
      s.time=s.time+.13
      lines=0
      fx.draw(s,ui)
      assert(lines>2 and depth==0,k)
      s.time=s.time+1.5
      lines=0
      fx.draw(s,ui)
      assert(lines==0,k)
    end
    local pitches={1,2,4,6}
    for i=1,4 do
      fx.trigger(s,ui,"stop",1,i)
      assert(played.stop==i)
      fx.trigger(s,ui,"pulse",i,i)
      assert(played.pulse==pitches[i])
    end
    s.time=s.time+.04
    s.phase="shop"
    fx.draw(s,ui)
    assert(lines==0)
    s.phase="fight"
    fx.draw(save.decode(save.encode(s)),ui)
    assert(lines==0)
    fx.trigger(s,ui,"boss")
    s.floor=2
    fx.draw(s,ui)
    assert(lines==0)
  `
  const result = spawnSync('luajit', ['-'], { encoding: 'utf8', input, timeout: 10000 })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})
