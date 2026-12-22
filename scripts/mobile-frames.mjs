import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
// Compare production bundles with the same touch viewport and CPU throttle.
// This measures WebGL submissions, not physical display presentation.
const server = spawn(process.execPath, ['server/start.js'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let b
try {
  const [line] = await once(server.stdout, 'data')
  const base = 'http://127.0.0.1:' + String(line).trim().split(' ').at(-1)
  b = await chromium.launch({ channel: 'chrome' })
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  const session = await p.context().newCDPSession(p)
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 })
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })
    window.lost = 0
    window.framesAt = []
    document.addEventListener('webglcontextlost', () => window.lost++, true)
    const orig = WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear = function (...args) {
      if (!this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)) window.framesAt.push(performance.now())
      return orig.apply(this, args)
    }
  })
  const lighting = process.env.CAMPUS_LIGHT || 'auto'
  assert.ok(['auto', 'day', 'sunset', 'night'].includes(lighting))
  await p.addInitScript((mode) => localStorage.setItem('lighting', JSON.stringify(mode)), lighting)
  console.log('Lighting', lighting)
  await p.goto(base, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('.enter:enabled')
  await p.tap('.enter')
  await p.waitForLoadState('networkidle', { timeout: 60000 })
  for (const name of ['Main Gate', 'Food Court', 'Resource Centre', 'Lotus Pond']) {
    if (name !== 'Main Gate') {
      await p.tap('#mini')
      if (name === 'Resource Centre') await p.tap('[aria-label="Enter Resource Centre"]')
      else await p.locator('#places button:first-child').filter({ hasText: name }).first().tap()
    }
    await p.waitForTimeout(1500)
    await p.keyboard.down('a')
    await p.evaluate(() => (window.framesAt = []))
    await p.waitForTimeout(4600)
    await p.keyboard.up('a')
    const frames = await p.evaluate(() => window.framesAt)
    const delta = frames
      .slice(1)
      .map((v, i) => v - frames[i])
      .sort((a, b) => a - b)
    assert.ok(frames.length > 10 && frames.at(-1) - frames[0] > 4000)
    console.log(name, {
      frames: frames.length,
      fps: Math.round(((frames.length - 1) * 1000) / (frames.at(-1) - frames[0])),
      p95Ms: Math.round(delta[Math.floor(delta.length * 0.95)]),
      worstMs: Math.round(delta.at(-1)),
    })
    assert.equal(await p.evaluate(() => window.lost), 0)
    assert.deepEqual(errors, [])
  }
} finally {
  server.kill()
  await b?.close()
}
