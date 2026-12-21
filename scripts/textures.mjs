// Offline asset packing. Uses the cwebp CLI. Originals stay outside the
// public deployment. Preserve pixel dimensions and alpha-tested leaf maps.
import { readFile, readdir, stat } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { FloatType } from 'three'

const out = 'public/surfaces/'
let raw = 0,
  packed = 0
for (const file of await readdir('artwork')) {
  const path = 'artwork/' + file
  if (file === 'gate-reference.png') {
    // Match facade() UVs. Keep a margin for filtered texture samples.
    const target = out + 'gate-reference.webp'
    execFileSync('cwebp', [
      '-quiet', '-lossless', '-crop', '0', '264', '1200', '240', path, '-o', target,
    ])
    console.log('Gate texture (bytes)', (await stat(path)).size, '→', (await stat(target)).size)
    continue
  }
  if (!file.endsWith('.jpg') && !file.endsWith('.hdr')) continue
  raw += (await stat(path)).size
  const target = out + file.split('.')[0] + '.webp'
  if (file === 'sky.hdr') {
    // Store the exact response curve used by the sky shader. Transporting
    // unbounded raw radiance costs >5 MB and needs a JS decoder on the phone.
    const bytes = await readFile(path)
    const { width, height, data } = new HDRLoader()
      .setDataType(FloatType)
      .parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    const rgb = Buffer.alloc(width * height * 3)
    for (let p = 0; p < width * height; p++) {
      for (let i = 0; i < 3; i++) {
        const value = data[p * 4 + i]
        rgb[p * 3 + i] = Math.round((255 * value) / (value + 0.68))
      }
    }
    const input = Buffer.concat([Buffer.from('P6\n' + width + ' ' + height + '\n255\n'), rgb])
    execFileSync('cwebp', ['-quiet', '-lossless', '-o', target, '--', '-'], { input })
  } else {
    execFileSync('cwebp', [
      '-quiet',
      '-q',
      file.includes('_nor_gl') ? '93' : '90',
      '-m',
      '5',
      '-sharp_yuv',
      path,
      '-o',
      target,
    ])
  }
  packed += (await stat(target)).size
}
console.log('Texture payload (KiB)', Math.round(raw / 1024), '→', Math.round(packed / 1024))
