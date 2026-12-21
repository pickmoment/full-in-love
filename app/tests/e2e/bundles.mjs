import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Run against the packaged module graph. Dev-server module names and requests differ.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  page.setDefaultTimeout(10000)
  const fetched = []
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('request', (request) => {
    const match = new URL(request.url()).pathname.match(/\/assets\/(.+)-[\w-]{8}\.js$/)
    if (match) fetched.push(match[1])
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const deferred = (...names) => {
    for (const name of names)
      assert.ok(!fetched.includes(name), name + ' loaded early: ' + fetched.join(', '))
  }
  const loaded = (name) => assert.ok(fetched.includes(name), name + ' missing: ' + fetched.join(', '))
  const courses = [
    'course',
    'course-preview',
    'mission-course',
    'project',
    'genre-course',
    'genre-project',
    'advanced',
    'academy',
    'asset-course',
    'asset-labs',
  ]
  const editors = [
    'asset-library',
    'music-editor',
    'sound-editor',
    'vfx-editor',
    'world',
    'side-editor',
    'kit-studio',
    'studio',
  ]
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  await page.locator('.recentList .empty').waitFor()
  loaded('index')
  deferred('roadmap', 'workspace', 'codemirror', 'backup', 'model', ...courses, ...editors)
  console.log('Home JS', fetched.join(', '))
  await click('게임 제작 과정')
  await page.locator('[data-course="basics"]').waitFor()
  loaded('roadmap')
  deferred('workspace', 'codemirror', 'model', ...courses, ...editors)
  await click('프로젝트')
  await click('빈 프로젝트')
  await page.locator('.cm-content').waitFor()
  await click('안내 닫기')
  loaded('workspace')
  loaded('codemirror')
  deferred('backup', ...courses, ...editors)
  await click('에셋')
  await click('+ 음악')
  await click('음악 만들기')
  await page.locator('.musicStudio').waitFor()
  loaded('music-editor')
  deferred('sound-editor', 'world', 'side-editor', 'vfx-editor', 'backup', ...courses)
  await click('새 에셋 만들기')
  await click('월드맵')
  await page.locator('dialog button.primary').click()
  await page.locator('.worldEditor').waitFor()
  loaded('asset-library')
  loaded('world')
  deferred('side-editor', 'sound-editor', 'vfx-editor', 'backup', ...courses)
  await page.locator('.tabs button').filter({ hasText: '음악' }).first().click()
  await page.locator('.musicStudio').waitFor()
  assert.equal(fetched.filter((name) => name === 'music-editor').length, 1)
  await click('내보내기')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /편집용 백업 ZIP/ }).click()
  assert.equal(await (await download).failure(), null)
  loaded('backup')
  await click('프로젝트 목록')
  await click('게임 제작 과정')
  await click('기본기 시작')
  await page.locator('.tree.course').waitFor()
  loaded('course')
  deferred(
    'mission-course',
    'genre-course',
    'genre-project',
    'advanced',
    'academy',
    'asset-course',
    'asset-labs',
    'project',
  )
  assert.deepEqual(errors, [])
  console.log('PASS roadmap, workspace, editor isolation, module reuse and export')
} finally {
  await browser?.close()
  await server.close()
}
