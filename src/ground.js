import { courtPoint, courtStair } from './food.js'
import { surfaceHeight } from './surfaces.js'
import { gateBlocked } from './gate.js'
import routes from './routes.json' with { type: 'json' }
import data from './map.json' with { type: 'json' }
export const { boundary, areas, buildings, referencePoints } = data
// Keep the raw OSM diagonal in map.json. Render and walk the same
// approach through the clear aisle between the two banks of picnic tables.
function walkway(path) {
  const [x, z] = path.pts.at(-1)
  if (Math.hypot(x + 290.81, z - 8.63) < 0.1 && path.pts[0][1] > 24) {
    return {
      ...path,
      pts: [path.pts[0], [-292.8, 24.25], [-291.55, 22], [-291.55, 13], [-291, 10.1], path.pts.at(-1)],
    }
  }
  return path
}
export const paths = [...data.paths.map(walkway), ...routes.links.map((pts) => ({ pts, link: true }))]
// A tagged entrance in a through-passage locates the public threshold.
// The doors into the rooms sit on its sides, outside the walking lane.
const passageTags = new Set([
  13013299953, 13013299954, 13013299955, 13013299986, 13013300087, 13013300173,
])
export const passageMouths = []
export const doors = []
// Retain source geometry and use the current handbook's designation.
export const lawSchool = 'School of Law & Placement Cell'
export const volleyball = [-334, -114]
export const mapBoard = [-47.55, 6.8]
let annex = 0
buildings.forEach((b, i) => {
  if (b.name === 'Student Activity Center 2') b.name = lawSchool
  if (!routes.doors[i]) return
  if (!b.name) b.name = 'Annex ' + ++annex
  const portals = routes.doors[i]
  for (const [j, id] of b.entrances || []) {
    if (passageTags.has(id)) passageMouths.push({ name: b.name, point: b.pts[j], id })
  }
  b.doors = portals.map(([x, z, degrees]) => {
    const yaw = (degrees * Math.PI) / 180
    const d = ['Lab Building', 'CEP Block', 'C Wing', 'Annex 6'].includes(b.name) ? 2 : 3.5
    const atWall = ([j]) => Math.hypot(x - b.pts[j][0], z - b.pts[j][1]) < 0.01
    const tag = b.entrances?.find(atWall)
    const path = b.approaches?.find(atWall)
    const evidence = tag ? 'Mapped entrance' : path ? 'Path endpoint' : 'Estimated entrance'
    const node = tag?.[1] ?? path?.[1]
    const door = {
      name: b.name,
      x,
      z,
      yaw,
      arrival: [x + Math.sin(yaw) * d, z + Math.cos(yaw) * d],
      evidence,
      node,
    }
    doors.push(door)
    return door
  })
})
export function nearestDoor([x, z], heading) {
  let nearest,
    best = Infinity
  for (const door of doors) {
    const dx = x - door.x,
      dz = z - door.z
    if (Math.abs(dx) > 5.65 || Math.abs(dz) > 5.65) continue
    const distance = Math.hypot(dx, dz)
    if (distance > 5.65) continue
    // Prefer the doorway in front of the visitor where two entrances share a landing.
    const score = distance + (heading === undefined ? 0 : 1.85 * (1 - Math.cos(heading - door.yaw)))
    if (score < best && dx * Math.sin(door.yaw) + dz * Math.cos(door.yaw) > -0.1) {
      nearest = door
      best = score
    }
  }
  return nearest
}

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const center = (pts) =>
  [0, 1].map((k) => (Math.max(...pts.map((p) => p[k])) + Math.min(...pts.map((p) => p[k]))) / 2)
// Index fixed map geometry once. Narrow-phase tests below retain the original
// polygon and segment equations, including through-passages and holes.
function grid() {
  const cells = new Map()
  const key = (i, j) => i * 65536 + j
  return {
    insert(item, left, top, right, bottom) {
      for (let i = Math.floor(left / 16); i <= Math.floor(right / 16); i++)
        for (let j = Math.floor(top / 16); j <= Math.floor(bottom / 16); j++) {
          const k = key(i, j)
          if (!cells.has(k)) cells.set(k, [])
          cells.get(k).push(item)
        }
    },
    at(x, z) {
      return cells.get(key(Math.floor(x / 16), Math.floor(z / 16)))
    },
  }
}
const campusX = boundary.map((p) => p[0]),
  campusZ = boundary.map((p) => p[1])
