// This audit imports the actual generated meshes from an isolated local Vite server.
// No test hooks or inspection endpoints are present in the production bundle.
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { places, doors, dist } from '../src/ground.js'
import { courtDestinations } from '../src/food.js'
import { spatialIndex, destination, planner } from '../src/routes.js'
import { walkPortals } from './portals.mjs'
import { gateArrival } from '../src/gate.js'
const server = await createServer({ server: { port: 0, host: '127.0.0.1', open: false } })
let browser
try {
  await server.listen()
  const base = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(base + '/scripts/audit.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('#report').textContent.length > 0, null, {
    timeout: 90000,
  })
  const report = JSON.parse(await page.textContent('#report'))
  console.log(await page.textContent('#status'))
  assert.deepEqual(report.errors, [])
  const world = await page.evaluate(async () => {
    const { buildCampus } = await import('/src/campus.js')
    const { Scene } = await import('/scripts/audit.js')
    const { posts, trunks, benches } = buildCampus(new Scene())
    return { posts, trunks, benches }
  })
  const solid = spatialIndex(world.trunks, world.posts)
  const plan = planner(solid)
  const alternates = places.flatMap((place) =>
    (place.entrances?.slice(1) || []).map((door) => ({ ...place, door })),
  )
  const destinations = [...places, ...courtDestinations, ...alternates]
  for (const place of destinations) {
    const goal = destination(place)
    const path = plan(gateArrival, goal)
    assert.ok(path.length && dist(path.at(-1), goal) < 0.05, place.name)
    for (const p of path) assert.ok(!solid(...p), place.name + ' at ' + p)
  }
  for (const {
    x,
    z,
    arrival: [u, v],
    name,
  } of doors) {
    for (let t = 0; t < 0.86; t += 0.05)
      assert.ok(!solid(u + (x - u) * t, v + (z - v) * t), name + ' approach')
  }
  for (const door of doors) {
    for (const [x, z] of world.posts)
      assert.ok(Math.hypot(door.x - x, door.z - z) > 0.45, door.name + ' post at threshold')
  }
  console.log(
    destinations.length,
    'routes and',
    doors.length,
    'entrances with',
    world.trunks.length,
    'trees and',
    world.posts.length,
    'prop collision points',
  )
  const results = await page.evaluate(async () => {
    const { buildings } = await import('/src/ground.js')
    const { floorPlan, lane } = await import('/src/plan.js')
    const { interior } = await import('/src/interior.js')
    const errors = []
    let checked = 0
    for (const b of buildings) {
      if (!b.doors) continue
      const room = interior(b.doors[0])
      try {
        const plan = floorPlan(b.name),
          { core, run, floors } = plan
        let x = 0,
          z = 3.14
        function walk(a, d) {
          const n = Math.max(1, Math.ceil(Math.hypot(x - a, z - d) / 0.17)),
            dx = (a - x) / n,
            dz = (d - z) / n
          for (let i = 0; i < n; i++) {
            x += dx
            z += dz
            if (!room.tryMove(x, z)) throw Error('blocked at ' + [x, z].map((v) => v.toFixed(2)))
            if (!room.here([x, z])) throw Error('no surface')
          }
        }
        const up = core + lane * 0.5,
          down = core + lane * 1.5
        function flight(start, end) {
          walk(start, 2)
          walk(start, -run - 1)
          walk(end, -run - 1)
          walk(end, 2)
        }
        for (const [i, row] of floors.entries()) {
          for (const sub of row) {
            walk(sub.x, 2)
            walk(sub.x, -1.2)
            walk(sub.x, 2)
            checked++
          }
          if (i < floors.length - 1) flight(up, down)
        }
        for (let i = floors.length - 1; i > 0; i--) flight(down, up)
        walk(0, 2)
        walk(0, 4.2)
        if (!room.atExit(x, z)) throw Error('lost exit')
      } catch (e) {
        errors.push([b.name, e.message])
      }
      room.dispose()
    }
    return { checked, errors }
  })
  assert.deepEqual(results.errors, [])
  assert.equal(results.checked, report.results.flatMap((b) => b.rooms).length)
  assert.deepEqual(errors, [])
  console.log(
    results.checked,
    'furnished room groups reached, all flights returned to ground floor exit',
  )
  await page.close()
  await walkPortals(browser, base, doors.length)
} finally {
  await browser?.close()
  await server.close()
}
