import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { platform, release, arch } from 'node:os'
import { chromium, firefox } from 'playwright'
import { unzipSync } from 'fflate'
import { backup, restore } from '../../src/archive/backup.ts'
import { game } from '../../src/build/game.ts'
import {
  cases,
  editorOutputs,
  frameColors,
  hashFiles,
  heroColor,
  inspectEditorOutputs,
  negativeCatalogTrials,
  negativeRecipeTrials,
  recipeCase,
  sha256,
  withCatalogFiles,
} from '../fixtures/m5-recipes.mjs'

const engine = process.env.M5_BROWSER ?? 'chrome'
assert.ok(['chrome', 'firefox'].includes(engine), engine)
const out = process.env.M5_RESULTS ?? 'test-output/m5-recipes-' + engine
const url = process.env.EDITOR_URL || 'http://localhost:4174/'
const runnerUrl = new URL('runner/', url).href
const localCatalog = new URL('../../catalog/', import.meta.url)
const servedCatalog = new URL('catalog/', url)
const display = { width: 1420, height: 960 }
const beganAt = new Date()
mkdirSync(out, { recursive: true })
const save = (name, data) => writeFileSync(join(out, name), data)
async function readServedCatalog(file) {
  const response = await fetch(new URL(file.href.slice(localCatalog.href.length), servedCatalog))
  if (!response.ok) throw Error(response.status + ' ' + response.url)
  return new Uint8Array(await response.arrayBuffer())
}
const browser = await (engine === 'firefox' ? firefox.launch() : chromium.launch({ channel: 'chrome' }))
const page = await browser.newPage({ viewport: display })
const report = {
  engine,
  version: browser.version(),
  platform: [platform(), release(), arch()],
  node: process.version,
  url,
  runnerUrl,
  display,
  beganAt: beganAt.toISOString(),
  checks: {},
  trials: [],
  errors: [],
}
let current
page.setDefaultTimeout(12000)
page.on('pageerror', (error) => report.errors.push(String(error)))
await page.addInitScript(() => {
  const NativeWorker = window.Worker
  window.Worker = class extends NativeWorker {
    constructor(url, ...args) {
      super(url, ...args)
      this.recipeWorkerURL = String(url)
    }

    postMessage(cmd, ...args) {
      if (cmd.type === 'Start') {
        const { projectId, runId, revision, width, height, files } = cmd
        window.recipeStart = {
          projectId,
          runId,
          revision,
          width,
          height,
          files,
          workerURL: this.recipeWorkerURL,
        }
      }
      super.postMessage(cmd, ...args)
    }
  }
  window.recipeAudio = []
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (when, offset) {
    window.recipeAudio.push({
      when,
      offset,
      sampleRate: this.buffer.sampleRate,
      samples: this.buffer.length,
      loop: this.loop,
    })
    return start.call(this, when, offset)
  }
})

const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
const click = (name, scope) => button(name, scope).click()
const field = (name, scope = page) => scope.getByLabel(name, { exact: true })
const dialog = page.locator('dialog')
const editor = page.locator('.cm-content')
const studio = page.locator('.effectStudio')
const ready = () => studio.getByText('생성 완료', { exact: true }).waitFor()
const state = (name) => page.locator('[data-state=' + name + ']').waitFor()
const code = () => editor.evaluate((el) => el.cmTile.root.view.state.doc.toString())
const revision = () => page.locator('.workspace').getAttribute('data-revision').then(Number)
const projectId = () => page.locator('.workspace').getAttribute('data-project')
const rows = page.locator('.rows')

