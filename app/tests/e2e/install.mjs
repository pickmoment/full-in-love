import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Chrome disables installation in incognito contexts. Use a temporary profile.
const context = await chromium.launchPersistentContext('', {
  channel: 'chrome',
  args: ['--bypass-app-banner-engagement-checks'],
})
try {
  for (const base of ['/', '/full-in-love/']) {
    const server = await preview({ base, preview: { host: '127.0.0.1', port: 0 } })
    try {
      const url = 'http://127.0.0.1:' + server.httpServer.address().port + base
      const page = await context.newPage()
      page.setDefaultTimeout(10000)
      const client = await context.newCDPSession(page)
      await page.addInitScript(() => {
        // Wait for Chrome's own event, but don't open a system install dialog.
        window.prompts = 0
        window.addEventListener('beforeinstallprompt', (event) => {
          if (event.isTrusted) event.prompt = async () => window.prompts++
        })
      })
      await page.goto(url)
      const { manifest, errors } = await client.send('Page.getAppManifest')
      assert.deepEqual(errors, [])
      assert.equal(manifest.startUrl, url)
      assert.equal(manifest.scope, url)
      assert.equal(manifest.id, url)
      assert.equal(manifest.display, 'kStandalone')
      assert.deepEqual((await client.send('Page.getInstallabilityErrors')).installabilityErrors, [])

      const install = page.getByRole('button', { name: '앱 설치', exact: true })
      await install.waitFor()
      await page.evaluate(() => document.fonts.ready)
      for (const width of [320, 481, 800, 801, 820, 901, 1024, 1201, 1360]) {
        await page.setViewportSize({ width, height: 800 })
        assert.ok(
          await page.locator('.landingBar').evaluate((bar) => bar.scrollWidth <= bar.clientWidth),
          String(width),
        )
      }
      assert.equal(await page.evaluate(() => window.prompts), 0)
      if (base === '/') {
        await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
      } else {
        await install.click()
        assert.equal(await page.evaluate(() => window.prompts), 1)
      }
      await install.waitFor({ state: 'detached' })
      await page.close()
    } finally {
      await server.close()
    }
  }
  console.log('PASS Chrome installation at root and GitHub Pages paths')
} finally {
  await context.close()
}
