import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, firefox } from 'playwright'
import { unzipSync } from 'fflate'
import { expected, recipes, trial } from '../fixtures/m2.mjs'

import { walk } from '../fixtures/project.ts'
import { backup } from '../../src/archive/backup.ts'
const engine = process.env.M2_BROWSER || 'chrome'
const out = process.env.M2_RESULTS || 'test-output/m2'
const url = 'http://localhost:4174/'
mkdirSync(out, { recursive: true })
const browser = await (engine === 'firefox' ? firefox : chromium).launch(
  engine === 'chrome' ? { channel: 'chrome' } : {},
)
const report = { browser: engine, version: browser.version(), trials: [], verified: [], errors: [] }
const p = await browser.newPage({ viewport: { width: 1360, height: 840 } })
p.on('pageerror', (e) => report.errors.push(String(e)))
p.setDefaultTimeout(10000)
await p.addInitScript(() => {
  window.m2Audio = { starts: [], stops: 0, disconnects: 0 }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (when, offset) {
    window.m2Audio.starts.push({ when, offset, duration: this.buffer.duration, loop: this.loop })
    return start.call(this, when, offset)
  }
  const stop = AudioBufferSourceNode.prototype.stop
  AudioBufferSourceNode.prototype.stop = function (...args) {
    window.m2Audio.stops++
    return stop.apply(this, args)
  }
  const disconnect = GainNode.prototype.disconnect
  GainNode.prototype.disconnect = function (...args) {
    window.m2Audio.disconnects++
    return disconnect.apply(this, args)
  }
  // Capture actual runner payloads before ownership of the offscreen canvas is transferred.
  window.Worker = class extends Worker {
    postMessage(cmd, ...args) {
      if (cmd.type === 'Start')
        window.m2Start = { id: cmd.projectId, run: cmd.runId, revision: cmd.revision, files: cmd.files }
      super.postMessage(cmd, ...args)
    }
  }
})
const button = (name) => p.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const state = (s) => p.locator('[data-state="' + s + '"]').waitFor()
const code = () => p.locator('.cm-content').evaluate((el) => el.cmTile.root.view.state.doc.toString())
const pass = (s) => {
  report.verified.push(s)
  console.log('PASS', s)
}
async function write(text) {
  await p.locator('.cm-content').focus()
  await p.keyboard.press('ControlOrMeta+a')
  await p.keyboard.insertText(text)
  assert.equal((await code()).trimEnd(), text.trimEnd())
}
async function run(probe = false) {
  await p.locator('#run').click()
  if (await p.getByRole('button', { name: '정지 후 실행' }).count()) await click('정지 후 실행')
  await state('Running')
  if (probe) await p.locator('.rows').getByText('M2 probe OK', { exact: true }).waitFor()
  const frame = p.frames().find((f) => f.url() === new URL('runner/', url).href)
  assert.ok(frame)
  return frame.evaluate(async () => {
    const { files, ...id } = window.m2Start
    const hashes = await Promise.all(
      Object.entries(files).map(async ([path, bytes]) => {
        const hash = await crypto.subtle.digest('SHA-256', bytes)
        return [path, Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')]
      }),
    )
    return { ...id, hashes: Object.fromEntries(hashes) }
  })
}
async function stop() {
  await p.locator('#stop').click()
  await state('Idle')
  assert.equal(await p.locator('canvas').count(), 0)
}
async function openExample(name, view = p) {
  await view.getByRole('button', { name: '레시피', exact: true }).click()
  await view.getByRole('button', { name: name + ' 예제 열기', exact: true }).click()
  await view
    .locator('.exampleBar')
    .getByText('예제 · ' + name, { exact: true })
    .waitFor()
}
async function discard(name) {
  await click(name)
  await click('변경 버리기')
}
async function download(label, target = p) {
  await target.getByRole('button', { name: '내보내기', exact: true }).click()
  const [dl] = await Promise.all([
    target.waitForEvent('download'),
    target
      .locator('dialog .choice')
      .filter({ hasText: new RegExp('^' + label) })
      .click(),
  ])
  return readFileSync(await dl.path())
}
const digest = (file) => createHash('sha256').update(file).digest('hex')
const hashFiles = (files) =>
  Object.fromEntries(Object.entries(files).map(([path, data]) => [path, digest(data)]))
async function restoreProject(path) {
  await p.goto(url)
  await p.locator('input[type=file]').setInputFiles(path)
  await state('Idle')
  const content = await code()
  assert.match(content, /speed = 240/)
  assert.match(content, /recipeR05.draw\(\)/)
  await write(content.replace('speed = 240', 'speed = 260'))
  const started = await run()
  assert.match(await p.locator('.rows').innerText(), /속도 260/)
  for (const label of ['프로젝트 ZIP', '실행용']) {
    const copied = unzipSync(await download(label))
    assert.deepEqual(started.hashes, hashFiles(copied))
    assert.ok(copied['libs/anim8.lua'] && copied['licenses/anim8.txt'] && copied['assets/walk.png'])
  }
  await stop()
  report.restored = started
  pass('다른 브라우저에서 설치 프로젝트 복원·수정·실행·출력')
}
try {
  if (process.env.M2_RESTORE_FROM) {
    await restoreProject(process.env.M2_RESTORE_FROM)
  } else {
    await p.goto(url)
    await p
      .locator('input[type=file]')
      .setInputFiles({
        name: 'legacy.backup.zip',
        mimeType: 'application/zip',
        buffer: Buffer.from(await backup(walk())),
      })
    await state('Idle')
    const projectID = await p.locator('.workspace').getAttribute('data-project')
    const original = await code()
    const changed = original.replace('speed = 120', 'speed = 240')
    await write(changed)

    await run()
    await p.route('**/catalog/recipes/movement/main.lua', (route) => route.fulfill({ status: 500 }))
    await click('레시피')
    await click('이동 예제 열기')
    await p.getByRole('alert').filter({ hasText: 'recipes/movement/main.lua' }).waitFor()
    await p.unroute('**/catalog/recipes/movement/main.lua')
    await p.route('**/catalog/recipes/movement/main.lua', (route) => route.fulfill({ body: 'changed' }))
    await click('이동 예제 열기')
    await p.getByRole('alert').filter({ hasText: '해시 불일치' }).waitFor()
    await p.unroute('**/catalog/recipes/movement/main.lua')
    await click('이동 예제 열기')
    await p.locator('.exampleBar').waitFor()
    assert.equal(await p.locator('canvas').count(), 1)
    assert.match(await p.locator('.game .bar').innerText(), /별을 모으는 산책/)
    const sample = await run()
    assert.notEqual(sample.id, projectID)
    assert.match(await p.locator('.game .bar').innerText(), /예제 · 이동/)
    await stop()
    await click('예제 닫기')
    assert.equal(await code(), changed)
    pass('준비 실패·해시·재시도 및 프로젝트→예제 실행 전환')

    await openExample('이동')
    const motion = await code()
    const projectBackup = unzipSync(await download('편집용 백업 ZIP'))
    assert.equal(Buffer.from(projectBackup['main.lua']).toString(), changed)
    await write(motion + '\nfunction love.load() error("M2 example only") end\n')
    await p.locator('#run').click()
    const errorLink = p.locator('.rows .error').filter({ hasText: 'M2 example only' }).getByRole('button')
    await errorLink.waitFor()
    await errorLink.click()
    assert.match(await code(), /M2 example only/)
    await state('Idle')
    await discard('예제 닫기')
    assert.equal(await code(), changed)
    await errorLink.click()
    await p.getByRole('heading', { name: '실행 당시 코드 · 읽기 전용', exact: true }).waitFor()
    await click('닫기')
    pass('프로젝트 백업 격리, 예제 오류 이동 및 닫힌 실행의 읽기 전용 기록')

    if (!process.env.M2_MERGE_ONLY) {
      await openExample('이동')
      for (const callback of ['load', 'update', 'draw']) {
        const text =
          callback === 'load'
            ? motion
            : motion.replace('function love.' + callback + '(', 'local function previous(')
        await write(text + '\nfunction love.' + callback + '() while true do end end\n')
        await p.locator('#run').click()
        await p
          .locator('.game .hint')
          .getByText(/응답 없음/)
          .waitFor()
        await stop()
        assert.match(await p.locator('.rows').innerText(), /강제 종료/)
      }
      await discard('예제 닫기')
      pass('예제 load·update·draw 무한 반복 강제 정지')

      for (const [i, [title]] of expected.entries()) {
        const recipe = recipes[i]
        await openExample(title)
        const original = await code()
        for (const packaged of recipe.package ? [false, true] : [false]) {
          if (packaged) {
            await p.getByLabel('예제 변형').selectOption('package')
            await p.waitForFunction(() =>
              document
                .querySelector('.cm-content')
                ?.cmTile.root.view.state.doc.toString()
                .includes('require("libs.anim8")'),
            )
          }
          for (const modified of [false, true]) {
            const { edited, probe } = trial(recipe, modified, packaged)
            await write(edited + probe)
            await p.evaluate(() => {
              window.m2Audio = { starts: [], stops: 0, disconnects: 0 }
            })
            const started = await run(true)
            assert.notEqual(started.id, projectID)
            assert.equal(started.hashes['main.lua'], digest(edited + probe))
            const audio = await p.evaluate(() => window.m2Audio)
            if (recipe.id === 'R09') {
              assert.ok(audio.starts.length >= (modified ? 1 : 2), JSON.stringify(audio))
              const scheduled = audio.starts.filter((item, i, array) => !i || item.when > array[i - 1].when)
              for (let i = 1; i < scheduled.length; i++) {
                const prior = scheduled[i - 1]
                assert.ok(
                  Math.abs(scheduled[i].when - (prior.when + prior.duration - prior.offset)) < 0.035,
                  JSON.stringify(scheduled),
                )
              }
            }
            await stop()
            if (recipe.id === 'R09') {
              const released = await p.evaluate(() => window.m2Audio)
              assert.ok(released.disconnects > 0)
            }
            report.trials.push({ title, packaged, modified, ...started, audio })
          }
          await discard('처음으로')
          await p.locator('dialog').waitFor({ state: 'hidden' })
          if (!packaged) assert.equal(await code(), original)
        }
        await click('예제 닫기')
        pass(title + ' 기본값·변경값·초기화')
      }
    }

    await openExample('걷기 애니메이션')
    await p.getByLabel('예제 변형').selectOption('package')
    await p.waitForFunction(() =>
      document
        .querySelector('.cm-content')
        ?.cmTile.root.view.state.doc.toString()
        .includes('require("libs.anim8")'),
    )
    await write((await code()).replace('fps = 4', 'fps = 8'))
    await click('내 프로젝트에서 사용')
    await click('패키지 추가')
    await click('설치 검토')
    await click('패키지 추가 확정')
    await p.getByRole('status').filter({ hasText: '추가됨' }).waitFor()
    await click('닫기')
    await p.locator('input[type=file]').setInputFiles('catalog/assets/walk.png')
    await p.getByRole('heading', { name: '파일 추가', exact: true }).waitFor()
    await p.locator('dialog').getByRole('button', { name: '파일 추가', exact: true }).click()
    await p.locator('.tabs').getByRole('button', { name: 'main.lua', exact: true }).click()
    await click('예제로 돌아가기')
    await click('내 프로젝트에서 사용')
    await p.locator('dialog select').selectOption({ label: 'assets/walk.png' })
    await click('변경 검토')
    await button('코드 적용').waitFor()
    await p.locator('.cm-content').evaluate((el) => {
      const view = el.cmTile.root.view
      view.dispatch({ selection: { anchor: view.state.selection.main.anchor === 0 ? 1 : 0 } })
    })
    await click('코드 적용')
    await p.getByRole('alert').filter({ hasText: '편집 위치가 바뀌었습니다' }).waitFor()
    assert.equal(await code(), changed)
    await click('변경 검토')
    await click('코드 적용')
    assert.match(await code(), /local fps = 8/)
    assert.match(await code(), /speed = 240/)
    await p.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
    await p.locator('.tabs').getByRole('button', { name: 'assets/walk.png', exact: true }).click()
    await p.locator('.tabs').getByRole('button', { name: 'main.lua', exact: true }).click()
    await click('실행 취소')
    assert.equal(await code(), changed)
    const undone = unzipSync(await download('편집용 백업 ZIP'))
    assert.ok(undone['libs/anim8.lua'] && undone['licenses/anim8.txt'] && undone['assets/walk.png'])
    assert.match(Buffer.from(undone['main.lua']).toString(), /speed = 240/)
    assert.doesNotMatch(Buffer.from(undone['main.lua']).toString(), /recipeR05/)
    await click('다시 적용')
    const produced = await run()
    const archive = await download('편집용 백업 ZIP')
    const zip = await download('프로젝트 ZIP')
    const love = await download('실행용')
    assert.deepEqual(produced.hashes, hashFiles(unzipSync(zip)))
    assert.deepEqual(produced.hashes, hashFiles(unzipSync(love)))
    for (const [label, bytes] of [
      ['backup.zip', archive],
      ['zip', zip],
      ['love', love],
    ]) {
      writeFileSync(join(out, 'walk-m2.' + label), bytes)
    }
    await stop()
    pass('anim8 설치·삽입·저장·탭 전환·취소·다시 적용 및 출력 바이트 일치')
    await p.setViewportSize({ width: 393, height: 780 })
    await click('파일')
    await click('예제로 돌아가기')
    await p.locator('#run').click()
    await state('Running')
    await p.getByLabel('게임 화면').focus()
    await p.keyboard.press('Escape')
    await p.locator('.cm-content').waitFor({ state: 'visible' })
    await stop()
    pass('좁은 화면에서 예제 입력과 Esc 복귀')
  }
  assert.deepEqual(report.errors, [])
} catch (error) {
  console.error((await p.locator('body').innerText()).slice(-2400))
  await p.screenshot({ path: join(out, 'failure.png') }).catch(() => {})
  throw error
} finally {
  writeFileSync(join(out, 'browser.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
