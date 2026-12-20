import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import test from 'node:test'
import { arenaCues, arenaSounds, arenaTheme } from '../src/course/master/arena-audio.ts'
import { luaValue } from '../src/project/kit-utils.ts'
import { renderPCM } from '../src/project/pcm-core.ts'

test('구름밭의 피뢰사 · 전투 효과음 다섯 가지와 음악이 실제로 들리고 루프 경계가 조용하다', () => {
  const sounds = arenaSounds()
  assert.deepEqual(
    sounds.map((s) => s.path),
    Object.values(arenaCues).map((c) => c.path),
  )
  const theme = arenaTheme('assets/theme.wav')
  for (const sound of [...sounds, theme]) {
    const { samples, sampleRateHz } = renderPCM(sound)
    assert.equal(samples[0], 0)
    assert.equal(samples.at(-1), 0)
    const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
    assert.ok(peak > 8000 && peak < 32767, sound.path)
    if (sound.kind === 'music') assert.equal(samples.length, (32 * 60 * sampleRateHz) / theme.bpm)
    else assert.ok(samples.length < sampleRateHz)
  }
})

test('구름밭의 피뢰사 · 연쇄 상승음과 중복 제한, 음소거, 일시정지', (t) => {
  const input = `
local calls,active={},0
local function source(path)
  local o={pitch=1}
  function o:play()
    if self.playing then return end
    self.playing=true
    if path~="assets/theme.wav" then
      active=active+1
      calls[#calls+1]={path=path,pitch=self.pitch}
    end
  end
  function o:stop()
    if self.playing and path~="assets/theme.wav" then active=active-1 end
    self.playing=false
  end
  o.pause=o.stop
  function o:isPlaying() return self.playing end
  function o:clone() return source(path) end
  function o:setVolume(v) assert(v>=0 and v<=1) end
  function o:setPitch(v) self.pitch=v end
  function o:setLooping() end
  return o
end
local function noop() end
local ui
love={audio={newSource=source},math={random=function() return 1 end},
      filesystem={getInfo=noop,write=function() return true end},
      graphics={setDefaultFilter=noop,setFont=noop,newFont=noop,newImage=noop}}
package.loaded.rules={new=function() return {} end,update=function(s,dt,api) ui=api end}
package.loaded.edition={cues=${luaValue(arenaCues)}}
package.loaded.save={encode=function() return "test" end}
dofile("templates/master/main.lua")
love.load()
love.keypressed("return")
love.update(.01)
for i=1,30 do ui.cue("kill",1) end
assert(#calls==1)
love.update(.08)
ui.cue("kill",8)
assert(#calls==2 and calls[1].pitch<calls[2].pitch)
for _,name in ipairs({"hit","thunder","gem","level"}) do ui.cue(name,1) end
assert(active==6)
love.keypressed("m")
ui.cue("kill",3)
assert(active==0 and #calls==6)
love.keypressed("m")
ui.cue("kill",2)
assert(active==1)
love.keypressed("p")
ui.cue("gem",1)
assert(active==0 and #calls==7)
`
  const result = spawnSync('luajit', ['-'], { input, encoding: 'utf8' })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT')
    return t.skip('LuaJIT unavailable')
  assert.equal(result.status, 0, result.stderr)
})
