import test from 'node:test'
import assert from 'node:assert/strict'
import { blocked, landing } from '../src/ground.js'
import {
  gateController,
  footZ,
  nearWicket,
  gateArrival,
  gateHeading,
  walkingLane,
  inThreshold,
} from '../src/gate.js'
import { traffic } from '../src/pedestrians.js'

test('Gate panels open independently and block the wrong lane even when both are open', () => {
  let panels = [0, 0]
  const gate = gateController((foot, road) => (panels = [foot, road]))
  gate.update(2, 0, 1, '', false)
  assert.deepEqual(panels, [0, 0])
  gate.update(2, footZ, 1, '', false)
  assert.deepEqual(panels, [1, 0])
  gate.update(-3, 1, 1, 'cycle', true)
  assert.deepEqual(panels, [1, 1])
  for (const ride of ['', 'cycle', 'scooter', 'bike']) {
    assert.equal(gate.allows(0, 0, ride), !!ride)
    assert.equal(gate.allows(0, footZ, ride), !ride)
  }
  gate.update(2, footZ, 1, 'scooter', false)
  assert.deepEqual(panels, [0, 0])
  gate.update(40, 0, 1, '', true)
  assert.deepEqual(panels, [1, 0])
  gate.update(-30, 0, 1, '', false)
  assert.deepEqual(panels, [0, 0])
  for (const z of [-11, -7, -3.76, 3.76, 5.16, 9, 12, 18]) assert.ok(blocked([0, z]))
})

test('Both approaches stop at moving leaves and clear at walking and riding speeds', () => {
  for (const side of [-1, 1]) {
    for (const [ride, pace] of [
      ['', 4.7],
      ['cycle', 6.5],
      ['scooter', 12],
    ]) {
      const gate = gateController(() => {})
      const z = ride ? 1.7 : footZ
      gate.update(2 * side, z, 0.1, ride, false)
      assert.ok(!gate.allows(0.25 * side, z, ride))
      gate.update(35, 0, 1, ride, false)
      for (let x = 17; x > -4; x -= pace * 0.016) {
        gate.update(x * side, z, 0.016, ride, false)
        assert.ok(!blocked([x * side, z]) && gate.allows(x * side, z, ride), [side, ride, x].join())
      }
      const [x0, z0] = gateArrival
      const aimedAt = z0 - x0 / Math.tan(gateHeading(ride))
      assert.ok(gate.allows(0, aimedAt, ride))
    }
  }
})

test('Campus walkers use the small opening and leave the vehicle panels closed', () => {
  const gate = gateController((foot, road) => assert.equal(road, 0))
  const { people, step } = traffic((x, z) => blocked([x, z]) || !gate.allows(x, z, ''))
  let crossings = 0
  for (let i = 0; i < 750; i++) {
    gate.update(
      32,
      0,
      0.08,
      '',
      people.some((p) => nearWicket(p.x, p.z)),
    )
    const prev = people.map((p) => p.x)
    step(0.08, [32, 0])
    people.forEach(({ x, z }, j) => {
      if (Math.abs(z) < 14 && x * prev[j] < 0) {
        assert.ok(Math.abs(z - footZ) < 0.32)
        crossings++
      }
    })
  }
  assert.ok(crossings >= 2)
})

test('Map arrivals avoid the gate swing and routing agrees with the open wicket', () => {
  const gate = gateController(() => {})
  gate.update(1, footZ, 1, '', false)
  const unsafe = (p) => blocked(p) || inThreshold(...p)
  for (let x = -2; x <= 2; x += 0.25) {
    for (let z = -14; z <= 14; z += 0.25) assert.equal(walkingLane(x, z), gate.allows(x, z, ''))
  }
  for (const z of [0, footZ, -11, 12]) {
    const point = landing([0, z], unsafe)
    assert.ok(!unsafe(point) && Math.abs(point[0]) < 5)
  }
})
test('Oncoming pedestrians make room for a visitor walking out of campus', () => {
  const gate = gateController(() => {})
  const { people, step } = traffic((x, z) => blocked([x, z]) || !gate.allows(x, z, ''))
  const pos = [-12, footZ],
    dt = 0.06
  // Wait for the opposing group to reach the approach, then walk straight.
  for (let t = 0; t < 50 && pos[0] < 2; t += dt) {
    gate.update(
      ...pos,
      dt,
      '',
      people.some((p) => nearWicket(p.x, p.z)),
    )
    if (t > 32) {
      const x = pos[0] + dt * 1.74
      const crowded = people.some(
        (p) => !p.seated && !p.absent && Math.hypot(x - p.x, footZ - p.z) < 0.7,
      )
      if (!crowded && gate.allows(x, footZ, '') && !blocked([x, footZ])) pos[0] = x
    }
    step(dt, pos)
  }
  assert.ok(pos[0] >= 2, 'Exit blocked at ' + pos[0])
})
