import test from 'node:test'
import assert from 'node:assert/strict'
import { inside, edges, paths, doors } from '../src/ground.js'
import paving from '../src/paving.json' with { type: 'json' }

function finishes(point) {
  const layers = []
  for (const [finish, polygons] of Object.entries(paving)) {
    for (const [outer, ...holes] of polygons) {
      if (inside(point, outer) && !holes.some((hole) => inside(point, hole))) layers.push(finish)
    }
  }
  return layers
}

test('Gate apron and both forks have a single unbroken finish', () => {
  for (const z of [-2.4, 0, 2.4, 4.47]) {
    assert.deepEqual(finishes([0.1, z]), ['apron'])
    for (const x of [-0.1, -4, -10.57, -13, -17.35, -24, -33, -49]) {
      if (z === 0 && x < -14.5) continue // raised median
      assert.deepEqual(finishes([x, z]), ['boulevard'], [x, z].join())
    }
  }
})

test('Mapped road and path segments and building entrances have one ground finish', () => {
  const check = (point) => assert.equal(finishes(point).length, 1, point.join())
  for (const path of paths)
    edges(path.pts, ([x, z], [a, b]) => {
      for (const t of [0.12, 0.5, 0.88]) check([x + (a - x) * t, z + (b - z) * t])
    })
  for (const { x, z } of doors) check([x, z])
})
