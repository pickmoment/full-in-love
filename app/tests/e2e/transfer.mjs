import { firefox } from 'playwright'
import { unzipSync } from 'fflate'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const input = process.env.M1_RESULTS || 'test-output'
const out = join(input, 'firefox')
mkdirSync(out, { recursive: true })
const ref = JSON.parse(readFileSync(join(input, 'hashes.json'))).web
const browser = await firefox.launch()
const p = await browser.newPage({ viewport: { width: 1360, height: 830 } })
const errors = []
p.on('pageerror', (e) => errors.push(String(e)))
p.setDefaultTimeout(8000)
try {
  await p.addInitScript(() => {
    window.Worker = class extends Worker {
      postMessage(data, ...args) {
        super.postMessage(data, ...args)
        if (data.type === 'Start')
          window.start = {
            projectId: data.projectId,
            runId: data.runId,
            revision: data.revision,
            files: data.files,
          }
      }
    }
  })
  await p.goto('http://localhost:4174/')
  await p.locator('input[type=file]').setInputFiles(join(input, 'quota.backup.zip'))
  await p.locator('[data-state=Idle]').waitFor()
  assert.match(await p.locator('.cm-content').innerText(), /speed = 430/)
  const source = readFileSync('templates/walk/main.lua', 'utf8').replace('speed = 120', 'speed = 240')
  await p.locator('.cm-content').focus()
  await p.keyboard.press('ControlOrMeta+a')
  await p.keyboard.insertText(source)
  await p.locator('#run').click()
  await p.locator('[data-state=Running]').waitFor()
  const trace = await p.locator('.rows').innerText()
  assert.match(trace, /속도 240/)
  const actual = await p
    .frames()
    .find((f) => f.url() === new URL('runner/', p.url()).href)
    .evaluate(async () => {
      const { files, ...run } = window.start
      const hashes = {}
      for (const [name, bytes] of Object.entries(files)) {
        const data = await crypto.subtle.digest('SHA-256', bytes)
        hashes[name] = Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, '0')).join('')
      }
      return { ...run, hashes }
    })
  assert.deepEqual(actual.hashes, ref)
  await p.screenshot({ path: join(out, 'restored.png') })
  for (const [label, suffix] of [
    ['프로젝트 ZIP', 'zip'],
    ['실행용', 'love'],
  ]) {
    await p.getByRole('button', { name: '내보내기' }).click()
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      p
        .locator('dialog .choice')
        .filter({ hasText: new RegExp('^' + label) })
        .click(),
    ])
    const bytes = readFileSync(await download.path())
    const hashes = Object.fromEntries(
      Object.entries(unzipSync(bytes)).map(([path, v]) => [
        path,
        createHash('sha256').update(v).digest('hex'),
      ]),
    )
    assert.deepEqual(hashes, ref)
    writeFileSync(join(out, 'walk.' + suffix), bytes)
  }
  await p.locator('#stop').click()
  await p.locator('[data-state=Idle]').waitFor()
  await p.locator('.save').filter({ hasText: '로컬 저장됨' }).waitFor()
  await p.reload()
  await p.locator('.recentList button').first().click()
  assert.match(await p.locator('.cm-content').innerText(), /speed = 240/)
  assert.deepEqual(errors, [])
  writeFileSync(
    join(out, 'transfer.json'),
    JSON.stringify({ version: browser.version(), trace, ...actual }, null, 2) + '\n',
  )
  console.log(
    'PASS Chrome quota backup → Firefox IndexedDB → edit, run, ZIP, .love, reopen',
    browser.version(),
  )
} catch (error) {
  console.error(
    errors,
    await p
      .locator('body')
      .innerText()
      .then((t) => t.slice(-900)),
  )
  throw error
} finally {
  await browser.close()
}
