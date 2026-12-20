import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import assert from 'node:assert/strict'
import { unzipSync, zipSync } from 'fflate'
import { vectors } from '../fixtures/viewports.ts'
import { game } from '../../src/build/game.ts'
import { story } from '../../src/project/story.ts'
import { encode, decode } from '../../src/project/model.ts'
import { readStrip, sourceFiles, frame, putArt } from '../../src/project/art.ts'
import { raster, line, png } from '../../src/project/png.ts'
const dir = (process.env.M3_RESULTS ?? 'test-output/m3') + '/'
const temp = mkdtempSync(join(tmpdir(), 'm3-'))
const archive = readFileSync(dir + 'walk.love')
const files = unzipSync(archive)
assert.deepEqual(files, unzipSync(readFileSync(dir + 'walk.zip')))
const p = await story(async (path) => new Uint8Array(readFileSync(path)))
const group = p.assets[0]
const d = readStrip(group, sourceFiles(p, group))
const edited = raster(d.frames[1].bytes)
line(edited, { x: 0, y: 0 }, { x: 7, y: 0 }, [255, 112, 153, 255])
d.frames.splice(1, 0, frame(png(edited)))
const expected = await game(putArt(p, { ...d, fps: 4 }))
expected['main.lua'] = encode(decode(expected['main.lua']).replace('100, 220', '320, 180'))
assert.deepEqual(files, expected)
const folder = join(temp, 'walk')
for (const [path, data] of Object.entries(files)) {
  const dest = join(folder, path)
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, data)
}
const love = join(temp, 'walk.love')
writeFileSync(love, archive)
const report = []
async function launch(path, args = [], probe = false) {
  const child = spawn(process.argv[2] || 'love', [path, ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
  let log = '',
    errors = ''
  child.stdout.on('data', (b) => {
    log += b
  })
  child.stderr.on('data', (b) => {
    errors += b
  })
  const timer = setTimeout(() => child.kill('SIGTERM'), probe ? 6500 : 1400)
  const exit = await new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', resolve)
  }).finally(() => clearTimeout(timer))
  console.log(args.join(' '), log.trim(), errors)
  report.push({ args, exit, log, errors })
  assert.doesNotMatch(log + errors, /Error:|stack traceback:/)
  assert.match(log, /속도 120/)
  if (probe) {
    assert.equal(exit, 0)
    assert.match(log, /M3 verified/)
  }
}
await launch(folder)
await launch(love)
const cases = vectors
  .map(
    ({ width, height, x, y, integer, result }) =>
      `check(${x},${y},${width},${height},${integer},${result?.x ?? 'nil'},${result?.y ?? 'nil'})`,
  )
  .join('\n')
const probe = `
local function check(x,y,w,h,i,ex,ey)
 local a,b=viewport.logical(x,y,w,h,i)
 assert((not ex and not a) or (ex and a and math.abs(a-ex)<1e-7 and math.abs(b-ey)<1e-7))
end
${cases}
local load, draw=love.load,love.draw
local images,quadsMade,initialQuads=0,0,0
local image,quad=love.graphics.newImage,love.graphics.newQuad
love.graphics.newImage=function(path,...)
 if path=="assets/hero_walk.png" then images=images+1 end
 return image(path,...)
end
love.graphics.newQuad=function(...) quadsMade=quadsMade+1 return quad(...) end
function love.load(args)
 load(args)
 initialQuads=quadsMade
 local terrainQuads = 0
 for _,b in ipairs(trail.platforms) do
   terrainQuads = terrainQuads + math.ceil(b[3]/(b[4] and 96 or 192))
 end
 assert(initialQuads==5+terrainQuads)
 local w,h=love.graphics.getDimensions()
 print("actual",w,h,"texture",love.graphics.getSystemLimits().texturesize)
 assert(w==tonumber(args[1]) and h==tonumber(args[2]))
 assert(font:hasGlyphs("별 초원 숲으로 가자! 조금 더 걸어 볼까? 초원에 남자. 가기 남기 닫기"))
 assert(font:hasGlyphs("안녕하세요! 한글을 써 보세요. 값, 똠, 쀍"))
 local minFilter, magFilter = font:getFilter()
 assert(minFilter == "linear" and magFilter == "linear")
 assert(player.x==320 and player.y==180 and sheet:getWidth()==160 and #quads==5 and clip.fps==4)
 local changed=assert(loadstring(love.filesystem.read("game/dialogue.lua"):gsub("required = 3","required = 4"),"changed"))()
 local words=assert(loadstring(love.filesystem.read("game/dialogue.lua"):gsub("숲으로 가자!","숲으로 걸어 볼까?"),"words"))()
 local function branch(fn,n,key,expected,where)
   local text,scene=fn(n,key)
   assert(text==expected and scene==where)
 end
 branch(dialogue,2,"go","조금 더 걸어 볼까?","meadow")
 branch(dialogue,3,"go","숲으로 가자!","forest")
 branch(changed,3,"go","조금 더 걸어 볼까?","meadow")
 branch(changed,4,"go","숲으로 가자!","forest")
 branch(changed,4,"stay","초원에 남자.","meadow")
 branch(words,3,"go","숲으로 걸어 볼까?","forest")
 local scale,x,y=viewport.fit(w,h,integer)
 talking,count=true,3
 love.keypressed("return","return",true)
 assert(not line)
 love.touchpressed(1,x+400*scale,y+300*scale)
 love.touchreleased(1,x+400*scale,y+300*scale)
 love.mousepressed(x+320*scale,y+300*scale,1,true)
 love.mousereleased(x+320*scale,y+300*scale,1,true)
 assert(talking and line=="초원에 남자.")
 love.keypressed("return")
 assert(not talking and place=="meadow")
 talking=true
 love.mousepressed(x+230*scale,y+300*scale,1,false)
 love.mousereleased(x+230*scale,y+300*scale,1,false)
 assert(place=="meadow" and line=="숲으로 가자!")
 love.keypressed("return")
 assert(place=="forest" and not talking)
end
function love.draw()
 for i=1,100 do draw() end
 assert(images==1 and quadsMade==initialQuads)
 print("M3 verified")
 love.event.quit()
end
`
const copy = join(temp, 'probe.love')
writeFileSync(copy, zipSync({ ...files, 'main.lua': encode(decode(files['main.lua']) + '\n' + probe) }))
for (const [w, h] of [
  [1280, 720],
  [1024, 768],
  [3440, 1440],
  [360, 800],
])
  for (const policy of ['fit', 'integer']) await launch(copy, [String(w), String(h), policy], true)
writeFileSync(dir + 'desktop.json', JSON.stringify(report, null, 2))
