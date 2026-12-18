import { firefox } from 'playwright'
import assert from 'node:assert/strict'
const url = 'http://localhost:4174/'
const dir = (process.env.M3_RESULTS ?? 'test-output/m3') + '/'
const transfer = await firefox.launch()
try {
  const second = await transfer.newPage({ viewport: { width: 1360, height: 870 } })
  second.on('pageerror', console.error)
  second.on('console', (msg) => console.log(msg.text()))
  second.setDefaultTimeout(8000)
  await second.goto(url)
  await second.locator('input[type=file]').setInputFiles(dir + 'walk.backup.zip')
  await second.getByRole('button', { name: '에셋', exact: true }).click()
  await second.locator('.assetLink').first().click()
  assert.equal(await second.getByLabel('FPS').inputValue(), '4')
  await second.getByRole('button', { name: '복제', exact: true }).click()
  assert.equal(await second.locator('.timeline button').count(), 6)
  await second.locator('.assetNav').getByText('장면 배치').click()
  assert.equal(await second.getByLabel('X', { exact: true }).inputValue(), '320')
  assert.equal(await second.getByLabel('에셋 배율').inputValue(), '2')
  for (const size of ['640×360', '1280×720', '1024×768', '3440×1440', '360×800']) {
    await second.getByLabel('출력 크기').selectOption(size)
    await second.locator('#run').click()
    await second
      .locator('[data-state=Running]')
      .waitFor({ timeout: 6000 })
      .catch(async (e) => {
        console.log(await second.locator('body').innerText())
        throw e
      })
    const logs = await second.locator('.rows').innerText()
    assert.ok(logs.includes('출력\t' + size.replace('×', '\t')))
    await second.locator('#stop').click()
    await second.locator('[data-state=Idle]').waitFor()
    console.log('PASS', size)
  }
  console.log('PASS Firefox 복원·재편집·재실행', transfer.version())
} finally {
  await transfer.close()
}
