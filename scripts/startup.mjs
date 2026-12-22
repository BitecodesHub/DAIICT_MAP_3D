// Reproducible cold-load comparison. Keep wall time informational across machines.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'

const server = spawn(process.execPath, ['server/start.js'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  const [line] = await once(server.stdout, 'data')
  const base = 'http://127.0.0.1:' + String(line).trim().split(' ').at(-1)
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const session = await page.context().newCDPSession(page)
  await session.send('Network.enable')
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 85,
    downloadThroughput: 1250000,
    uploadThroughput: 625000,
    connectionType: 'cellular4g',
  })
  const elapsed = () => page.evaluate(() => Math.round(performance.now()))
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.enter:enabled')
  const readyMs = await elapsed()
  await page.click('.enter')
  await page.waitForFunction(() => document.querySelector('#place').textContent.includes('Main Gate'))
  const gateMs = await elapsed()
  await page.waitForLoadState('networkidle', { timeout: 60000 })
  const resources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((r) => ({
      path: new URL(r.name).pathname,
      bytes: r.transferSize,
      start: r.startTime,
    })),
  )
  for (const file of ['carlos.glb', 'priya.glb', 'motion.bin']) {
    const requests = resources.filter((r) => r.path.endsWith('/people/' + file) && r.bytes > 0)
    assert.equal(requests.length, 1, file + ' must transfer exactly once')
    assert.match(requests[0].path, /^\/assets\/campus-[a-f0-9]{16}\/people\//)
    assert.ok(requests[0].start < readyMs, file + ' was not preloaded')
  }
  const KiB = Math.round(resources.reduce((n, r) => n + r.bytes, 0) / 1024)
  console.log({ readyMs, gateMs, networkIdleMs: await elapsed(), KiB })
  assert.deepEqual(errors, [])
  assert.ok(KiB < 20 * 1024, 'Exceeded 20 MiB on the mobile gate route')

  // Revisit by navigation, without a hard refresh that bypasses the HTTP cache.
  await page.goto('about:blank')
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.enter:enabled')
  const repeatReadyMs = await elapsed()
  await page.click('.enter')
  await page.waitForFunction(() => document.querySelector('#place').textContent.includes('Main Gate'))
  const repeatGateMs = await elapsed()
  await page.waitForLoadState('networkidle')
  const reused = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((r) => r.name.includes('/assets/campus-'))
      .map((r) => ({ name: r.name, bytes: r.transferSize })),
  )
  for (const file of ['carlos.glb', 'priya.glb', 'motion.bin', 'gate-reference.webp', 'sky.webp']) {
    assert.ok(
      reused.some((r) => r.name.endsWith('/' + file)),
      'Expected cached ' + file,
    )
  }
  const repeatBytes = reused.reduce((total, r) => total + r.bytes, 0)
  console.log({ repeatReadyMs, repeatGateMs, repeatBytes })
  assert.equal(repeatBytes, 0, 'Versioned campus media should come from the browser cache')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.kill()
}