async function changeField(name, value, scope = page) {
  const input = field(name, scope)
  await input.fill(String(value))
  await input.press('Enter')
}
async function write(text) {
  await editor.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(text)
  assert.equal(await code(), text)
}
async function download(label) {
  await click('내보내기')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    dialog
      .locator('.choice')
      .filter({ hasText: new RegExp('^' + label) })
      .click(),
  ])
  return readFileSync(await file.path())
}
async function loadBackup(bytes, name) {
  await page.goto(url)
  await page.locator('input[type=file]').setInputFiles({
    name,
    mimeType: 'application/zip',
    buffer: Buffer.from(bytes),
  })
  await state('Idle')
}
async function start() {
  await clickRun()
  await state('Running')
}
async function clickRun() {
  await page.locator('#run').click()
}
async function stop() {
  await page.locator('#stop').click()
  await state('Idle')
}
async function runnerStart() {
  await page.waitForFunction(() =>
    [...document.querySelectorAll('iframe')].some((f) => f.src.includes('/runner/')),
  )
  const runner = page.frames().find((frame) => frame.url().startsWith(runnerUrl))
  assert.ok(runner, runnerUrl)
  await runner.waitForFunction(() => window.recipeStart?.files)
  return runner.evaluate(async () => {
    const { files, ...id } = window.recipeStart
    const hashes = {}
    for (const [path, bytes] of Object.entries(files)) {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
      hashes[path] = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
    }
    return { ...id, hashes }
  })
}

async function createArt(animation, path) {
  await click(animation ? '+ 애니메이션' : '+ 픽셀')
  await field('출력 경로', dialog).fill(path)
  await click(animation ? '애니메이션 만들기' : '픽셀 만들기', dialog)
  await field('픽셀 캔버스').waitFor()
}
async function paint(color) {
  await field('그림 색').fill(
    '#' +
      color
        .slice(0, 3)
        .map((n) => n.toString(16).padStart(2, '0'))
        .join(''),
  )
  await field('A').fill(String(color[3]))
  await field('픽셀 캔버스').click({ position: { x: 4, y: 4 } })
}
async function createEffect(label, path, preset) {
  await click('+ ' + label)
  if (preset) await field('프리셋', dialog).selectOption(preset)
  await field('출력 경로', dialog).fill(path)
  await click(label + ' 만들기', dialog)
  await ready()
}

async function makeSource() {
  await page.goto(url)
  report.editorModule = await page
    .locator('script[type=module][src]:not([src="/@vite/client"])')
    .getAttribute('src')
  await click('빈 프로젝트')
  await state('Idle')
  await click('에셋')
  await createArt(false, editorOutputs['assets/hero.png'])
  await paint(heroColor)
  await createArt(true, editorOutputs['assets/walk.png'])
  const initially = [frameColors[0], frameColors[2], frameColors[1], frameColors[3]]
  await paint(initially[0])
  for (const color of initially.slice(1)) {
    await click('추가', page.locator('.studio'))
    await paint(color)
  }
  await click('프레임 3')
  await click('앞으로')
  assert.equal(await button('프레임 2').getAttribute('aria-pressed'), 'true')
  await changeField('FPS', 4)

  await createEffect('효과', editorOutputs['assets/particle.png'])
  await changeField('개수', 24, studio)
  await ready()
  await createEffect('효과음', editorOutputs['assets/tone.wav'], 'coin')
  await field('파형', studio).selectOption('triangle')
  await changeField('음높이 (Hz)', 660, studio)
  await changeField('길이 (초)', 0.12, studio)
  await ready()
  await createEffect('효과음', editorOutputs['assets/chime.wav'], 'click')
  await field('파형', studio).selectOption('triangle')
  await changeField('음높이 (Hz)', 1440, studio)
  await changeField('길이 (초)', 0.08, studio)
  await ready()
  await createEffect('음악', editorOutputs['assets/walk.wav'], 'music')
  assert.equal(await field('샘플레이트 (Hz)', studio).inputValue(), '48000')
  assert.equal(await field('BPM', studio).inputValue(), '120')
  assert.equal(await field('반복 시작 (박)', studio).inputValue(), '0')
  assert.equal(await field('반복 끝 (박)', studio).inputValue(), '4')
  for (const [midi, step] of [
    [60, 0],
    [64, 4],
    [67, 8],
    [71, 12],
  ]) {
    const note = studio.locator('[data-midi="' + midi + '"][data-step="' + step + '"]')
    await note.click()
    assert.equal(await note.getAttribute('aria-pressed'), 'true')
  }
  await ready()
  await page.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
  save('editor-music.png', await page.screenshot())
  await start()
  const started = await runnerStart()
  const sourceArchive = await download('편집용 백업 ZIP')
  const gameArchive = await download('프로젝트 ZIP')
  await stop()
  save('recipe-source.backup.zip', sourceArchive)
  save('recipe-source.zip', gameArchive)
  const source = await restore(new Uint8Array(sourceArchive))
  const files = await game(source)
  const manifest = JSON.parse(Buffer.from(unzipSync(sourceArchive)['.fullinlove/project.json']).toString())
  assert.equal(manifest.projectId, started.projectId)
  assert.notEqual(source.projectId, started.projectId)
  assert.equal(source.revision, started.revision)
  assert.deepEqual(hashFiles(unzipSync(gameArchive)), started.hashes)
  assert.deepEqual(hashFiles(files), started.hashes)
  report.checks.editorOutputs = {
    ...started,
    restoredSourceProjectId: source.projectId,
    ...inspectEditorOutputs(source, files),
    archiveSha256: sha256(sourceArchive),
  }
  console.log('PASS editor → generated PNG/PCM → run, ZIP and backup')
  return { source, sourceHashes: started.hashes }
}

