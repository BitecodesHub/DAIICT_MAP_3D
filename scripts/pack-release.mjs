import { readFile, writeFile, readdir, access, mkdir, rename } from 'node:fs/promises'
import { brotliCompressSync, gzipSync, constants } from 'node:zlib'
import { mediaPrefix, packMotion } from './media.mjs'
import { deepStrictEqual } from 'node:assert'
import { decodeMotion } from '../src/motion.js'

// Build compressed siblings for sirv. Keep the original for static hosts,
// range requests, and clients that only accept the identity representation.
const dir = new URL('../dist/', import.meta.url)
const required = [
  'index.html',
  'surfaces/pond.webp',
  'credits.txt',
  'surfaces/sky.webp',
  'surfaces/garden.webp',
  'surfaces/gate-reference.webp',
  'people/carlos.glb',
  'people/motion.json',
  'people/motion.bin',
]
for (const path of required) await access(new URL(path, dir))
// Start the renderer and its static module dependencies as soon as the
// HTML is parsed. Preserve the dynamic WebGL capability check before execution.
const entry = new URL('index.html', dir)
const html = await readFile(entry, 'utf8')
const modules = (await readdir(new URL('assets/', dir))).filter((file) =>
  /^(main|scene-core|models|renderer|campus-data)-.+\.js$/.test(file),
)
const preload = modules
  .map((file) => '<link rel="modulepreload" href="/assets/' + file + '" crossorigin>')
  .join('\n    ')
if (!html.includes('rel="modulepreload"'))
  await writeFile(entry, html.replace('</head>', preload + '\n  </head>'))
const bytes = await readFile(new URL('people/motion.bin', dir))
// The browser can recover from interrupted downloads, but a release must
// include every rig and all texture sources, even the optional detail maps.
const rigs = [
  'aisha',
  'andre',
  'arjun',
  'carlos',
  'daniel',
  'ethan',
  'hannah',
  'leo',
  'luca',
  'mei',
  'mia',
  'noah',
  'olivia',
  'priya',
]
for (const name of rigs) {
  const file = await readFile(new URL('people/' + name + '.glb', dir))
  if (file.toString('ascii', 0, 4) !== 'glTF' || file.readUInt32LE(8) !== file.length)
    throw Error('Incomplete rig ' + name)
}
for (const name of [
  'asphalt_02',
  'bark_brown_02',
  'brick_wall_001',
  'grass_ground',
  'grey_plaster_02',
  'rectangular_paving',
  'wood_table_001',
]) {
  await access(new URL('surfaces/' + name + (name === 'wood_table_001' ? '_diff' : '') + '.webp', dir))
  await access(new URL('surfaces/' + name + '_nor_gl.webp', dir))
}
for (const name of [
  'people/LICENSE.txt',
  'surfaces/LEAVES-LICENSE.txt',
  'surfaces/ash.png',
  'surfaces/oak.png',
])
  await access(new URL(name, dir))

// Keep the original motion pair available for unversioned clients and range
// requests. The tour uses the smaller, immutable representation.
const prefix = mediaPrefix()
if (!html.includes(prefix + '/people/carlos.glb') || !html.includes(prefix + '/surfaces/pond.webp'))
  throw Error('Missing versioned media preloads')
const manifest = JSON.parse(await readFile(new URL('people/motion.json', dir)))
const packedManifest = { ...manifest, encoding: 'delta2' }
const encoded = packMotion(manifest, bytes)
const buffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
deepStrictEqual(decodeMotion(packedManifest, buffer(encoded)), decodeMotion(manifest, buffer(bytes)))
const dest = new URL(prefix.slice(1) + '/', dir)
for (const folder of ['surfaces', 'people']) {
  await mkdir(new URL(folder, dest), { recursive: true })
  for (const file of await readdir(new URL(folder, dir))) {
    if (!/\.(webp|png|glb)$/.test(file)) continue
    const path = folder + '/' + file
    await rename(new URL(path, dir), new URL(path, dest))
  }
}
await writeFile(new URL('people/motion.bin', dest), encoded)
await writeFile(new URL('people/motion.json', dest), JSON.stringify(packedManifest))
let raw = 0,
  br = 0
for (const path of await readdir(dir, { recursive: true })) {
  if (process.env.VERCEL === '1' || !/\.(js|css|html|json|svg|txt|bin|hdr)$/.test(path)) continue
  const data = await readFile(new URL(path, dir))
  const packed = brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
  if (packed.length > data.length * 0.95) continue
  await writeFile(new URL(path + '.br', dir), packed)
  await writeFile(new URL(path + '.gz', dir), gzipSync(data))
  raw += data.length
  br += packed.length
}
if (raw) console.log('Compressed resources (KiB)', Math.round(raw / 1024), '→', Math.round(br / 1024))
