import test from 'node:test'
import assert from 'node:assert/strict'
import {
  underRoof,
  at,
  steps,
  run,
  stairPoint,
  courtStair,
  counterAt,
  courtPoint,
  courtDestinations,
  courtPosts,
  fountain,
  gardenTables,
  gardenSeats,
  outlets,
  terrace,
  tableFrame,
  terraceBlocked,
  terraceSeat,
} from '../src/food.js'
import canopy from '../src/canopy.json' with { type: 'json' }
import { nearRoad, blocked, doors, inside, groundHeight } from '../src/ground.js'
import paving from '../src/paving.json' with { type: 'json' }

test('Every outdoor counter has a clear map arrival and a front-facing menu', () => {
  assert.deepEqual(
    outlets.filter((s) => s.number).map((s) => s.number),
    [1, 2, 3, 4, 5],
  )
  assert.equal(new Set(outlets.map((s) => s.kind)).size, 9)
  assert.equal(outlets.find((s) => s.name === 'Amul').number, undefined)
  for (const site of outlets) {
    assert.equal(counterAt(site.arrival, site.yaw), site)
    assert.equal(counterAt(site.arrival, site.yaw + Math.PI), undefined)
    assert.ok(terraceBlocked(...at(site, 0, 1.32)))
    assert.ok(!blocked(site.arrival) && !terraceBlocked(...site.arrival), site.name)
    assert.ok(site.menu.length >= 2)
  }
  for (const door of doors) assert.equal(counterAt(door.arrival, door.yaw), undefined)
})

test('Garden table seats, table tops, posts and fountain agree with the collision layer', () => {
  for (const seat of gardenSeats) {
    const approach = at(seat, 0, 0.85)
    assert.ok(!terraceBlocked(...approach))
    assert.ok(terraceBlocked(seat.x, seat.z))
    const selected = terraceSeat(approach, seat.yaw)
    if (seat.occupied) assert.notEqual(selected, seat)
    else assert.equal(selected, seat)
  }
  for (const p of [...courtPosts, ...gardenTables, fountain]) assert.ok(terraceBlocked(...p))
  for (const p of gardenTables)
    assert.ok(
      paving.gravel.some(([outer, ...holes]) => inside(p, outer) && !holes.some((h) => inside(p, h))),
    )
})

test('The same open area reaches every stand and each free bench without crossing furniture', () => {
  const probes = [
    ...outlets.map((s) => s.arrival),
    stairPoint(run + 0.49),
    ...gardenSeats.filter((s) => !s.occupied).map((s) => at(s, 0, 0.85)),
    ...terrace
      .filter(([, z]) => z < 5)
      .flatMap((table) => [-1, 1].map((sign) => at(tableFrame(table), sign * 0.42, sign * 1.54))),
  ]
  const step = 0.2
  const grid = (p) => p.map((n) => Math.round(n / step))
  const key = (x, z) => x * 1000 + z
  const waiting = new Set(probes.map((p) => key(...grid(p))))
  const queue = [grid(courtPoint)],
    seen = new Set()
  for (const [x, z] of queue) {
    if (!waiting.size) break
    for (const [u, v] of [
      [x + 1, z],
      [x - 1, z],
      [x, z + 1],
      [x, z - 1],
    ]) {
      const id = key(u, v)
      if (seen.has(id)) continue
      seen.add(id)
      const a = u * step,
        b = v * step
      if (a < -305 || a > -238 || b < -21 || b > 18 || terraceBlocked(a, b) || blocked([a, b])) continue
      queue.push([u, v])
      waiting.delete(id)
    }
  }
  assert.equal(waiting.size, 0)
})

test('Exterior food court stairs allow a full ascent, with guard rails on both sides and a level landing', () => {
  for (let i = 0; i < steps.count; i++) {
    const d = (i + 0.5) * steps.tread
    const p = stairPoint(d)
    assert.ok(!blocked(p) && !terraceBlocked(...p))
    assert.ok(Math.abs(groundHeight(p) - (0.027 + (i + 1) * steps.rise)) < 1e-6)
    for (const side of [-1, 1]) assert.ok(terraceBlocked(...stairPoint(d, (side * steps.width) / 2)))
  }
  assert.equal(groundHeight(stairPoint(-0.36)), 0.027)
  assert.equal(groundHeight(stairPoint(run + 0.19)), groundHeight(stairPoint(run + steps.landing - 0.4)))
  assert.ok(terraceBlocked(...stairPoint(run + steps.landing)))
  let previous = 0
  for (let i = 0; i < run; i += 0.01) {
    const { eyeRise } = courtStair(...stairPoint(i))
    if (i > 0) assert.ok(eyeRise >= previous && eyeRise - previous < 0.006)
    previous = eyeRise
  }
})

test('Shelter edges leave clearance for mapped tree trunks', () => {
  for (const [x, z] of canopy) {
    if (!nearRoad([x, z], 0.08)) assert.ok(!underRoof(x, z, 0.2), [x, z].join())
  }
})

test('Counter and table placements keep seats clear of the serving ledge', () => {
  const tables = terrace.filter(
    (t) => t[2] !== undefined && Math.abs(Math.cos(t[2] - outlets[2].yaw)) < 1e-8,
  )
  assert.equal(tables.length, 2)
  for (const table of tables) {
    const frame = tableFrame(table)
    assert.ok(Math.abs(Math.cos(frame.yaw - outlets[2].yaw)) < 1e-8)
    for (const side of [-1, 1]) {
      const seat = at(frame, 0.42 * side, 0.823 * side)
      const approach = at(frame, 0.42 * side, 1.54 * side)
      const yaw = frame.yaw + (side > 0 ? 0 : Math.PI)
      assert.ok(!counterAt(approach, yaw))
      assert.ok(
        !terraceSeat(approach, yaw + Math.PI) || terraceSeat(approach, yaw + Math.PI).yaw !== yaw,
      )
      assert.ok(terraceBlocked(...seat))
    }
  }
})

test('Map arrivals frame the actual server while preserving counter actions', () => {
  for (const site of outlets) {
    const dest = courtDestinations.find((s) => s.kind === site.kind)
    const [x, z] = dest.arrival
    const [u, v] = site.vendor
    assert.ok(Math.abs((x - u) * Math.cos(dest.yaw) - (z - v) * Math.sin(dest.yaw)) < 1e-7)
    assert.equal(counterAt(dest.arrival, dest.yaw), site)
  }
})