function auditBrowserAudio({ modified, recipe }, starts) {
  assert.ok(starts.every((start) => start.sampleRate === 48000))
  if (recipe.id === 'R08') {
    const samples = modified ? 3840 : 5760
    assert.deepEqual(
      starts.map(({ offset, samples }) => ({ offset, samples })),
      [
        { offset: 0, samples },
        { offset: 0, samples },
      ],
    )
  } else {
    const scheduledSamples = starts.reduce((sum, start) => sum + start.samples, 0)
    if (modified) assert.equal(scheduledSamples, 96000)
    else assert.ok(scheduledSamples > 96000)
  }
}

async function checkRecipeApplication(sourceHashes) {
  const tab = (name) => click(name, page.locator('.tabs'))
  await tab('main.lua')
  const original = await code()
  await click('레시피')
  await click('걷기 애니메이션 예제 열기')
  await page.locator('.exampleBar').waitFor()
  await field('예제 변형').selectOption('package')
  await page.waitForFunction(() =>
    document
      .querySelector('.cm-content')
      ?.cmTile.root.view.state.doc.toString()
      .includes('require("libs.anim8")'),
  )
  const packaged = await code()
  await write(packaged.replace('fps = 4', 'fps = 8'))
  await click('내 프로젝트에서 사용')
  await click('패키지 추가', dialog)
  await click('설치 검토', dialog)
  await click('패키지 추가 확정', dialog)
  await dialog.getByRole('status').filter({ hasText: '추가됨' }).waitFor()
  await click('닫기', dialog)
  if (await button('예제로 돌아가기').isVisible()) await click('예제로 돌아가기')

  async function review() {
    await click('내 프로젝트에서 사용')
    await dialog.locator('.resourceRow select').selectOption({ label: editorOutputs['assets/walk.png'] })
    await click('변경 검토', dialog)
    await button('코드 적용', dialog).waitFor({ state: 'visible' })
  }
  await review()
  const before = await revision()
  await click('예제로 돌아가기', dialog)
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await revision(), before)
  await review()
  await click('코드 적용', dialog)
  const applied = await code()
  assert.match(applied, /local fps = 8/)
  assert.match(applied, /require\("libs\.anim8"\)/)
  assert.match(applied, /assets\/m5-sheet\.png/)
  assert.match(applied, /recipeR05\.draw\(\)/)
  await start()
  const appliedRun = await runnerStart()
  assert.equal(appliedRun.hashes['main.lua'], sha256(applied))
  assert.equal(
    appliedRun.hashes[editorOutputs['assets/walk.png']],
    sourceHashes[editorOutputs['assets/walk.png']],
  )
  await stop()
  await click('실행 취소', page.locator('.editing'))
  assert.equal(await code(), original)
  const undone = unzipSync(await download('편집용 백업 ZIP'))
  assert.equal(sha256(undone['main.lua']), sha256(original))
  assert.equal(
    sha256(undone[editorOutputs['assets/walk.png']]),
    appliedRun.hashes[editorOutputs['assets/walk.png']],
  )
  for (const path of ['libs/anim8.lua', 'licenses/anim8.txt'])
    assert.equal(sha256(undone[path]), appliedRun.hashes[path])
  assert.match(
    Buffer.from(undone['.fullinlove/packages.lock.json']).toString(),
    /539cc26fee6517a37448ee70ee830e56921137be/,
  )
  await click('다시 적용', page.locator('.editing'))
  assert.equal(await code(), applied)
  report.checks.applyUndo = {
    before,
    applied: appliedRun,
    undoLuaSha256: sha256(original),
    redoLuaSha256: sha256(applied),
  }
  console.log('PASS anim8 install, edited-sheet selection, review cancel, apply, run, undo and redo')
}

