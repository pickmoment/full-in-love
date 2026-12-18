import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { unzipSync, zipSync } from 'fflate'

const dir = process.env.M4_RESULTS ?? 'test-output/m4'
const executable = process.argv[2] ?? 'love'
const temp = mkdtempSync(join(tmpdir(), 'full-in-love-m4-'))
const archive = readFileSync(join(dir, 'walk.love'))
const files = unzipSync(archive)
const frames = (files['assets/meadow_loop.wav'].length - 44) / 2
assert.deepEqual(files, unzipSync(readFileSync(join(dir, 'walk.zip'))))
const folder = join(temp, 'walk')
for (const [path, data] of Object.entries(files)) {
  const dest = join(folder, path)
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, data)
}
const love = join(temp, 'walk.love')
writeFileSync(love, archive)
const report = []
async function launch(label, path, wait, marker) {
  const child = spawn(executable, [path], { stdio: ['ignore', 'pipe', 'pipe'] })
  let out = '',
    err = ''
  child.stdout.on('data', (bytes) => {
    out += bytes
  })
  child.stderr.on('data', (bytes) => {
    err += bytes
  })
  const timeout = setTimeout(() => child.kill('SIGTERM'), wait)
  const exit = await new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code, signal) => resolve({ code, signal }))
  }).finally(() => clearTimeout(timeout))
  report.push({ label, ...exit, out, err })
  console.log(label, out, err)
  assert.doesNotMatch(out + err, /Error:|stack traceback:|재생 시작 실패|assets\/.+ · /)
  assert.match(out, /속도 120/)
  if (marker) {
    assert.equal(exit.code, 0)
    assert.match(out, marker)
  }
}

const probe = `
local init, update = love.load, love.update
local elapsedProbe, firstPosition, previousMusic, musicWraps = 0, 0, 0, 0
local musicSource, short, tracks = nil, nil, {}
local function testStatic(path, frames)
  local data = love.sound.newSoundData(path)
  assert(data:getSampleRate() == 48000 and data:getBitDepth() == 16 and data:getChannelCount() == 1)
  assert(data:getSampleCount() == frames)
  local source = love.audio.newSource(path, "static")
  assert(source:getDuration("samples") == frames and source:play() and source:isPlaying())
  print("static", path, frames)
  tracks[#tracks + 1] = source
end
function love.load(args)
  init(args)
  if not (spark and sparkConfig and coinSound and music) then error("missing story assets") end
  assert(sparkConfig.count == 24 and sparkConfig.speedPxPerSec == 0)
  assert(music:getDuration("samples") == ${frames})
  assert(music:isLooping() and music:isPlaying())
  musicSource = music
  short = love.audio.newSource("assets/test_short.wav", "stream")
  assert(short:getDuration("samples") == 3000)
  short:setLooping(true)
  assert(short:play())
  testStatic("assets/coin.wav", 5760)
  testStatic("assets/jump.wav", 9600)
  testStatic("assets/click.wav", 3840)
  player.x, player.y = stars[1].x, stars[1].y + 14
  for i=1,10 do update(0) end
  assert(count == 1 and spark:getCount() == 24)
  player.x, player.y = stars[2].x, stars[2].y + 14
  update(0)
  assert(count == 2 and spark:getCount() == 48)
  count = 3
  for i=1,6 do
    player.x, player.y = 532, 220
    update(0)
    assert(talking)
    love.keypressed("return")
    love.keypressed("return")
    assert(place == (i % 2 == 0 and "meadow" or "forest"))
    assert(music == musicSource and music:isPlaying() and spark:getCount() == 0)
  end
end
function love.update(dt)
  elapsedProbe = elapsedProbe + dt
  local position = short:tell("samples")
  if position < firstPosition then wrapped = (wrapped or 0) + 1 end
  firstPosition = position
  local musicPosition = musicSource:tell("samples")
  if musicPosition < previousMusic then musicWraps = musicWraps + 1 end
  previousMusic = musicPosition
  -- Native OpenAL may report cumulative progress across loop boundaries.
  local shortRepeated = position >= 9000 or (wrapped or 0) > 2
  local musicRepeated = musicPosition >= 2 * musicSource:getDuration("samples") or musicWraps >= 2
  assert(short:isPlaying() and musicSource:isPlaying(), "loop stopped prematurely")
  if shortRepeated and musicRepeated then
    print("stream position", position, "wraps", wrapped or 0, "music position", musicPosition, "elapsed", elapsedProbe)
    short:stop()
    musicSource:stop()
    assert(not short:isPlaying() and not musicSource:isPlaying())
    print("M4 desktop verified", love.getVersion())
    love.event.quit()
  end
  assert(elapsedProbe < 5, "two music loops were not observed")
end
`

const short = Buffer.alloc(44 + 3000 * 2)
Buffer.from(files['assets/coin.wav']).copy(short, 0, 0, 44)
short.writeUInt32LE(short.length - 8, 4)
short.writeUInt32LE(short.length - 44, 40)
for (let i = 0; i < 3000; i++)
  short.writeInt16LE(Math.round(Math.sin((i * 2 * Math.PI) / 60) * 8192), 44 + i * 2)
const copy = join(temp, 'probe.love')
writeFileSync(
  copy,
  zipSync({
    ...files,
    'assets/test_short.wav': short,
    'main.lua': Buffer.concat([files['main.lua'], Buffer.from('\n' + probe)]),
  }),
)
try {
  await launch('unpacked ZIP', folder, 1800)
  await launch('original .love', love, 1800)
  await launch('instrumented copy', copy, 8000, /M4 desktop verified/)
} finally {
  writeFileSync(join(dir, 'desktop.json'), JSON.stringify(report, null, 2))
}
