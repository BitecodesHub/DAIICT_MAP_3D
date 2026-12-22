import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { places } from '../src/ground.js'

const server = spawn(process.execPath, ['server/start.js'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  const [line] = await once(server.stdout, 'data')
  const base = 'http://127.0.0.1:' + String(line).trim().split(' ').at(-1)
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: [
      '--enable-unsafe-swiftshader',
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  })
  const errors = []
  // A browser without WebGL must show a clickable recovery action.
  const unsupported = await browser.newPage()
  unsupported.on('pageerror', (e) => errors.push(e.message))
  await unsupported.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : get.call(this, kind, ...args)
    }
  })
  await unsupported.goto(base)
  await unsupported.click('#loader button', { trial: true })
  assert.match(await unsupported.innerText('#loader'), /WebGL 2/)
  assert.equal(await unsupported.isEnabled('.enter'), false)
  await unsupported.close()

  // A temporarily missing deployment chunk recovers automatically. A
  // persistent failure must stop after one reload and offer manual retry.
  for (const persistent of [false, true]) {
    const publish = await browser.newPage()
    let visits = 0
    publish.on('request', (request) => {
      if (request.isNavigationRequest()) visits++
    })
    await publish.route('**/assets/campus-data-*.js', (route) =>
      persistent || visits === 1 ? route.fulfill({ status: 404, body: 'missing' }) : route.continue(),
    )
    await publish.goto(base, { waitUntil: 'domcontentloaded' })
    await publish.waitForSelector(persistent ? '#loader button' : '.enter:enabled', { timeout: 12000 })
    assert.equal(visits, 2)
    if (persistent) {
      await publish.unroute('**/assets/campus-data-*.js')
      await publish.click('#loader button')
      await publish.waitForSelector('.enter:enabled')
      assert.equal(visits, 3)
    }
    await publish.close()
  }
  const recovery = await browser.newPage()
  recovery.on('pageerror', (e) => errors.push(e.message))
  await recovery.route(
    '**/people/motion.json',
    (route) => route.fulfill({ status: 503, body: 'unavailable' }),
    { times: 1 },
  )
  await recovery.goto(base)
  await recovery.click('#loader button')
  await recovery.waitForSelector('.enter:enabled')
  let motionRequests = 0
  await recovery.route('**/people/motion.bin', async (route) => {
    if (++motionRequests === 1) await route.abort('connectionreset')
    else await route.continue()
  })
  await recovery.reload()
  await recovery.waitForSelector('.enter:enabled')
  assert.equal(motionRequests, 2)
  await recovery.unroute('**/people/motion.bin')
  let images = 0
  await recovery.route('**/surfaces/gate-reference.webp', async (route) => {
    if (++images <= 2) await route.abort()
    else await route.continue()
  })
  await recovery.reload()
  await recovery.click('#assetNotice')
  await recovery.waitForSelector('#assetNotice', { state: 'hidden' })
  await recovery.waitForFunction(() =>
    performance
      .getEntriesByType('resource')
      .some((r) => r.name.endsWith('/gate-reference.webp') && r.decodedBodySize > 0),
  )
  assert.equal(images, 3)
  let rigRequests = 0
  await recovery.route('**/people/hannah.glb', async (route) => {
    if (++rigRequests === 1) await route.abort()
    else await route.continue()
  })
  const rigLoaded = recovery.waitForResponse(
    (res) => res.url().endsWith('/people/hannah.glb') && res.ok(),
  )
  await recovery.click('.enter')
  await rigLoaded
  assert.equal(rigRequests, 2)
  await recovery.evaluate(() => {
    window.loss = document
      .querySelector('#world')
      .getContext('webgl2')
      .getExtension('WEBGL_lose_context')
    window.loss.loseContext()
  })
  await recovery.waitForSelector('#loader button')
  await recovery.evaluate(() => window.loss.restoreContext())
  await recovery.waitForSelector('#loader', { state: 'hidden' })
  await recovery.keyboard.down('w')
  await recovery.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 0)
  await recovery.keyboard.up('w')
  let workerLoads = 0
  await recovery.route('**/assets/directions.worker-*.js', async (route) => {
    if (++workerLoads === 1) await route.abort()
    else await route.continue()
  })
  await recovery.click('#mini')
  await recovery.click('[aria-label="Walk to Resource Centre"]')
  await recovery.waitForFunction(() =>
    document.querySelector('#directions small').textContent.includes(' m'),
  )
  assert.equal(workerLoads, 2)
  await recovery.close()

  async function player(name, mobile = false) {
    const p = await browser.newPage(
      mobile
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1280, height: 720 } },
    )
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 500))
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    if (!mobile) {
      let resume
      const delayed = new Promise((resolve) => {
        resume = resolve
      })
      await p.route('**/people/motion.json', async (route) => {
        await delayed
        await route.continue()
      })
      const requested = p.waitForRequest('**/people/motion.json')
      await p.goto(base, { waitUntil: 'domcontentloaded' })
      await requested
      assert.equal(await p.isEnabled('.enter'), false)
      assert.equal(await p.isEnabled('#entry [type="submit"]'), false)
      resume()
    } else await p.goto(base)
    await p.waitForSelector('#loader', { state: 'hidden' })
    await p.click('#custom')
    await p.fill('#name', name)
    await p.click('#entry button[type=submit]')
    await p.click('#settings')
    await p.selectOption('#lighting', 'day')
    await p.selectOption('#quality', mobile ? 'low' : 'high')
    await p.click('#close')
    return p
  }
  const a = await player('Visitor A')
  await a.click('#mini')
  await a.click('#mapIn')
  const zoomed = a.locator('#atlas canvas')
  assert.ok(await zoomed.evaluate((c) => c.classList.contains('zoomed')))
  const bounds = await zoomed.boundingBox()
  await a.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await a.mouse.down()
  await a.mouse.move(bounds.x + bounds.width * 0.6, bounds.y + bounds.height * 0.65, { steps: 4 })
  await a.mouse.up()
  assert.equal(await a.isVisible('#atlas'), true)
  await a.click('#mapFit')
  assert.equal(await a.isDisabled('#mapOut'), true)
  await a.fill('#search', 'no such place')
  assert.equal(await a.isVisible('#emptyPlaces'), true)
  for (const [abbr, expected] of [
    ['LT1', 'Lecture Theatre 1'],
    ['RC', 'Resource Centre'],
  ]) {
    await a.fill('#search', abbr)
    assert.deepEqual(await a.locator('#places div:visible button:first-child').allTextContents(), [
      expected,
    ])
  }
  await a.click('[aria-label="Walk to Resource Centre"]')
  await a.waitForFunction(() => document.querySelector('#directions small').innerText.includes(' m'))
  await a.click('#directions button')
  // The centre markers of these buildings lie outside the solid wall outlines.
  for (const name of [
    'Admin',
    'School of Law & Placement Cell',
    'House of Residence Women',
    'Main Gate · DA-IICT',
  ]) {
    const [x, z] = places.find((place) => place.name === name).point
    await a.click('#mini')
    const map = a.locator('#atlas canvas')
    const zoom = name === 'Admin' ? 1.6 : 1
    if (zoom > 1) await a.click('#mapIn')
    const rect = await map.boundingBox()
    await map.click({
      position: {
        x: rect.width * (0.5 + zoom * ((x + 390) / 480 - 0.5)),
        y: rect.height * (0.5 + zoom * ((z + 330) / 700 - 0.5)),
      },
    })
    await a.waitForFunction((name) => document.querySelector('#place').textContent === name, name, {
      timeout: 5000,
    })
    if (name.startsWith('Main Gate')) assert.equal(await a.isVisible('#door'), false)
    else await a.waitForSelector('#door[aria-label="Enter ' + name + '"]', { timeout: 5000 })
  }
  const b = await player('Visitor B', true)
  await b.evaluate(() => {
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args)
        window.roomSocket = this
      }
    }
  })
  await a.click('#friends')
  await a.click('#create')
  await a.waitForSelector('#online')
  // A late permission grant after cancellation must not start streaming.
  await a.evaluate(() => {
    const media = navigator.mediaDevices
    const original = media.getUserMedia.bind(media)
    media.getUserMedia = () =>
      new Promise((resolve) => {
        window.grant = () => {
          media.getUserMedia = original
          resolve({
            getTracks: () => [
              {
                stop: () => {
                  window.released = true
                },
              },
            ],
          })
        }
      })
  })
  await a.click('#mic')
  await a.click('#mic')
  await a.evaluate(() => window.grant())
  await a.waitForFunction(() => window.released)
  assert.equal(await a.getAttribute('#mic', 'aria-pressed'), 'false')
  await b.click('#friends')
  await b.fill('#code', await a.innerText('#invite'))
  await b.click('#join')
  await b.waitForSelector('#members li')
  await b.evaluate(() => {
    window.oldSocket = window.roomSocket
    window.roomSocket.close()
  })
  await b.waitForFunction(
    () => window.oldSocket !== window.roomSocket && !document.querySelector('#online').hidden,
  )
  assert.equal(await b.innerText('#invite'), await a.innerText('#invite'))
  assert.equal(await b.getAttribute('#mic', 'aria-pressed'), 'false')
  for (const p of [a, b]) {
    await p.waitForSelector('#members li')
    await p.click('#mic')
    await p.waitForSelector('#mic[aria-pressed="true"]')
  }
  for (const p of [a, b]) {
    await p.waitForFunction(() => document.querySelector('audio')?.srcObject?.active)
    await p.click('#close')
  }
  await a.click('#mini')
  await a.click('[aria-label="Enter Resource Centre"]')
  await b.waitForFunction(() => !document.querySelector('audio'))
  await a.click('#mini')
  await a.click('[aria-label="Walk to Resource Centre"]')
  assert.match(await a.innerText('#directions'), /already here/)
  await b.click('#friends')
  await b.waitForFunction(() => document.querySelector('#members').innerText.includes('Resource Centre'))
  await b.click('#leave')
  await b.click('#close')
  await a.click('#friends')
  await a.waitForSelector('#members li', { state: 'detached' })
  // Exercise a second join that initially hits a process without this room.
  await b.click('#friends')
  await b.evaluate(() => {
    window.joinCodes = []
    const send = WebSocket.prototype.send
    WebSocket.prototype.send = function (text) {
      const message = JSON.parse(text)
      if (message.type === 'join') {
        window.joinCodes.push(message.code)
        if (window.joinCodes.length === 1) return this.close(4004, 'Room not found')
      }
      return send.call(this, text)
    }
  })
  const invite = await a.innerText('#invite')
  await b.fill('#code', invite)
  await b.click('#join')
  await b.waitForSelector('#members li')
  assert.deepEqual(await b.evaluate(() => window.joinCodes), [invite, invite])
  assert.equal(await b.getAttribute('#mic', 'aria-pressed'), 'false')
  await b.click('#leave')
  await b.click('#close')
  await a.waitForSelector('#members li', { state: 'detached' })
  await a.click('#leave')
  await a.click('#close')
  await a.click('#home')
  await b.click('#mini')
  await b.fill('#search', 'kk cafe')
  await b.locator('#places div:visible button:first-child').first().click()
  await b.click('#door')
  await b.locator('#topics button').first().click()
  await b.click('#door')
  await b.waitForFunction(() => document.querySelector('#topics').innerText.includes('Collect'))
  await b.locator('#topics button').first().click()
  await b.waitForFunction(() => document.querySelector('#meal').innerText.includes('Find a seat'))
  await b.setViewportSize({ width: 768, height: 1024 })
  const meal = await b.locator('#meal').boundingBox()
  const stick = await b.locator('#stick').boundingBox()
  assert.ok(meal.y + meal.height < stick.y)
  await b.setViewportSize({ width: 390, height: 844 })
  await b.click('#meal')
  await b.waitForFunction(() => document.querySelector('#directions small').innerText.includes(' m'))
  await b.click('#home')
  await b.click('.enter')
  assert.equal(await b.isVisible('#meal'), false)
  assert.equal(await b.isVisible('#directions'), false)
  assert.deepEqual(errors, [])
  console.log(
    'Production smoke test passed for desktop, touch, routes, rooms, synthetic voice, interiors and pickup.',
  )
} finally {
  await browser?.close()
  server.kill()
}
