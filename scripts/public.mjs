// Explicit target only. Two synthetic visitors leave their temporary room at the end.
import { chromium, webkit, firefox } from 'playwright-core'
import assert from 'node:assert/strict'
const base = new URL(process.argv[2]).origin
const response = await fetch(base)
assert.equal(response.status, 200)
assert.match(response.headers.get('content-security-policy'), /object-src 'none'/)
const html = await response.text()
const bundle = html.match(/src="(\/assets\/[^"]+\.js)"/)[1]
const js = await fetch(base + bundle, { method: 'HEAD' })
assert.match(js.headers.get('cache-control'), /immutable/)
assert.equal((await (await fetch(base + '/healthz')).text()).trim(), 'ok')
console.log('Public HTTP and cache headers passed', base, bundle)
for (const engine of [chromium, webkit, firefox]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: process.env.CHROME_CHANNEL || 'chrome' } : {},
  )
  const errors = []
  try {
    async function visitor(touch) {
      const page = await browser.newPage({
        viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 760 },
        reducedMotion: 'reduce',
        hasTouch: touch,
        isMobile: touch,
      })
      page.setDefaultTimeout(45000)
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
      })
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 175))
      })
      await page.goto(base, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('.enter:enabled')
      console.log(
        engine.name(),
        touch ? 'touch' : 'desktop',
        'entry ready ms',
        Math.round(await page.evaluate(() => performance.now())),
      )
      await page.click('.enter')
      await page.keyboard.down('w')
      await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 0)
      await page.keyboard.up('w')
      return page
    }
    const page = await visitor(false)
    if (engine === chromium) {
      const second = await visitor(true)
      await page.click('#friends')
      await page.click('#create')
      await page.waitForSelector('#online')
      await second.tap('#friends')
      await second.fill('#code', await page.innerText('#invite'))
      await second.tap('#join')
      await second.waitForSelector('#online')
      await page.waitForFunction(() => document.querySelector('#memberCount').textContent === '2')
      await second.tap('#leave')
      await page.waitForFunction(() => document.querySelector('#memberCount').textContent === '1')
      await page.click('#leave')
      await page.click('#close')
      await second.close()
      console.log('Room created, joined on touch and left')
    }
    await page.click('#mini')
    await page.fill('#search', 'RC')
    await page.selectOption('[aria-label="Entrance for Resource Centre"]', { label: 'East' })
    await page.click('[aria-label="Walk to Resource Centre"]')
    await page.waitForFunction(() =>
      document.querySelector('#directions small').textContent.includes(' m'),
    )
    await page.click('#mini')
    await page.click('[aria-label="Enter Resource Centre"]')
    await page.waitForSelector('body.indoors')
    await page.click('#mini')
    await page.fill('#search', 'KK Cafe')
    await page.locator('#places div:visible button:first-child').first().click()
    await page.click('#door', { delay: 260 })
    await page.waitForSelector('#conversation:visible')
    assert.match(await page.textContent('dialog h2'), /KK/i)
    await page.click('#close')
    await page.click('#home')
    await page.waitForSelector('#welcome')
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'public walk, routing, interior, café and home passed')
  } catch (e) {
    console.error(errors.slice(0, 5))
    throw e
  } finally {
    await browser.close()
  }
}
