// World-space upper faces, in metres. Keep contacts and mesh generation
// together so that changing a road finish cannot leave walkers floating.
import paving from './paving.json' with { type: 'json' }
import data from './map.json' with { type: 'json' }
export const lawnLevel = -0.09
export const pavement = {
  boulevard: 0.026,
  apron: 0.026,
  asphalt: 0.026,
  walkways: 0,
  passages: 0.0195,
  entrances: 0.0235,
  gravel: 0.0245,
  terrace: 0.0245,
  kerbs: 0.041,
}
export const areaLevel = (area, index) => (area.kind === 'water' ? 0.005 : -0.06 + (index + 1) * 0.001)

// Index only edges that intersect each one-metre band. Even/odd crossings
// test the outer ring and holes together, including the pond and courtyards.
const bands = new Map()
function index(rings, top) {
  const rows = new Map()
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x, z] = ring[i],
        [u, v] = ring[j]
      if (z === v) continue
      const edge = { x, z, v, slope: (u - x) / (v - z) }
      for (let k = Math.floor(Math.min(z, v)); k < Math.max(z, v); k++) {
        if (!rows.has(k)) rows.set(k, [])
        rows.get(k).push(edge)
      }
    }
  }
  for (const [k, edges] of rows) {
    if (!bands.has(k)) bands.set(k, [])
    let left = Infinity,
      right = -Infinity
    for (const edge of edges) {
      const start = edge.x + (k - edge.z) * edge.slope
      const end = start + edge.slope
      left = Math.min(left, start, end)
      right = Math.max(right, start, end)
    }
    bands.get(k).push({ top, edges, left: left - 1e-6, right: right + 1e-6 })
  }
}
function prepare() {
  for (const [key, height] of Object.entries(pavement)) {
    for (const rings of paving[key]) index(rings, height)
  }
  data.areas.forEach((area, i) => {
    if (area.kind !== 'wood')
      index(
        [area.pts, ...(area.holes || [])],
        area.kind === 'pitch' && !area.name ? 0.024 : areaLevel(area, i),
      )
  })
  for (const row of bands.values()) row.sort((a, b) => b.top - a.top)
}
export function surfaceHeight(x, z) {
  if (!bands.size) prepare()
  for (const { top, edges, left, right } of bands.get(Math.floor(z)) || []) {
    if (x < left || x > right) continue
    let hit = false
    for (const edge of edges) {
      if (edge.z > z !== edge.v > z && x < edge.x + (z - edge.z) * edge.slope) hit = !hit
    }
    if (hit) return top
  }
  return lawnLevel
}
