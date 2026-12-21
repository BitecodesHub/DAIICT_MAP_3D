import { readFile, writeFile, readdir, access } from 'node:fs/promises'
import { brotliCompressSync, gzipSync, constants } from 'node:zlib'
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
decodeMotion(
  JSON.parse(await readFile(new URL('people/motion.json', dir))),
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
)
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
