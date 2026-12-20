import { genreCount } from '../../src/course/genres.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { assetProject, assetTest } from '../../src/course/asset-practice.ts'
import { genreFlowTest, genreProject, genreRelease } from '../../src/course/genre-project.ts'
import { simulateRounds } from '../../src/course/genre-workshop.ts'
import { decode, encode, genreIds, target } from '../../src/project/model.ts'
import { zip } from '../../src/archive/backup.ts'
import { game } from '../../src/build/game.ts'

const native = process.argv[2] ?? 'love'
assert.ok(execFileSync(native, ['--version'], { encoding: 'utf8' }).includes('LOVE ' + target.loveVersion))
const dir = mkdtempSync(join(tmpdir(), 'fil-genres-'))
const nativeFetch = globalThis.fetch
globalThis.fetch = async (path) =>
  path.startsWith('data:') ? nativeFetch(path) : new Response(readFileSync(path))
// Only launch local templates with a fresh identity. Attach a callback to the
// packaged game so that checks run against the real native graphics and audio.
for (const id of [...genreIds, 'assets']) {
  let files, checks
  if (id === 'assets') {
    files = await game(await assetProject())
    checks = assetTest
  } else {
    const p = await genreProject(id, true)
    p.genreCourse = { id, completed: genreCount(id), curriculum: 3 }
    const result = await genreRelease(p, {
      title: p.name,
      creator: 'Test',
      version: '1.0.0',
      description: 'Test',
      credits: 'Test',
    })
    files = unzipSync(unzipSync(result.bytes)[id + '-1.0.0.love'])
    checks = genreFlowTest + simulateRounds(id)
  }
  files['main.lua'] = encode(
    decode(files['main.lua']) +
      `
local load=love.load
function love.load()
  local function expect(name, actual, expected)
    assert(actual==expected,name.." / "..tostring(actual).." vs "..tostring(expected))
  end
  local ok,problem=pcall(function()
    load()
    love.draw()
    ${checks}
  end)
  print(ok and "FIL_NATIVE_PASS" or tostring(problem))
  io.stdout:flush()
  love.event.quit(ok and 0 or 1)
end`,
  )
  const path = join(dir, id + '.love')
  writeFileSync(path, zip(files))
  const output = execFileSync(native, [path], {
    encoding: 'utf8',
    timeout: 12000,
    env: { ...process.env, HOME: dir },
  })
  assert.match(output, /FIL_NATIVE_PASS/)
  console.log(id, output.trim())
}
