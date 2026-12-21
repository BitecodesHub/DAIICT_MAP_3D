import { sculpt } from './sculpt.mjs'
import { NodeIO, Logger } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune, dedup, textureCompress, meshopt } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
import fs from 'node:fs'
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
await MeshoptEncoder.ready
const dest = process.env.CAST_DIR || 'public/people/'
fs.mkdirSync(dest, { recursive: true })
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f)
  const root = doc.getRoot(),
    id = f.split('/').pop().split('_')[0]
  doc.setLogger(new Logger(Logger.Verbosity.ERROR))
  for (const c of root.listAnimations()) {
    for (const s of c.listSamplers()) {
      s.getInput()?.dispose()
      s.getOutput()?.dispose()
      s.dispose()
    }
    c.dispose()
  }
  const choice = {
    arjun: 'shirt',
    carlos: 'tee',
    priya: 'tee',
    leo: 'tee',
    ethan: 'shirt',
    mia: 'shirt',
    mei: 'tee',
    olivia: 'shirt',
    andre: 'shirt',
    noah: 'shirt',
    luca: 'tee',
    hannah: 'tee',
    daniel: 'shirt',
    aisha: 'shirt',
  }[id]
  for (const n of root.listNodes()) {
    if (!n.getMesh()) continue
    const name = n.getName()
    if (
      ![
        'Body',
        'Hair',
        'Outfit_original',
        'Skin_original',
        'Shoes',
        'Trousers',
        'Top_' + choice,
        'Skin_' + choice,
      ].includes(name)
    ) {
      n.dispose()
      continue
    }
    const m = n.getMesh()
    const names = m.getExtras().targetNames || []
    const keep =
      name === 'Body'
        ? [
            'eyeBlinkLeft',
            'eyeBlinkRight',
            'mouthSmileLeft',
            'mouthSmileRight',
            'jawOpen',
            'browInnerUp',
          ]
        : []
    for (const p of m.listPrimitives()) {
      p.setAttribute('COLOR_0', null).setAttribute('COLOR_1', null)
      p.listTargets().forEach((t, i) => {
        if (!keep.includes(names[i])) {
          p.removeTarget(t)
          t.dispose()
        }
      })
      const mat = p.getMaterial()
      mat.setMetallicRoughnessTexture(null)
      if (name === 'Hair') mat.setAlphaMode('MASK').setAlphaCutoff(0.37)
      if (!['Body', 'Top_tee', 'Top_shirt', 'Outfit_original'].includes(name)) mat.setNormalTexture(null)
      mat.setRoughnessFactor(name === 'Body' ? 0.63 : 0.85)
    }
    const targets = names.filter((x) => keep.includes(x))
    m.setExtras(targets.length ? { targetNames: targets } : {}).setWeights(targets.map(() => 0))
  }
  sculpt(doc)
  await doc.transform(
    prune({ keepAttributes: true }),
    dedup(),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [768, 768],
      quality: 86,
      slots: /^baseColorTexture$/,
    }),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [512, 512],
      quality: 84,
      slots: /^normalTexture$/,
    }),
  )
  await doc.transform(
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 12 }),
  )
  await io.write(dest + id + '.glb', doc)
  console.log(id, Math.round(fs.statSync(dest + id + '.glb').size / 1024))
}
