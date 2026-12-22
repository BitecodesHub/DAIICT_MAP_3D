// Small first mip levels for the initial frame. They never replace the source
// files, which stream into the same material slots at their original resolution.
import { execFileSync } from 'node:child_process'
import { readdir, writeFile } from 'node:fs/promises'

const dir = 'public/surfaces/'
const levels = {}
for (const name of (await readdir(dir)).sort()) {
  if (!/\.(png|webp)$/.test(name) || /^(pond|sky)\./.test(name)) continue
  const width = name === 'gate-reference.webp' ? 400 : name.endsWith('.png') ? 128 : 64
  const data = execFileSync('cwebp', [
    '-quiet',
    '-q',
    '78',
    '-resize',
    String(width),
    '0',
    dir + name,
    '-o',
    '-',
  ])
  levels[name] = 'data:image/webp;base64,' + data.toString('base64')
}
await writeFile('src/first-frame.json', JSON.stringify(levels) + '\n')
