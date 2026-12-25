import test from 'node:test'
import assert from 'node:assert/strict'
import { buildings, doors, paths, blocked, nearestDoor, edges } from '../src/ground.js'

test('Every enclosed footprint has a reachable entrance', () => {
  for (const b of buildings) {
    if (b.roof || b.name === 'OAT') continue
    assert.ok(b.doors?.length, b.name)
  }
  for (const door of doors) {
    const { arrival, yaw, name, x, z } = door
    assert.equal(nearestDoor(arrival, yaw), door, name)
    for (let f = 0; f <= 0.85; f += 0.05) {
      const p = [x * f + arrival[0] * (1 - f), z * f + arrival[1] * (1 - f)]
      assert.ok(!blocked(p), name + ' approach ' + p)
    }
  }
})
test('LP to RC and paved pedestrian routes are clear through the buildings', () => {
  assert.ok(paths.some((p) => p.link && p.pts[0][0] === -94.8))
  for (const p of paths) {
    if (p.road) continue
    edges(p.pts, ([x, z], [a, b], d) => {
      for (let i = 0.18; i < d - 0.15; i += 0.25) {
        const q = [x + ((a - x) * i) / d, z + ((b - z) * i) / d]
        assert.ok(!blocked(q), 'Footpath blocked at ' + q)
      }
    })
  }
})

import { floorPlan, walker, lane } from '../src/plan.js'

test('Corridors, upper floors and return flights connect at every enclosed building', () => {
  for (const { name, doors } of buildings) {
    if (!doors) continue
    const plan = floorPlan(name),
      feet = walker(plan)
    const { core, run, rise, floors } = plan
    let x = 0,
      z = 3.14
    function walk(a, b) {
      const n = Math.max(1, Math.ceil(Math.hypot(x - a, z - b) / 0.17))
      const dx = (a - x) / n,
        dz = (b - z) / n
      for (let i = 0; i < n; i++) {
        x += dx
        z += dz
        assert.ok(feet.tryMove(x, z), name + ' blocked at ' + [x, z, feet.height])
      }
    }
    const up = core + lane * 0.5,
      down = core + lane * 1.5
    function flight(start, end) {
      walk(start, 2)
      walk(start, -run / 2)
      assert.equal(feet.surface(core + lane, -run / 2), undefined, 'central rail')
      walk(start, -run - 1)
      walk(end, -run - 1)
      walk(end, 2)
    }
    for (const [i, row] of floors.entries()) {
      assert.equal(feet.height, i * rise)
      for (const room of row) {
        walk(room.x, 2)
        walk(room.x, -1.2)
        assert.equal(feet.surface(x, z).room, room)
        walk(room.x, 2)
      }
      if (i < floors.length - 1) flight(up, down)
    }
    for (let i = floors.length - 1; i > 0; i--) {
      flight(down, up)
      assert.equal(feet.height, (i - 1) * rise)
    }
    walk(0, 2)
    walk(0, 4.2)
    assert.equal(feet.height, 0)
  }
})

import {
  at,
  tableFrame,
  counters,
  terrace,
  gardenTables,
  terraceSeat,
  terraceBlocked,
} from '../src/food.js'
import { usesSeat } from '../src/pedestrians.js'

test('Every food court bench offers an empty spot across from a diner', () => {
  assert.equal(counters.length, 7)
  assert.equal(new Set(counters.map(([label]) => label)).size, 7)
  for (const table of terrace)
    for (const s of [-1, 1]) {
      const frame = tableFrame(table)
      const approach = at(frame, 0.42 * s, 1.48 * s)
      assert.ok(!blocked(approach) && !terraceBlocked(...approach))
      const seat = terraceSeat(approach, frame.yaw + (s > 0 ? 0 : Math.PI))
      if (gardenTables.includes(table) && s > 0) {
        assert.equal(seat, undefined)
        continue
      }
      assert.deepEqual([seat.x, seat.z], at(frame, 0.42 * s, 0.823 * s))
      assert.equal(seat.yaw, frame.yaw + (s > 0 ? 0 : Math.PI))
      assert.ok(terraceBlocked(seat.x, seat.z))
    }
  const door = doors.find((d) => d.name === 'Cafeteria Building')
  for (let z = door.z + 0.3; z < 25; z += 0.1) assert.ok(!terraceBlocked(door.x, z))
})

test('Lecture, study and canteen seats include stable occupants and vacancies', () => {
  for (const [name, kind, n] of [
    ['Resource Centre', 'library', 20],
    ['Lecture Theatre 1', 'lecture', 312],
    ['Lab Building', 'lab', 40],
    ['Cafeteria Building', 'dining', 84],
    ['Cafeteria Building', 'mealRoom', 24],
  ]) {
    const seats = Array.from({ length: n }, (_, i) => usesSeat(name, kind, i))
    assert.ok(seats.includes(false) && seats.includes(true), kind)
    seats.forEach((occupied, i) => assert.equal(usesSeat(name, kind, i), occupied))
  }
})
test('Room footprints do not intersect and A–H have 60 bedrooms per wing', () => {
  for (const { name, doors } of buildings) {
    if (!doors) continue
    const plan = floorPlan(name)
    if (/^[A-H] Wing$/.test(name))
      assert.equal(
        plan.rooms.reduce((n, r) => n + 2 * (r.bays || 0), 0),
        60,
      )
    for (const row of plan.floors) {
      for (const [i, r] of row.entries()) {
        assert.ok(r.x - r.w / 2 >= plan.left && r.x + r.w / 2 < plan.core)
        for (const other of row.slice(0, i))
          assert.ok(Math.abs(r.x - other.x) > (r.w + other.w) / 2, name)
      }
    }
  }
})

test('Mapped exterior entrances align with the model, including both Lab corners', () => {
  const expected = new Set([
    3818918493, 3818918499, 13013286364, 13013298559, 13013299884, 13013299885, 13013299951, 13013299956,
    13013299959, 13013299960, 13013299962,
  ])
  for (const b of buildings) {
    if (!b.doors) continue
    for (const [i, id] of b.entrances || []) {
      if (!expected.has(id)) continue
      const [x, z] = b.pts[i]
      assert.ok(
        b.doors.some((d) => Math.hypot(d.x - x, d.z - z) < 0.01),
        b.name,
      )
      expected.delete(id)
    }
  }
  assert.equal(expected.size, 0)
  assert.equal(doors.length, 45)
})
