// Open /scripts/audit.html in the Vite development server. Run against the
// browser's actual canvas, materials, geometry and collision rectangles.
export { Scene } from 'three'
import { buildings } from '../src/ground.js'
import { floorPlan, landing } from '../src/plan.js'
import { furnish } from '../src/room.js'
import { residents, traffic } from '../src/pedestrians.js'
import { assignModels } from '../src/humans.js'
import { sculptFace } from '../src/portraits.js'
const faces = new Set(),
  ids = new Set()
function checkPeople(people) {
  const models = assignModels(people)
  const keys = ['Jaw', 'Chin', 'Malar', 'Bridge', 'Nostril', 'Mouth', 'Arch', 'Midface']
  for (const [p, model] of models) {
    const body = {
      morphTargetDictionary: Object.fromEntries(keys.map((k, i) => [k, i])),
      morphTargetInfluences: [],
    }
    sculptFace(body, p.id)
    const key = model + body.morphTargetInfluences.map((n) => n.toFixed(3)).join('/')
    if (ids.has(p.id) || faces.has(key)) errors.push(['Repeated identity', p.id])
    ids.add(p.id)
    faces.add(key)
  }
}
const results = [],
  errors = []
let seats = 0,
  bedrooms = 0,
  rooms = 0
const status = document.getElementById('status')
checkPeople(traffic(() => false).people)
for (const [i, b] of buildings.entries()) {
  const line = { i, name: b.name || 'Open shelter', rooms: [], benches: 0 }
  results.push(line)
  if (!b.doors) continue
  const plan = floorPlan(b.name)
  line.benches = plan.benches.flat().length
  status.textContent = 'Checking ' + b.name
  await new Promise((resolve) => requestAnimationFrame(resolve))
  for (const r of plan.rooms) {
    rooms++
    const c = furnish(b.name, r, r.x === 0 && plan.floors[r.level].length > 1, plan.run + landing)
    r.contents = { walls: [], seats: c.seats }
    const seen = new Set()
    for (const seat of c.seats) {
      seats++
      const x = seat.x - r.x,
        z = seat.z + r.d / 2,
        key = [x, z].join()
      // A seat has its own collision box. Check that its centre and an inner
      // 28 cm square clear every other blocker registered in the room.
      const overlap = c.walls.filter(
        ([a, b, w, d]) => Math.abs(x - a) < w / 2 + 0.14 && Math.abs(z - b) < d / 2 + 0.14,
      )
      if (
        ![x, z, seat.y, seat.yaw].every(Number.isFinite) ||
        Math.abs(x) > 0.5 * r.w - 0.22 ||
        Math.abs(z) > r.d / 2 - 0.22 ||
        seen.has(key) ||
        overlap.length !== 1 ||
        !c.occupied(x, z) ||
        Math.abs(c.height(z) - r.drop - seat.y) > 0.12
      )
        errors.push([i, r.number, 'Seat', key, overlap])
      seen.add(key)
    }
    if (r.bays) {
      for (let j = 0; j < r.bays; j++) {
        const z = ((j + 0.5) * r.d) / r.bays - r.d / 2
        for (const s of [-1, 1]) {
          bedrooms++
          for (let k = 0; k <= 25; k++)
            if (c.occupied((s * k) / 10, z)) {
              errors.push([i, r.number, 'Bedroom entrance', s, j])
              break
            }
        }
      }
    }
    line.rooms.push([r.title, c.seats.length, c.seats.filter((s) => s.occupied).length])
    c.scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.map?.dispose()
      o.material?.dispose()
      o.dispose?.()
    })
  }
  checkPeople(residents(plan.rooms, plan.rise, b.name))
}
status.textContent = [
  results.length + ' footprints',
  rooms + ' room groups',
  seats + ' seats',
  bedrooms + ' bedroom approaches',
  faces.size + ' face variants',
  errors.length + ' problems',
].join(' · ')
document.getElementById('report').textContent = JSON.stringify({ results, errors }, null, 2)
