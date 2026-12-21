// Time-based browser stability probe. Record frame intervals without
// adding probes to the client bundle or attributing desktop results to phones.
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const server = spawn(process.execPath, ['server/start.js'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  const [line] = await once(server.stdout, 'data')
  const base = 'http://127.0.0.1:' + String(line).trim().split(' ').at(-1)
  browser = await chromium.launch(
    process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : { channel: 'chrome' },
  )
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('crash', () => errors.push('renderer crash'))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await p.goto(base)
  await p.click('.enter')
  await p.click('#settings')
  await p.selectOption('#lighting', 'day')
  await p.selectOption('#quality', 'high')
  await p.click('#close')
  await p.evaluate(() => {
    window.lost = 0
    document.querySelector('#world').addEventListener('webglcontextlost', () => window.lost++)
  })
  const start = Date.now()
  const duration = Number(process.env.SOAK_SECONDS || 120) * 1000
  let rounds = 0
  const intervals = []
  do {
    for (const name of ['Resource Centre', 'Main Gate', 'Lab Building', 'Food Court']) {
      await p.click('#mini')
      const inside = name === 'Resource Centre' || name === 'Lab Building'
      if (inside) await p.click('[aria-label="Enter ' + name + '"]')
      else await p.locator('#places button:first-child').filter({ hasText: name }).first().click()
      await p.waitForFunction(
        (expected) => document.body.classList.contains('indoors') === expected,
        inside,
      )
      await p.keyboard.down('a')
      const frames = await p.evaluate(
        () =>
          new Promise((resolve) => {
            const samples = []
            let last
            function frame(now) {
              if (last && now > last) samples.push(now - last)
              last = now
              if (samples.length >= 45) resolve(samples)
              else requestAnimationFrame(frame)
            }
            requestAnimationFrame(frame)
          }),
      )
      await p.keyboard.up('a')
      intervals.push(...frames)
      assert.equal(await p.evaluate(() => window.lost), 0)
      assert.deepEqual(errors, [])
    }
    rounds++
  } while (Date.now() - start < duration)
  intervals.sort((a, b) => a - b)
  console.log(browser.version(), {
    rounds,
    seconds: Math.round((Date.now() - start) / 1000),
    samples: intervals.length,
    medianMs: intervals[Math.floor(intervals.length * 0.5)],
    p95Ms: intervals[Math.floor(intervals.length * 0.95)],
    errors,
  })
} finally {
  await browser?.close()
  server.kill()
}
