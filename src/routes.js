import { blocked, dist, paths, landing, walkableStep } from './ground.js'
import { walkingLane, footZ } from './gate.js'
import { terraceBlocked, courtPoint } from './food.js'

export const arrivals = {
  'Main Gate · DA-IICT': [[1.8, footZ], Math.PI / 2],
  'Food Court': [courtPoint, 1.95],
  OAT: [[-287.6, -39.3], 0],
  'Campus directory': [[-47.55, 3.2], Math.PI],
  'Volleyball court': [[-342, -107.8], -0.88],
  'Lotus Pond': [[-94, -1], -Math.PI / 2],
  Ground: [[-280, -119], 0],
}
export function destination(place) {
  return place.arrival || place.door?.arrival || arrivals[place.name]?.[0] || landing(place.point)
}

export function spatialIndex(trunks, posts) {
  const cells = new Map()
  function add(x, z, r) {
    for (let a = Math.floor(x - r); a <= x + r; a++)
      for (let b = Math.floor(z - r); b <= z + r; b++) {
        const key = a * 2000 + b
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push([x, z, r * r])
      }
  }
  for (const [x, z, size] of trunks) add(x, z, 0.26 * size + 0.24)
  for (const [x, z] of posts) add(x, z, 0.45)
  return (x, z, camera = false) => {
    const props = cells.get(Math.floor(x) * 2000 + Math.floor(z))
    return (
      terraceBlocked(x, z) ||
      blocked([x, z], camera) ||
      !!props?.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r)
    )
  }
}

// A* on a half-metre lattice with a strong preference for mapped paths.
// Cache terrain and edge tests across destination changes. Transient people
// and the moving wicket are deliberately excluded from the static graph.
export function planner(occupied) {
  const width = 900,
    size = width * 1300
  const key = (x, z) => Math.round((x + 380) * 2) + width * Math.round((z + 305) * 2)
  const point = (i) => [(i % width) / 2 - 380, Math.floor(i / width) / 2 - 305]
  const terrain = new Uint8Array(size),
    edges = new Uint8Array(size),
    tested = new Uint8Array(size)
  const cost = new Float32Array(size),
    parent = new Int32Array(size)
  const stops = (x, z) => occupied(x, z) || !walkingLane(x, z)
  const dirs = [1, width + 1, width, width - 1, -1, -width - 1, -width, 1 - width]
  for (const path of [
    ...paths,
    {
      pts: [
        [23, footZ],
        [-51, footZ],
      ],
    },
  ]) {
    const r = path.road ? 5 : 2
    for (let i = 1; i < path.pts.length; i++) {
      const a = path.pts[i - 1],
        b = path.pts[i],
        steps = Math.ceil(dist(a, b) * 3) || 1
      for (let j = 0; j <= steps; j++) {
        const k = key(a[0] + ((b[0] - a[0]) * j) / steps, a[1] + ((b[1] - a[1]) * j) / steps)
        for (let x = -r; x <= r; x++)
          for (let z = -r; z <= r; z++) {
            const idx = k + x + z * width
            terrain[idx] = Math.max(terrain[idx], path.road ? 1 : 2)
          }
      }
    }
  }
  function grade(i) {
    if (terrain[i] < 3) terrain[i] = stops(...point(i)) ? 255 : [12, 5, 4][terrain[i]]
    return terrain[i]
  }
  function clear(a, b) {
    if (!walkableStep(a, ...b)) return false
    const n = Math.ceil(dist(a, b) * 7)
    for (let i = 1; i < n; i++)
      if (stops(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false
    return true
  }
  function nearest(p) {
    const k = key(...p)
    for (let r = 0; r <= 12; r++) {
      let best = Infinity,
        result
      for (let x = -r; x <= r; x++)
        for (let z = -r; z <= r; z++) {
          if (Math.max(Math.abs(x), Math.abs(z)) !== r) continue
          const i = k + x + width * z,
            d = dist(p, point(i))
          if (grade(i) < 255 && d < best && (stops(...p) || clear(p, point(i)))) {
            best = d
            result = i
          }
        }
      if (result !== undefined) return result
    }
  }
  return (from, to) => {
    const start = nearest(from),
      end = nearest(to)
    if (start === undefined || end === undefined) return []
    const goal = point(end)
    cost.fill(Infinity)
    cost[start] = 0
    parent[start] = -1
    const heap = []
    function push(i, g) {
      // Weight the heuristic slightly to avoid exploring whole lawns.
      const entry = { i, g, f: g + dist(point(i), goal) * 9.5 }
      let k = heap.length
      while (k > 0) {
        const j = (k - 1) >> 1
        if (heap[j].f <= entry.f) break
        heap[k] = heap[j]
        k = j
      }
      heap[k] = entry
    }
    function pop() {
      const entry = heap[0],
        last = heap.pop()
      if (heap.length) {
        let k = 0
        while (k * 2 + 1 < heap.length) {
          let j = k * 2 + 1
          if (heap[j + 1]?.f < heap[j].f) j++
          if (heap[j].f >= last.f) break
          heap[k] = heap[j]
          k = j
        }
        heap[k] = last
      }
      return entry
    }
    push(start, 0)
    while (heap.length) {
      const { i, g } = pop()
      if (g !== cost[i]) continue
      if (i === end) {
        const route = []
        for (let k = end; k !== -1; k = parent[k]) route.push(point(k))
        route.reverse()
        if (!stops(...to) && dist(goal, to) > 0.01) route.push(to)
        return route
      }
      for (let j = 0; j < 8; j++) {
        const k = i + dirs[j],
          w = grade(k)
        if (w === 255) continue
        const next = Math.fround(g + w * (j % 2 ? 1.4142 : 1))
        if (cost[k] <= next) continue
        if (!(tested[i] & (1 << j))) {
          tested[i] |= 1 << j
          if (clear(point(i), point(k))) edges[i] |= 1 << j
        }
        if (!(edges[i] & (1 << j))) continue
        parent[k] = i
        cost[k] = next
        push(k, next)
      }
    }
    return []
  }
}
