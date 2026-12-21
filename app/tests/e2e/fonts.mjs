import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { preview } from 'vite'

const full = readFileSync('templates/story/assets/ko.ttf')
const license = readFileSync('templates/story/licenses/NotoSansKR.txt')
const site = unzipSync(readFileSync('full-in-love-static.zip'))
const copies = Object.keys(site).filter((path) => full.equals(site[path]))
assert.deepEqual(copies, ['templates/story/assets/ko.ttf'])
assert.ok(license.equals(site['templates/story/licenses/NotoSansKR.txt']))
assert.ok(site['licenses/NotoSansMath.txt'])

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  page.setDefaultTimeout(12000)
  const requests = new Set()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname.slice(1)
    if (/\.(woff2|ttf)$/.test(path)) requests.add(path)
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  async function checkFonts() {
    const failures = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family)
    })
    assert.deepEqual(failures, [])
    console.log([...requests].map((path) => [path, site[path]?.length]))
  }
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/')
  await page.getByRole('heading', { name: '나만의 게임 만들기' }).waitFor()
  await checkFonts()
  assert.equal(requests.size, 1)
  const [ui] = requests
  assert.match(ui, /^assets\/ui-ko-.*\.woff2$/)
  assert.ok(site[ui].length < 250000)
  await click('중등수학')
  await page.locator('.mathGrades button').last().click()
  await page.locator('.mathUnits button').first().click()
  await page.locator('.mathFormula').getByText(/√/).first().waitFor()
  await checkFonts()
  assert.equal(requests.size, 2)
  assert.match([...requests][1], /^assets\/math-symbols-.*\.woff2$/)
  // Verify actual glyph selection including an uncommon syllable outside the UI subset.
  const client = await page.context().newCDPSession(page)
  await client.send('DOM.enable')
  await client.send('CSS.enable')
  const { root } = await client.send('DOM.getDocument')
  async function rendered(text) {
    await page.evaluate(async (sample) => {
      const probe = document.getElementById('font-probe') ?? document.createElement('span')
      probe.id = 'font-probe'
      probe.textContent = sample
      document.body.append(probe)
      probe.getBoundingClientRect()
      await document.fonts.ready
    }, text)
    const { nodeId } = await client.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: '#font-probe',
    })
    const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId })
    console.log(text.length > 10 ? text.length + ' syllables' : text, fonts)
    return fonts
  }
  const syllables = new Set()
  for (const [path, bytes] of Object.entries(site)) {
    if (!path.startsWith('assets/') || !path.endsWith('.js')) continue
    for (const char of new TextDecoder().decode(bytes).match(/[가-힣]/g) ?? []) syllables.add(char)
  }
  assert.ok(syllables.has('중'))
  assert.ok(
    (await rendered([...syllables].join(''))).some((f) => f.isCustomFont && f.glyphCount === syllables.size),
  )
  assert.ok((await rendered('√≈≤−')).some((f) => f.isCustomFont && f.glyphCount === 4))
  assert.ok((await rendered('힣')).some((f) => !f.isCustomFont && f.glyphCount === 1))
  assert.equal(requests.size, 2)
  await click('프로젝트')
  await click('빈 프로젝트')
  await click('안내 닫기')
  await click('레시피')
  await click('대화 분기 예제 열기')
  await page.locator('.exampleBar').waitFor()
  await page.locator('#run').click()
  await page.locator('.workspace[data-state=Running]').waitFor()
  await page.locator('#stop').click()
  await page.locator('.workspace[data-state=Idle]').waitFor()
  await click('예제 내보내기')
  const download = page.waitForEvent('download')
  await click('실행용 .love')
  const game = unzipSync(readFileSync(await (await download).path()))
  assert.ok(full.equals(game['assets/ko.ttf']))
  assert.ok(license.equals(game['licenses/NotoSansKR.txt']))
  assert.deepEqual(
    [...requests].filter((path) => path.endsWith('.ttf')),
    copies,
  )
  assert.deepEqual(errors, [])
  console.log('PASS UI, math, system fallback, single game font, dialogue and .love export')
} finally {
  await browser?.close()
  await server.close()
}
