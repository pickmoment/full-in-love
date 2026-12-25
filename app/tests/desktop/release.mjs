import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { backup, restore } from '../../src/archive/backup.ts'
import { genreRelease } from '../../src/course/genre-project.ts'
import { adoptReleaseId } from '../../src/project/release.ts'
import { project, file, encode, target } from '../../src/project/model.ts'
import { blank, png } from '../../src/project/png.ts'

// Launch only this test's locally generated games, with fresh identities.
const native = process.argv[2] ?? 'love'
const runtime = process.argv[3] && new Uint8Array(readFileSync(process.argv[3]))
assert.ok(execFileSync(native, ['--version'], { encoding: 'utf8' }).includes('LOVE ' + target.loveVersion))
const dir = mkdtempSync(join(tmpdir(), 'fil-release-'))
const p = project('patch fixture', [
  file(
    'main.lua',
    encode(
      [
        'function love.load()',
        '  local v=require("edition")',
        '  local _,_,flags=love.window.getMode()',
        '  local count=tonumber((love.filesystem.read("count.txt"))) or 0',
        '  local ok=flags.resizable and v.custom(4)==8 and v.title==love.window.getTitle()',
        '  ok=ok and love.filesystem.write("count.txt",tostring(count+1))',
        '  if ok then print("FIL_RELEASE_"..v.version.."_"..count) end',
        '  io.stdout:flush()',
        '  local expected = tonumber(os.getenv("FIL_EXPECTED_COUNT"))',
        '  love.event.quit(ok and expected==count and 0 or 1)',
        'end',
      ].join('\n'),
    ),
  ),
  file('conf.lua', encode('function love.conf(t)\n  t.window.resizable=true\nend\n')),
  file('edition.lua', encode('return {title="old",version="0.1.0",custom=function(x) return 2*x end}')),
])
async function run(game, version, before) {
  const details = {
    title: 'Patch',
    creator: 'Test',
    version,
    description: 'Test',
    credits: 'Test',
    controls: 'Test',
  }
  const outer = unzipSync((await genreRelease(game, details, false, [png(blank())], false, runtime)).bytes)
  const path = join(dir, game.releaseId + '-' + version + '.love')
  writeFileSync(path, outer['game-' + version + '.love'])
  const output = execFileSync(native, [path], {
    encoding: 'utf8',
    timeout: 12000,
    env: { ...process.env, HOME: dir, APPDATA: dir, XDG_DATA_HOME: dir, FIL_EXPECTED_COUNT: String(before) },
  })
  assert.ok(output.includes('FIL_RELEASE_' + version + '_' + before), output)
  if (runtime) {
    const win = unzipSync(outer['windows.zip'])
    const folder = mkdtempSync(join(dir, 'win-'))
    assert.ok(win['license.txt'] && win['love.dll'] && win['documents/CREDITS.txt'])
    for (const [name, bytes] of Object.entries(win)) {
      const path = join(folder, name)
      mkdirSync(join(path, '..'), { recursive: true })
      writeFileSync(path, bytes)
    }
    execFileSync(join(folder, 'game-' + version + '.exe'), [], {
      cwd: folder,
      timeout: 12000,
      env: { ...process.env, APPDATA: dir, FIL_EXPECTED_COUNT: String(before) },
    })
    console.log('Windows x64', version, before + 1)
  }
}
await run(p, '1.0.0', 0)
const restored = await restore(await backup(p))
await run(restored, '1.0.1', 1)
const fork = adoptReleaseId(restored, crypto.randomUUID())
await run(fork, '1.0.0', 0)
await run(adoptReleaseId(fork, p.releaseId), '1.0.2', 2)
console.log('Native release restore, fork and adoption passed')
