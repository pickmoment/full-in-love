import { chromium, firefox } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import { backup } from '../../src/archive/backup.ts'
import { project, file, encode } from '../../src/project/model.ts'
import { api } from '../../src/editor/api.ts'
const dir = 'test-output/filesystem'
mkdirSync(dir, { recursive: true })
const engine = process.env.FS_BROWSER ?? 'chrome'
const browser = await (engine === 'firefox' ? firefox : chromium).launch(
  engine === 'firefox' ? {} : { channel: 'chrome' },
)
const url = process.env.EDITOR_URL ?? 'http://localhost:4174/'
const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, acceptDownloads: true })
page.setDefaultTimeout(8500)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const by = (s) => page.locator(s)
const logs = by('.rows')
const stop = async () => {
  await by('#stop').click()
  await by('[data-state=Idle]').waitFor()
}
const saved = () => by('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
const code = async (text) => {
  await by('.cm-content').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(text)
}
const download = async (label, name) => {
  await click('내보내기')
  const event = page.waitForEvent('download')
  await by('dialog .choice').filter({ hasText: label }).first().click()
  await (await event).saveAs(dir + '/' + name)
  return unzipSync(readFileSync(dir + '/' + name))
}
const identity = 'fil-test-' + crypto.randomUUID()
const conf = 'function love.conf(t)\n  t.identity = "' + identity + '"\nend\n'
const source = `function love.load()
  local fs = love.filesystem
  assert(fs.getIdentity() == "${identity}")
  assert(fs.read("conf.lua") == ${JSON.stringify(conf)})
  local a,b = fs.read("missing.txt")
  assert(a == nil and type(b)=="string")
  assert(not fs.write("missing/file", "x"))
  assert(not fs.newFile("missing.txt", "r"))
  assert(not fs.newFile("missing/file", "w"))
  assert(not fs.newFile("missing.txt"):open("r"))
  assert(not fs.newFileData("missing.txt"))
  assert(not fs.load("missing.txt"))
  assert(not pcall(fs.lines, "missing.txt"))
  assert(fs.newFileData("test","bytes.txt"):getString()=="test")
  assert(fs.newFileData("conf.lua"):getString()==${JSON.stringify(conf)})
  assert(type(fs.load("conf.lua"))=="function")
  local input = fs.newFile("main.lua")
  assert(input:open("r"))
  assert(input:close())
  local dir = "기록"
  local path = dir .. "/binary.dat"
  local bytes = string.char(0, 1, 254, 255) .. "별"
  local n = tonumber((fs.read("count.txt"))) or 0
  if n == 0 then
    assert(fs.createDirectory(dir .. "/empty"))
    assert(fs.write(path, bytes))
    assert(fs.append(path, "!"))
    assert(fs.write("empty.bin", ""))
    local log = assert(fs.newFile("log.txt","w"))
    assert(log:write("hello\\n"))
    assert(log:flush())
    assert(log:close())
    fs.setIdentity("${identity}-other")
    assert(fs.write("count.txt", "42"))
    fs.setIdentity("${identity}")
  elseif n == 1 then
    assert(fs.getInfo(dir .. "/empty", "directory"))
    assert(#fs.getDirectoryItems(dir)==2)
    assert(fs.getInfo("empty.bin").size==0)
    assert(fs.read(path)==bytes.."!")
    assert(fs.read("data", path):getString()==bytes.."!")
    assert(fs.lines("log.txt")()=="hello")
    fs.setIdentity("${identity}-other")
    assert(fs.read("count.txt")=="42")
    assert(fs.remove("count.txt"))
    fs.setIdentity("${identity}")
    assert(fs.remove(path))
    assert(fs.remove(dir.."/empty"))
    assert(fs.remove(dir))
    assert(fs.write("log.txt",""))
  elseif n >= 2 then
    assert(not fs.getInfo(dir))
    assert(fs.read("log.txt")=="")
  end
  assert(fs.write("count.txt",tostring(n+1)))
  print("SAVE_OK_"..n)
  if love.system.getOS()=="OS X" then love.event.quit() end
end`
const fixture = project('파일 저장 시험', [file('main.lua', encode(source)), file('conf.lua', encode(conf))])
async function run(n) {
  await by('#run').click()
  await logs.getByText('SAVE_OK_' + n, { exact: true }).waitFor()
  await by('[data-state=Running]').waitFor()
  console.log(engine, 'save', n)
}
async function restore(bytes) {
  await by('input[type=file]').setInputFiles({
    name: 'test.backup.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(bytes),
  })
  await by('.cm-content').waitFor()
  await saved()
}
try {
  await page.goto(url)
  await restore(await backup(fixture))
  await run(0)
  await run(1)
  await stop()
  const id = await by('.workspace').getAttribute('data-project')
  await page.reload()
  await by('.recentOpen').first().click()
  assert.equal(await by('.workspace').getAttribute('data-project'), id)
  await run(2)
  await stop()
  for (const [label, name] of [
    ['실행용 .love', 'game.love'],
    ['프로젝트 ZIP', 'game.zip'],
    ['편집용 백업', 'game.backup.zip'],
  ]) {
    const out = await download(label, name)
    assert.equal(strFromU8(out['main.lua']), source)
    assert.equal(strFromU8(out['conf.lua']), conf)
    assert.deepEqual(
      Object.keys(out)
        .filter((k) => !k.startsWith('.fullinlove/'))
        .sort(),
      ['conf.lua', 'main.lua'],
    )
  }
  await click('프로젝트 목록')
  await restore(readFileSync(dir + '/game.backup.zip'))
  assert.notEqual(await by('.workspace').getAttribute('data-project'), id)
  await run(0)
  await stop()
  await by('.project').click()
  await click('게임 저장 데이터 초기화')
  await click('게임 기록 삭제')
  await run(0)
  await stop()
  await click('프로젝트 목록')
  await click('빈 프로젝트')
  await saved()
  await code('love.')
  await page.keyboard.press('Control+Space')
  const popup = by('.cm-tooltip-autocomplete')
  await popup.getByText('love.filesystem', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await code('love.filesystem.wri')
  await page.keyboard.press('Control+Space')
  await popup.getByText('love.filesystem.write', { exact: true }).waitFor()
  await page.waitForTimeout(130)
  await page.keyboard.press('Enter')
  assert.equal((await by('.cm-content').innerText()).trim(), 'love.filesystem.write')
  await by('.helpBody')
    .getByText(/IndexedDB/)
    .waitFor()
  await page.screenshot({ path: dir + '/completion.png' })
  await code('local fs = love.filesystem\nfs.rea')
  await popup.getByText('fs.read', { exact: true }).waitFor()
  await page.waitForTimeout(130)
  await page.keyboard.press('Enter')
  assert.equal((await by('.cm-content').innerText()).trim(), 'local fs = love.filesystem\nfs.read')
  await by('.helpBody')
    .getByText(/저장 폴더와 게임 파일/)
    .waitFor()
  for (const [prefix, label, expected, suffix = ''] of [
    ['function love.upd', 'love.update', 'function love.update(dt)\n  |\nend'],
    ['function love.dra', 'love.draw', 'function love.draw()\n  |\nend'],
    [
      '  function love.keyp',
      'love.keypressed',
      '  function love.keypressed(key, scancode, isrepeat)\n    |\n  end',
    ],
    ['local tick = love.upd', 'love.update', 'local tick = love.update|'],
    ['function love.upd', 'love.update', 'function love.update(dt)\n  |\nend', '\nend'],
    ['function love.upd', 'love.update', 'function love.update|(seconds)\nend', '(seconds)\nend'],
  ]) {
    await code(prefix + suffix)
    if (suffix) {
      for (let i = 0; i < suffix.length; i++) await page.keyboard.press('ArrowLeft')
      await page.keyboard.press('Control+Space')
    }
    await popup.getByText(label, { exact: true }).waitFor()
    await page.waitForTimeout(130)
    await page.keyboard.press('Enter')
    await popup.waitFor({ state: 'hidden' })
    await page.keyboard.insertText('|')
    assert.equal(await by('.cm-content').innerText(), expected)
  }
  await code(api['love.filesystem.write'].example + '\nassert(not love.filesystem.getInfo("conf.lua"))')
  for (const n of [1, 2]) {
    await by('#run').click()
    await by('[data-state=Running]').waitFor()
    assert.match(await logs.innerText(), new RegExp('\\n' + n + '\\n'))
    await stop()
  }
  assert.deepEqual(errors, [])
  console.log('Filesystem, API help and completion passed')
} catch (e) {
  console.log(await logs.allInnerTexts(), await by('.notice').allInnerTexts(), errors)
  await page.screenshot({ path: dir + '/failure.png' })
  throw e
} finally {
  await browser.close()
}
