// Production-only tests. No flags that disable browser security or the site's CSP.
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import * as pw from 'playwright-core'
import axe from 'axe-core'
import { layouts } from './layouts.mjs'

const server = spawn(process.execPath, ['server/start.js'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const failures = []
try {
  const [line] = await once(server.stdout, 'data')
  const base = 'http://127.0.0.1:' + String(line).trim().split(' ').at(-1)
  const check = async (path, code, options = {}) => {
    const res = await fetch(base + path, options)
    assert.equal(res.status, code, path)
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    assert.match(res.headers.get('content-security-policy'), /object-src 'none'/)
    return res
  }
  await check('/healthz', 200)
  await check('/healthz', 405, { method: 'POST' })
  await check('/missing.js', 404)
  await check('/src/main.js', 404)
  const bytes = await readFile('dist/people/motion.bin')
  for (const [accept, encoding] of [
    ['br', 'br'],
    ['gzip', 'gzip'],
    ['br;q=0, gzip;q=0', null],
  ]) {
    const res = await check('/people/motion.bin', 200, { headers: { 'accept-encoding': accept } })
    assert.equal(res.headers.get('content-encoding'), encoding)
    assert.ok(isDeepStrictEqual(Buffer.from(await res.arrayBuffer()), bytes))
  }
  const part = await check('/people/motion.bin', 206, { headers: { Range: 'bytes=20-49' } })
  assert.equal(part.headers.get('content-range'), 'bytes 20-49/' + bytes.length)
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), bytes.subarray(20, 50))
  const full = await check('/people/motion.bin', 200, {
    headers: { Range: 'bytes=100-', 'If-Range': '"previous-release"' },
  })
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), bytes)
  const home = await check('/', 200)
  assert.match(home.headers.get('cache-control'), /no-cache/)
  const script = (await home.text()).match(/src="(\/assets\/[^"]+\.js)"/)[1]
  const js = await check(script, 200, { method: 'HEAD' })
  assert.match(js.headers.get('cache-control'), /immutable/)
  await check(script, 304, { method: 'HEAD', headers: { 'If-None-Match': js.headers.get('etag') } })
  console.log('HTTP methods, caching, compression and headers passed')
  for (const engine of ['chromium', 'webkit', 'firefox']) {
    let browser
    try {
      browser = await pw[engine].launch(
        engine === 'chromium' ? { channel: process.env.CHROME_CHANNEL || 'chrome' } : {},
      )
      const page = await browser.newPage({
        viewport: { width: 1280, height: 760 },
        reducedMotion: 'reduce',
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 250))
      })
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
      })
      const a11y = async (state) => {
        if (engine !== 'chromium') return
        const violations = await page.evaluate(async () =>
          (await window.axe.run()).violations.map((v) => [
            v.id,
            v.nodes.slice(0, 4).map((n) => n.target),
          ]),
        )
        if (violations.length) failures.push([state, violations])
      }
      await page.goto(base)
      await page.waitForSelector('.enter:enabled')
      console.log(
        engine,
        browser.version(),
        'ready (ms)',
        Math.round(await page.evaluate(() => performance.now())),
      )
      if (engine === 'chromium') await page.evaluate(axe.source)
      await a11y('home')
      await page.click('#custom')
      await a11y('profile')
      await page.click('#entry [type=submit]')
      await page.click('#settings')
      assert.ok(await page.isChecked('#calm'))
      await page.selectOption('#lighting', 'sunset')
      await page.selectOption('#quality', 'medium')
      await a11y('settings')
      await page.click('#close')
      await page.keyboard.down('w')
      await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 0)
      await page.keyboard.up('w')
      await page.keyboard.press('f')
      assert.equal(await page.getAttribute('#perspective', 'aria-pressed'), 'true')
      await a11y('outdoors')
      await page.click('#friends')
      await a11y('multiplayer')
      await page.click('#create')
      await page.waitForSelector('#online')
      await page.click('#leave')
      await page.click('#close')
      await page.click('#mini')
      await a11y('atlas')
      await page.fill('#search', 'well')
      assert.equal(await page.locator('#mapNotes a:visible').count(), 2)
      await page.fill('#search', 'well west')
      assert.equal(await page.locator('#mapNotes a:visible').count(), 1)
      await page.fill('#search', 'Lab Building')
      await page.selectOption('[aria-label="Entrance for Lab Building"]', { label: 'Southeast' })
      assert.equal(await page.textContent('#places .approach small:visible'), 'Mapped entrance')
      await page.fill('#search', 'RC')
      await page.selectOption('[aria-label="Entrance for Resource Centre"]', { label: 'East' })
      assert.equal(await page.textContent('#places .approach small:visible'), 'Estimated entrance')
      await page.click('[aria-label="Walk to Resource Centre"]')
      await page.waitForFunction(() =>
        document.querySelector('#directions small').textContent.includes(' m'),
      )
      await page.click('#mini')
      assert.equal(await page.inputValue('[aria-label="Entrance for Resource Centre"]'), 'East')
      await page.click('[aria-label="Enter Resource Centre"]')
      await page.waitForSelector('body.indoors')
      await page.waitForFunction(() =>
        document.querySelector('#location').textContent.includes('Corridor'),
      )
      await a11y('indoors')
      await page.click('#home')
      await page.click('.enter')
      await page.click('#mini')
      await page.fill('#search', 'KK cafe')
      await page.locator('#places div:visible button:first-child').first().click()
      // Hold through at least two HUD refreshes, as with a physical tap.
      await page.click('#door', { delay: 260 })
      await page.waitForSelector('#conversation:visible')
      assert.match(await page.textContent('dialog h2'), /KK/i)
      await a11y('counter')
      await page.click('#close')
      await page.click('#home')
      assert.deepEqual(errors, [])
      console.log(engine, 'journeys passed')
      await page.close()
      if (engine === 'chromium') await layouts(browser, base)
    } catch (e) {
      failures.push([engine, e.stack.slice(0, 1400)])
    } finally {
      await browser?.close()
    }
  }
  assert.deepEqual(failures, [])
  console.log('Cross-engine journeys and automated accessibility checks passed')
} finally {
  server.kill()
}