const west = Math.min(...campusX),
  east = Math.max(...campusX)
const north = Math.min(...campusZ),
  south = Math.max(...campusZ)
// Only the boundary edges crossing this band can intersect a horizontal ray.
// Retain their original endpoint order so exact vertex hits use the same rule.
const bands = new Map()
for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
  const b = boundary[i][1],
    d = boundary[j][1]
  for (let k = Math.floor(Math.min(b, d) / 8); k <= Math.floor(Math.max(b, d) / 8); k++) {
    if (!bands.has(k)) bands.set(k, [])
    bands.get(k).push([boundary[i][0], b, boundary[j][0], d])
  }
}
export function inside(p, pts) {
  const x = p[0],
    z = p[1]
  let hit = false
  if (pts === boundary) {
    if (x < west || x > east || z < north || z > south) return false
    for (const e of bands.get(Math.floor(z / 8)) || []) {
      if (e[1] > z !== e[3] > z && x < ((e[2] - e[0]) * (z - e[1])) / (e[3] - e[1]) + e[0]) hit = !hit
    }
    return hit
  }
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i],
      b = pts[j]
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit
  }
  return hit
}
export function edges(pts, fn) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      len = dist(a, b)
    if (len > 0.01) fn(a, b, len, Math.atan2(a[1] - b[1], b[0] - a[0]))
  }
}
// Through-passages join the two academic courtyards to the footpaths.
export const passages = { 'CEP Block': 15.2, 'Lab Building': 172 }
export const verticalPassages = { Admin: -183.8, 'Resource Centre': -109.75 }
export function inPassage(name, x, z) {
  const offset = verticalPassages[name] === undefined ? z - passages[name] : x - verticalPassages[name]
  return Math.abs(offset) < (name === 'Resource Centre' ? 5.55 : passageWidth / 2) - 0.15
}
export const passageWidth = 4.4
// One layout drives both the visible OAT tiers and foot contacts. The paired
// radial aisles were gaps through the mesh, up to three metres deep.
const oat = buildings.find((b) => b.name === 'OAT')
export const tiers = []
const stageX = -287.6,
  stageZ = -60.4
