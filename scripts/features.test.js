import test from 'node:test'
import assert from 'node:assert/strict'
import { outlets, courtDestinations } from '../src/food.js'
import { matchesPlace } from '../src/search.js'
import { visitorProfile } from '../src/storage.js'
import { ticket } from '../src/orders.js'
import { places, dist } from '../src/ground.js'
import { planner, spatialIndex, destination } from '../src/routes.js'
import { gateArrival, footZ } from '../src/gate.js'
import { qualityControl, cameraReach } from '../src/view.js'
import { period, timetable } from '../src/life.js'

test('Every stall validates the item, preparation time and collection counter', () => {
  let now = 0
  const order = ticket(() => now)
  for (const shop of outlets) {
    assert.equal(order.place(shop, 'not on menu'), false)
    assert.ok(order.place(shop, shop.menu[0]))
    assert.equal(order.place(shop, shop.menu[1]), false)
    assert.equal(order.state(), 'preparing')
    assert.equal(order.collect(shop), false)
    now += 7000
    assert.equal(order.state(), 'ready')
    assert.equal(order.collect(outlets.find((s) => s !== shop)), false)
    assert.ok(order.collect(shop))
    assert.equal(order.state(), 'carrying')
    assert.equal(order.collect(shop), false)
    order.clear()
    assert.equal(order.state(), 'empty')
  }
})

test('Walking routes use the wicket, reach RC from LP, and reach every food court stop', () => {
  const solid = spatialIndex([[-109.75, -33, 1]], [[-266, -4]])
  const route = planner(solid)
  const place = (name) => destination(places.find((p) => p.name === name))
  const rc = place('Resource Centre')
  const gate = route(gateArrival, rc)
  assert.ok(gate.some(([x, z]) => x === 0 && Math.abs(z - footZ) < 0.32))
  const check = (from, to) => {
    const path = route(from, to)
    assert.ok(path.length)
    assert.ok(dist(path.at(-1), to) < 0.05)
    for (const [i, p] of path.entries()) {
      assert.ok(!solid(...p))
      if (i) assert.ok(dist(p, path[i - 1]) < 0.72)
    }
  }
  check(place('Lotus Pond'), rc)
  for (const site of courtDestinations) check(place('Food Court'), site.arrival)
})

test('Camera retracts before narrow obstacles on either side and leaves clear views alone', () => {
  for (const side of [-1, 1]) {
    const reach = cameraReach(0, 0, 0, 0, 6, (x, z) => Math.abs(z - 2) < 0.1 && x * side > 0.16)
    assert.ok(reach < 2 && reach > 1.3)
  }
  assert.equal(
    cameraReach(0, 0, Math.PI, 0.2, 6, () => false),
    6,
  )
})
test('Adaptive rendering ignores interruptions and has recovery hysteresis', () => {
  const changes = []
  const quality = qualityControl((v) => changes.push(v))
  quality.sample(900)
  for (let i = 0; i < 100; i++) quality.sample(50)
  assert.deepEqual(changes, [1, 0])
  for (let i = 0; i < 600; i++) quality.sample(16)
  assert.deepEqual(changes, [1, 0, 1])
  quality.select('high')
  for (let i = 0; i < 150; i++) quality.sample(100)
  assert.deepEqual(changes, [1, 0, 1, 2])
})
test('Time-of-day itineraries use actual simulator destinations', () => {
  const names = new Set([...places, ...outlets].map((p) => p.name))
  assert.equal(period(13), 'lunch')
  for (let i = 0; i < 8; i++) {
    for (const hour of [8, 12, 15, 20]) {
      const trip = timetable(hour, i)
      assert.ok(trip.length >= 3)
      for (const stop of trip) assert.ok(names.has(stop))
    }
  }
})

test('Map shortcuts find only their corresponding places, including numbered buildings', () => {
  const all = [...places, ...courtDestinations]
  for (const [query, expected] of [
    ['RC', 'Resource Centre'],
    ['Food Court 6', 'KK Café'],
    ['Koffee Plus', 'KK Café'],
    ['L.P.', 'Lotus Pond'],
    ['lt1', 'Lecture Theatre 1'],
    ['FB-2', 'Faculty Block 2'],
    ['sac1', 'Student Activity Center 1'],
    ['SAC 2', 'School of Law & Placement Cell'],
  ]) {
    assert.deepEqual(
      all.filter((p) => matchesPlace(p.name, p.tags || '', query)).map((p) => p.name),
      [expected],
    )
  }
  assert.ok(matchesPlace('Nescafé · Lounge', '', 'nescafe'))
  assert.ok(!matchesPlace('Steps', 'staircase sugarcane', 'RC'))
})
test('Old and malformed profile fields fall back without discarding valid preferences', () => {
  const defaults = visitorProfile({}, 2026)
  assert.deepEqual(
    visitorProfile({ year: {}, shirt: 3, skin: false, pants: 'not a color', name: [], wing: 'Z' }, 2026),
    defaults,
  )
  assert.deepEqual(
    visitorProfile({ year: '2024', shirt: '#DADADA', wing: 'A', name: 'a'.repeat(40) }, 2026),
    { ...defaults, year: 2024, shirt: '#dadada', wing: 'A', name: 'a'.repeat(24) },
  )
})
