import { buildings, edges, passages, verticalPassages } from './ground.js'

// Only opaque, continuous exterior walls qualify. Skip passage buildings
// altogether. A sightline to a head above an obstruction must stay visible.
const solids = buildings
  .filter(
    (b) =>
      b.bounds &&
      !b.roof &&
      b.name !== 'OAT' &&
      passages[b.name] === undefined &&
      verticalPassages[b.name] === undefined,
  )
  .map((b) => {
    const segments = []
    edges(b.pts, ([x, z], [u, v], len) => {
      if (len > 0.1) segments.push({ x, z, u, v, nx: (z - v) / len, nz: (u - x) / len })
    })
    return { bounds: b.bounds, segments }
  })

// Each segment and the eye define a wedge. A partial intersection keeps
// the whole character visible, including props beyond the torso.
export function wallOcclusion() {
  const active = []
  let eyeX,
    eyeZ,
    count = 0
  function prepare(eye, range) {
    count = 0
    if (eye.y <= 0 || eye.y > 3.6) return
    eyeX = eye.x
    eyeZ = eye.z
    for (const {
      bounds: [x, z, w, h],
      segments,
    } of solids) {
      if (Math.abs(x - eyeX) > w + range || Math.abs(z - eyeZ) > h + range) continue
      for (const s of segments) {
        const ax = s.x - eyeX,
          az = s.z - eyeZ,
          bx = s.u - eyeX,
          bz = s.v - eyeZ
        const depth = ax * s.nx + az * s.nz
        if (Math.abs(depth) < 0.15 || Math.abs(depth) > range) continue
        const sign = Math.sign(depth)
        const a = sign / Math.sqrt(ax * ax + az * az),
          b = sign / Math.sqrt(bx * bx + bz * bz)
        const wall = (active[count] ??= {})
        count++
        wall.x = s.nx * sign
        wall.z = s.nz * sign
        wall.d = Math.abs(depth)
        wall.leftX = az * a
        wall.leftZ = -ax * a
        wall.rightX = -bz * b
        wall.rightZ = bx * b
      }
    }
  }
  function hidden(p, radius) {
    if (p.y < 0 || p.y + 2.5 > 3.6) return false
    const x = p.x - eyeX,
      z = p.z - eyeZ
    for (let i = 0; i < count; i++) {
      const s = active[i]
      if (
        x * s.x + z * s.z > s.d + radius &&
        x * s.leftX + z * s.leftZ > radius &&
        x * s.rightX + z * s.rightZ > radius
      )
        return true
    }
    return false
  }
  return { prepare, hidden }
}