for (let row = 0; row < 12; row++) {
  const radius = 12 + row * 1.86
  for (let j = -15; j <= 15; j++) {
    const angle = j * 0.05,
      x = stageX + radius * Math.sin(angle),
      z = stageZ + radius * Math.cos(angle)
    if (!inside([x, z], oat.pts)) continue
    tiers.push({ x, z, radius, angle, height: 0.27 + row * 0.259, aisle: Math.abs(j) === 6 })
  }
}
// Index the same wedges used by the mesh. At a shared edge take the taller
// face, even where the outermost wedge overhangs the outline by a few cm.
const columns = new Map()
for (const tier of tiers) {
  const index = Math.round(tier.angle / 0.05)
  if (!columns.has(index)) columns.set(index, [])
  columns.get(index).push(tier)
}
function tierHeight(x, z) {
  const dx = x - stageX,
    dz = z - stageZ
  if (Math.abs(dx) < 8 && dz > -0.9 && dz < 6.2) return 0.74
  const radius = Math.hypot(dx, dz)
  if (radius < 11 || radius > 33.5) return 0.027
  const angle = Math.atan2(dx, dz)
  let height = 0.027
  for (let i = Math.ceil((angle - 0.0250001) / 0.05); i <= Math.floor((angle + 0.0250001) / 0.05); i++) {
    const column = columns.get(i)
    if (!column) continue
    for (const tier of column) {
      const u = x - tier.x,
        v = z - tier.z,
        c = Math.cos(tier.angle),
        s = Math.sin(tier.angle)
      const depth = Math.abs(u * s + v * c)
      if (depth > 0.93001) continue
      height = Math.max(height, tier.height + (!tier.aisle && depth < 0.38 ? 0.11 : 0) + 0.012)
    }
  }
  return height
}
const nearTheatre = (x, z) => x > -317 && x < -263 && z > -65 && z < -24
export function groundHeight([x, z]) {
  const stair = courtStair(x, z)
  if (stair && !stair.blocked) return 0.027 + stair.height
  if (nearTheatre(x, z)) {
    const height = tierHeight(x, z)
    if (height > 0.027 || inside([x, z], oat.pts)) return height
  }
  if (Math.abs(x - volleyball[0]) < 11.5 && Math.abs(z - volleyball[1]) < 6.5) return 0.027
  if (Math.hypot(x + 79.3, z + 0.8) < 15.15) return 0.04
  const surface = surfaceHeight(x, z)
  // The adjoining stone, asphalt and gravel finishes share the stair datum.
  return surface >= 0.019 && surface <= 0.026 ? 0.027 : surface + 0.004
}
export function walkableStep(from, x, z) {
  if (!nearTheatre(x, z) && !nearTheatre(...from)) return true
  const delta = tierHeight(x, z) - tierHeight(...from)
  return delta < 0.4 && delta > -0.75
}
const solids = [
  ...buildings.filter((b) => !b.roof && b.name !== 'OAT'),
  ...areas.filter((a) => a.kind === 'water'),
]
const buildingsByCell = grid()
for (const b of solids) {
  const [x, z] = center(b.pts)
  b.bounds = [
    x,
    z,
    Math.max(...b.pts.map((p) => Math.abs(p[0] - x))) + 0.2,
    Math.max(...b.pts.map((p) => Math.abs(p[1] - z))) + 0.2,
  ]
  const [, , w, h] = b.bounds
  buildingsByCell.insert(b, x - w, z - h, x + w, z + h)
}
export function blocked(p, camera = false) {
  const [x, z] = p
  const entrance = gateBlocked(x, z)
  if (entrance !== undefined) return entrance
  if (Math.abs(x - stageX) < 8.33 && Math.abs(z - (stageZ - 0.59)) < 0.44) return true
  if (!inside(p, boundary)) return true
  return !!buildingsByCell
    .at(x, z)
    ?.some(
      ({ pts, name, kind, bounds: [a, b, w, h], holes }) =>
        !(camera && kind === 'water') &&
        Math.abs(x - a) < w &&
        Math.abs(z - b) < h &&
        !inPassage(name, x, z) &&
        inside(p, pts) &&
        !holes?.some((r) => inside(p, r)),
    )
}
export function landing(p, unavailable = blocked) {
  if (!unavailable(p)) return [...p]
  for (let r = 0.4; r <= 65; r += r < 8 ? 0.4 : 1.5)
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16,
        q = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r]
      if (!unavailable(q)) return q
    }
  return [18, 0]
}
export const places = [
  { name: 'Main Gate · DA-IICT', point: [0, 0] },
  { name: 'Volleyball court', point: volleyball },
  { name: 'Campus directory', point: mapBoard },
  { name: 'Food Court', point: courtPoint },
  ...[...buildings, ...areas]
    .filter((b) => b.name && b.name !== 'Net House')
    .map((b) => ({
      name: b.name,
      point: center(b.pts),
      pts: b.pts,
      door: b.doors?.[0],
      entrances: b.doors,
    })),
]
const roadsByCell = grid()
const segments = []
for (const path of paths) {
  for (let i = 1; i < path.pts.length; i++) {
    const [a, b] = path.pts[i - 1],
      [c, d] = path.pts[i]
    const u = c - a,
      v = d - b,
      radius = path.road ? 3.4 : 1.2
    const segment = { a, b, u, v, lengthSq: u * u + v * v || 1, radius }
    segments.push(segment)
    const r = radius + 1
    roadsByCell.insert(
      segment,
      Math.min(a, c) - r,
      Math.min(b, d) - r,
      Math.max(a, c) + r,
      Math.max(b, d) + r,
    )
  }
}
export function nearRoad([x, z], margin) {
  const nearby = Math.abs(margin) <= 1 ? roadsByCell.at(x, z) : segments
  if (!nearby) return false
  for (const { a, b, u, v, radius, lengthSq } of nearby) {
    const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / lengthSq))
    if ((a + t * u - x) ** 2 + (b + t * v - z) ** 2 < (radius + margin) ** 2) return true
  }
  return false
}
