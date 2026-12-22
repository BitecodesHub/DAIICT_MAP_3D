import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

// A different byte in any asset or its build codec invalidates this pack.
// HTML always revalidates and references the matching immutable bundle.
export function mediaPrefix() {
  const hash = createHash('sha256').update('delta2-v1')
  for (const folder of ['people', 'surfaces']) {
    for (const name of readdirSync('public/' + folder).sort()) {
      if (!/\.(glb|bin|json|webp|png)$/.test(name)) continue
      const path = 'public/' + folder + '/' + name
      hash.update(path).update(readFileSync(path))
    }
  }
  return '/assets/campus-' + hash.digest('hex').slice(0, 16)
}

// Preserve signed 16-bit samples exactly. Adjacent frames typically have
// similar velocities. Group residuals by channel, then separate the high
// bytes so the CDN can compress long runs of zeros.
export function packMotion({ bones, clips }, raw) {
  const width = 3 + bones.length * 4
  const out = Buffer.alloc(raw.length)
  const count = raw.length / 2
  let start = 0
  for (const [frames] of Object.values(clips)) {
    for (let c = 0; c < width; c++) {
      let last = 0,
        delta = 0
      for (let f = 0; f < frames; f++) {
        const value = raw.readInt16LE(2 * (start + f * width + c))
        const diff = ((value - last - delta) << 16) >> 16
        const encoded = (diff << 1) ^ (diff >> 15)
        const i = start + c * frames + f
        out[i] = encoded & 255
        out[i + count] = encoded >> 8
        delta = f === 0 ? 0 : value - last
        last = value
      }
    }
    start += frames * width
  }
  if (start !== count) throw Error('Unexpected motion file size')
  return out
}