try {
  current = 'editor source'
  const { source, sourceHashes } = await makeSource()
  current = 'web apply and undo'
  await checkRecipeApplication(sourceHashes)
  current = 'negative catalog'
  report.checks.catalogFailures = await negativeCatalogTrials()
  await withCatalogFiles(async () => {
    current = 'negative bindings'
    report.checks.bindingFailures = await negativeRecipeTrials(source, sourceHashes)
    const sourceBefore = structuredClone(source)
    for (const spec of cases()) {
      current = spec.name
      const { instrumented, files, settings, bindings, locked, hashes, uninstrumentedLuaSha256, marker } =
        await recipeCase(spec, source, sourceHashes)
      const archive = await backup(instrumented)
      await loadBackup(archive, spec.name + '.backup.zip')
      const restoredProjectId = await projectId()
      assert.notEqual(restoredProjectId, instrumented.projectId)
      assert.equal(await revision(), instrumented.revision)
      const example = { name: spec.name, settings, bindings, locked, hashes, uninstrumentedLuaSha256 }
      report.trials.push(example)
      await clickRun()
      await rows.getByText(marker, { exact: true }).waitFor()
      await state('Running')
      example.started = await runnerStart()
      assert.deepEqual(example.started.hashes, hashFiles(files))
      assert.equal(example.started.projectId, restoredProjectId)
      assert.equal(example.started.revision, instrumented.revision)
      example.log = await rows.innerText()
      assert.doesNotMatch(example.log, /stack traceback:|(?:^|\n)Error:/)
      if (spec.recipe.id === 'R08' || spec.recipe.id === 'R09') {
        example.audio = await page.evaluate(() => window.recipeAudio)
        assert.ok(example.audio.length > 0, example.log)
        if (spec.phase === 'editor') auditBrowserAudio(spec, example.audio)
      }
      await stop()
      console.log('PASS', spec.name)
    }
    assert.deepEqual(source, sourceBefore)
  }, readServedCatalog)
  assert.deepEqual(report.errors, [])
} catch (error) {
  report.failure = {
    check: current,
    error: String(error),
    console: await rows.innerText({ timeout: 1200 }).catch(() => ''),
    traces: await rows
      .locator('details pre')
      .allTextContents()
      .catch(() => []),
    page: (
      await page
        .locator('body')
        .innerText()
        .catch(() => '')
    ).slice(-2800),
  }
  await page.screenshot({ path: join(out, 'failure.png') }).catch(() => {})
  console.error(report.failure)
  throw error
} finally {
  report.elapsedMs = Date.now() - beganAt.getTime()
  save('browser.json', JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
