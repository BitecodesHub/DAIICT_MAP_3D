import assert from 'node:assert/strict'
import axe from 'axe-core'

export async function layouts(b, base) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await p.goto(base)
  await p.waitForSelector('.enter:enabled')
  await p.evaluate(axe.source)
  async function screen(state, selectors) {
    const errors = []
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [390, 844],
      [430, 932],
      [667, 375],
      [844, 390],
      [740, 510],
      [768, 1024],
      [1024, 768],
      [1151, 620],
      [1440, 900],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(125)

      const overlap = await p.evaluate((selectors) => {
        const labels = [...document.querySelectorAll(selectors)]
          .map((el) => [el.id || el.className, el.getBoundingClientRect()])
          .filter(([_, r]) => r.width > 0 && r.height > 0)
        const bad = []
        for (const [i, [name, r]] of labels.entries()) {
          if (
            r.left < -0.5 ||
            r.top < -0.5 ||
            r.right > innerWidth + 0.5 ||
            r.bottom > innerHeight + 0.5
          )
            bad.push(name + ' out')
          for (const [b, s] of labels.slice(i + 1))
            if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top)
              bad.push(name + '-' + b)
        }
        if (
          document.querySelector('#atlas').getBoundingClientRect().width &&
          document.querySelector('#places').clientHeight < 56
        )
          bad.push('places height ' + document.querySelector('#places').clientHeight)
        return bad
      }, selectors)
      if (overlap.length) errors.push([width, overlap])
      if (width === 390)
        assert.deepEqual(
          await p.evaluate(async () =>
            (await axe.run()).violations.map((v) => [v.id, v.nodes.map((n) => n.target[0]).join(',')]),
          ),
          [],
          state,
        )
    }
    assert.deepEqual(errors, [], state)
  }
  await screen('home', '#welcome header, #welcome article, #welcome footer')
  await p.click('#custom')
  await p.fill('#name', 'W'.repeat(24))
  await p.click('#entry [type=submit]')
  await screen('gate', '#hud > :not(#label)')
  await p.click('#mini')
  await screen('atlas', '#atlas canvas,#atlas > div')
  await p.click('[aria-label="Enter Resource Centre"]')
  await p.click('#mini')
  await p.click('[aria-label="Walk to Food Court"]')
  await screen('room', '#hud > :not(#label)')
  await p.click('#mini')
  await p.fill('#search', 'KK Cafe')
  await p.locator('#places > div:visible button:first-child').first().click()
  await p.click('#door')
  await p.locator('#topics button').first().click()
  await p.click('#meal')
  await screen('order', '#hud > :not(#label)')
  await p.close()
  console.log('Touch layouts passed in five states across 12 viewport sizes')
}
