// Expose movement only in the disposable test page via Playwright interception.
// Exercise forward movement and return through the same door, including alternate paths.
import assert from 'node:assert/strict'
export async function walkPortals(browser, base, count) {
  const p = await browser.newPage({ viewport: { width: 880, height: 580 }, reducedMotion: 'reduce' })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/src/main.js*', async (route) => {
    const res = await route.fetch()
    await route.fulfill({
      response: res,
      body:
        (await res.text()) +
        '\nwindow.audit={teleport,move,keys, get pos(){return position},get indoor(){return indoors}, set yaw(y){yaw=y}}',
    })
  })
  await p.goto(base)
  await p.click('.enter')
  const result = await p.evaluate(async () => {
    const { floorPlan, lane } = await import('/src/plan.js')
    const { doors } = await import('/src/ground.js')
    let walked = 0,
      visited = 0,
      failures = []
    for (const d of doors) {
      const a = audit,
        plan = floorPlan(d.name)
      a.teleport(d.arrival, d.yaw)
      a.keys.add('w')
      for (let j = 0; j < 48 && !a.indoor; j++) a.move(0.05)
      if (!a.indoor || a.indoor.door !== d || !a.keys.has('w')) throw Error('bad entrance ' + d.name)
      a.keys.clear()
      function walk(x, z) {
        const pos = a.pos,
          n = Math.max(1, Math.ceil(Math.hypot(x - pos[0], z - pos[1]) / 0.12)),
          dx = (x - pos[0]) / n,
          dz = (z - pos[1]) / n
        for (let j = 0; j < n; j++) {
          if (!a.indoor.tryMove(pos[0] + dx, pos[1] + dz))
            throw Error('blocked at ' + pos + ' going to ' + [x, z])
          pos[0] += dx
          pos[1] += dz
        }
      }
      function stairs(u, v) {
        walk(u, 2.25)
        walk(u, -plan.run - 1)
        walk(v, -plan.run - 1)
        walk(v, 2.25)
      }
      const l = plan.core + lane / 2,
        r = l + lane
      try {
        for (const [i, row] of plan.floors.entries()) {
          for (const room of row) {
            walk(room.x, 2.25)
            walk(room.x, -1.33)
            if (a.indoor.here(a.pos).room.title !== room.title) throw Error('wrong room')
            visited++
            walk(room.x, 2.25)
          }
          if (i < plan.floors.length - 1) stairs(l, r)
        }
        for (let i = 1; i < plan.floors.length; i++) stairs(r, l)
        walk(0, 2.25)
        walk(0, 3.9)
        a.yaw = Math.PI
        a.keys.add('w')
        for (let j = 0; j < 10 && a.indoor; j++) a.move(0.05)
        if (a.indoor || !a.keys.has('w')) throw Error('bad exit')
        walked++
      } catch (e) {
        failures.push([d.name, e.message])
      }
    }
    return { walked, visited, failures }
  })
  assert.deepEqual(result.failures, [])
  assert.equal(result.walked, count)
  assert.deepEqual(errors, [])
  console.log(
    result.walked,
    'door round trips and',
    result.visited,
    'room visits including alternate approaches',
  )
  await p.close()
}
