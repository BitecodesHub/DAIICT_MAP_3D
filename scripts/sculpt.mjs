// Bake additive expressions into an unquantized Rocketbox glTF-Transform
// document. Run before meshopt. Coordinates are metres in the rest pose.
export function sculpt(doc) {
  const root = doc.getRoot()
  const node = (name) => root.listNodes().find((n) => n.getName() === name)
  // Add clearance between the hem and waistband during hip flexion.
  // Restrict the adjustment to the waist so sleeves and fingers stay put.
  const hip = node('mixamorig:Hips').getWorldTranslation()
  for (const name of ['Trousers', 'Top_shirt', 'Top_tee']) {
    const garment = node(name)
    if (!garment) continue
    const attr = garment.getMesh().listPrimitives()[0].getAttribute('POSITION')
    const pants = name === 'Trousers'
    const seam = (pants ? attr.getMax([]) : attr.getMin([]))[1]
    for (let i = 0; i < attr.getCount(); i++) {
      const [x, y, z] = attr.getElement(i, [])
      if (Math.abs(x) > 0.245) continue
      const weight = Math.max(0, 1 - Math.abs(y - seam) / 0.105)
      if (!weight) continue
      const amount = (pants ? -0.05 : 0.048) * weight
      attr.setElement(i, [x * (1 + amount), y - (pants ? 0 : weight * 0.007), z + (z - hip[2]) * amount])
    }
  }
  const mesh = node('Body').getMesh()
  const [, lip, front] = node('Bip01 LMouthCorner').getWorldTranslation()
  const [, nose, tip] = node('Bip01 MNose').getWorldTranslation()
  const [, eye] = node('mixamorig:LeftEye').getWorldTranslation()
  const channels = ['Jaw', 'Chin', 'Malar', 'Bridge', 'Nostril', 'Mouth', 'Arch', 'Midface']
  for (const p of mesh.listPrimitives()) {
    const positions = p.getAttribute('POSITION')
    const rest = new Float32Array(positions.getCount() * 4)
    const joints = node('Body').getSkin().listJoints()
    const fields = channels.map(() => new Float32Array(positions.getCount() * 3))
    for (let i = 0; i < positions.getCount(); i++) {
      const [x, y, z] = positions.getElement(i, [])
      const bone = joints[p.getAttribute('JOINTS_0').getElement(i, [])[0]].getName()
      rest.set([x, y - lip, z - front, Number(bone.endsWith('Eye'))], i * 4)
      const u = Math.abs(x),
        s = Math.sign(x)
      // Compact falloffs avoid the neckline, hairline, eyes and nostril seams.
      const weight = (cx, cy, cz, w, h, d) =>
        Math.max(0, 1 - ((u - cx) / w) ** 2 - ((y - cy) / h) ** 2 - ((z - cz) / d) ** 2) ** 2
      const put = (n, k, a, b, c) => fields[n].set([s * a * k, b * k, c * k], i * 3)
      put(0, weight(0.055, lip - 0.012, front - 0.04, 0.065, 0.066, 0.1), 0.012, -0.003, 0.002)
      put(1, weight(0, lip - 0.048, front, 0.061, 0.046, 0.069), x * x * 0.75, -0.009, 0.007)
      put(2, weight(0.048, nose - 0.009, front - 0.011, 0.048, 0.042, 0.065), 0.006, 0.002, 0.009)
      put(3, weight(0, nose + 0.004, tip, 0.025, 0.056, 0.043), 0, 0.004, 0.009)
      put(4, weight(0.013, nose - 0.011, tip - 0.008, 0.017, 0.025, 0.031), 0.005, -0.002, 0)
      put(5, weight(0.022, lip, front + 0.008, 0.027, 0.03, 0.049), 0.006, 0.001, 0.002)
      put(6, weight(0.034, eye + 0.023, front, 0.039, 0.018, 0.042), 0.002, 0.004, 0.004)
      put(7, weight(0, lip, front, 0.075, 0.06, 0.086), 0, 0.005, 0.003)
    }
    p.setAttribute(
      '_PORTRAIT',
      doc.createAccessor('Face landmarks', positions.getBuffer()).setType('VEC4').setArray(rest),
    )
    fields.forEach((field, i) => {
      const a = doc.createAccessor(channels[i], positions.getBuffer()).setType('VEC3').setArray(field)
      p.addTarget(doc.createPrimitiveTarget(channels[i]).setAttribute('POSITION', a))
    })
  }
  mesh.setExtras({ targetNames: [...mesh.getExtras().targetNames, ...channels] })
  mesh.setWeights([...mesh.getWeights(), ...channels.map(() => 0)])
}
