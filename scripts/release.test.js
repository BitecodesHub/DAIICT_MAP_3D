import test from 'node:test'
import assert from 'node:assert/strict'
import { campusSun } from '../src/sun.js'
import {
  groundHeight,
  tiers,
  walkableStep,
  blocked,
  referencePoints,
  inside,
  boundary,
} from '../src/ground.js'
import { benchSeat } from '../src/seats.js'

test('OAT floor follows every seat, both radial aisles and each joint between adjacent boxes', () => {
  assert.equal(tiers.filter((t) => t.aisle).length, 24)
  for (const { x, z, height, aisle } of tiers) {
    assert.ok(Math.abs(groundHeight([x, z]) - height - (aisle ? 0 : 0.11)) < 0.02)
  }
  for (const angle of [-0.475, -0.3, -0.025, 0, 0.025, 0.3, 0.475]) {
    let last
    for (let radius = 10.9; radius < 33.38; radius += 0.025) {
      const pos = [-287.6 + radius * Math.sin(angle), -60.4 + radius * Math.cos(angle)]
      if (last) assert.ok(walkableStep(last, ...pos) && walkableStep(pos, ...last))
      last = pos
    }
  }
  assert.ok(blocked([-287.6, -60.99]))
  assert.ok(!walkableStep([-287.6, -27.1], -287.6, -26.9))
})
test('Sun follows the local horizon, time of year and IST offset', () => {
  const summer = new Date('2026-06-21T12:00Z'),
    winter = new Date('2026-12-21T12:00Z')
  for (const date of [summer, winter]) {
    assert.ok(campusSun(date, 8).east > 0)
    assert.ok(campusSun(date, 16).east < 0)
    assert.ok(campusSun(date, 23).up < 0)
    const sun = campusSun(date, 17.72, true)
    assert.ok(sun.east < 0 && sun.up > 0.1 && sun.up < 0.11)
    for (let hour = 0; hour < 24; hour++)
      assert.ok(Math.abs(1 - Math.hypot(...Object.values(campusSun(date, hour)))) < 1e-8)
  }
  assert.ok(campusSun(summer, 12.7).up > 0.99)
  assert.ok(campusSun(winter, 12.7).south > 0.7)
})
test('Path benches can only be used from the front and a taken place stays reserved', () => {
  const benches = [{ x: 0, z: 0, yaw: Math.PI / 2 }]
  const seat = benchSeat(benches, [1, 0], Math.PI / 2)
  assert.ok(seat.bench && Math.sin(seat.yaw) < -0.99)
  assert.notEqual(benchSeat(benches, [1, 0], Math.PI / 2, (s) => s.z === seat.z).z, seat.z)
  assert.equal(
    benchSeat(benches, [1, 0], Math.PI / 2, () => true),
    undefined,
  )
  assert.equal(benchSeat(benches, [-1, 0], -Math.PI / 2), undefined)
  assert.equal(benchSeat(benches, [1, 0], -Math.PI / 2), undefined)
})
test('Point-only references preserve mapped coordinates without inventing entrances', () => {
  assert.deepEqual(
    referencePoints.map((p) => [p.id, ...p.point]),
    [
      [3476251038, -129.48, -213.26],
      [13013299605, -138.73, 315.99],
      [13013299606, -203.36, 313.24],
    ],
  )
  for (const p of referencePoints) assert.ok(inside(p.point, boundary) && !p.door)
})

test('Soles follow bare grass, planting beds and roads instead of floating at road height', () => {
  assert.ok(Math.abs(groundHeight([-245, 42]) + 0.09) < 0.005)
  assert.ok(Math.abs(groundHeight([-25, 14]) + 0.047) < 0.005)
  assert.equal(groundHeight([23, 4.47]), 0.027)
})

import { mapView } from '../src/map-view.js'
test('Atlas zoom anchors the pointer, pans within campus and resets to exact coordinates', () => {
  const view = mapView()
  const sample = () => view.point(0.375, 0.625)
  const initial = sample()
  view.scale(4, 0.375, 0.625)
  assert.deepEqual(sample(), initial)
  view.pan(30, -20)
  assert.deepEqual(view.point(0, 1), [-390, 370])
  view.scale(1)
  assert.deepEqual(sample(), initial)
})

import { doors, paths, passageMouths } from '../src/ground.js'
test('A wall shared with a footway is evidence of an approach alone', () => {
  const inferred = doors.filter((d) => d.evidence === 'Path endpoint')
  assert.deepEqual(
    inferred.map((d) => d.node),
    [13013299655, 13013299713, 13167887279, 13167887281, 13013299607, 13167961708],
  )
  for (const { x, z } of inferred)
    assert.ok(
      paths.some(
        (p) => !p.link && !p.road && [p.pts[0], p.pts.at(-1)].some(([a, b]) => a === x && b === z),
      ),
    )
  assert.equal(doors.filter((d) => d.evidence === 'Mapped entrance').length, 11)
  assert.equal(doors.filter((d) => d.evidence === 'Estimated entrance').length, 28)
  assert.equal(passageMouths.length, 6)
  for (const { point } of passageMouths) assert.ok(!blocked(point))
})
test('Outer corners of the OAT remain supported past the source outline', () => {
  for (const t of tiers)
    for (const a of [-0.024, 0, 0.024])
      for (const r of [-0.86, 0, 0.86]) {
        const p = [
          -287.6 + Math.sin(t.angle + a) * (t.radius + r),
          -60.4 + Math.cos(t.angle + a) * (t.radius + r),
        ]
        assert.ok(groundHeight(p) >= t.height, 'edge ' + p)
      }
})

import { buildings } from '../src/ground.js'
test('Mapped level counts on unnamed blocks and both parking gables survive import', () => {
  for (const i of [4, 46, 47]) assert.equal(buildings[i].levels, 3)
  assert.deepEqual(
    buildings.filter((b) => b.parkingGable).map((b) => b.parkingGable),
    [1374643668, 1416058019],
  )
})

import * as graphicsView from '../src/view.js'
test('High graphics retains more pixels than the previous quality budget', () => {
  const { renderRatio } = graphicsView
  const high = renderRatio(390, 844, 3, 2)
  const low = renderRatio(390, 844, 3, 1)
  assert.equal(high, 2.5)
  assert.equal(low, 1.65)
  assert.ok(renderRatio(3840, 2160, 2, 2) ** 2 * 3840 * 2160 <= 9_000_001)
  assert.equal(renderRatio(800, 600, 1, 2), 1)
})
