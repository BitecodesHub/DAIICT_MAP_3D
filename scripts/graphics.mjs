import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

// Run against a local server or the public deployment.
const base = process.argv[2] || 'http://127.0.0.1:5173'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  async function enter() {
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.enter:enabled', { timeout: 90000 })
    await page.click('.enter')
    await page.click('#settings')
  }
  const buffer = () => page.locator('#world').evaluate((c) => [c.width, c.height])
  await enter()
  assert.equal(await page.locator('#quality').isChecked(), true)
  const high = await buffer()
  await page.locator('#quality').uncheck()
  const low = await buffer()
  assert.ok(high[0] * high[1] > low[0] * low[1], { high, low })
  await enter()
  assert.equal(await page.locator('#quality').isChecked(), false)
  await page.locator('#quality').check()
  assert.deepEqual(await buffer(), high)
  await enter()
  assert.equal(await page.locator('#quality').isChecked(), true)
  assert.deepEqual(errors, [])
  console.log('Graphics default, toggle, drawing buffers and persistence passed', { high, low })
  await context.close()
} finally {
  await browser.close()
}
