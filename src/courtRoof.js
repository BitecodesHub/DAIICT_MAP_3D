import * as T from 'three'

// The image resolves the hip lines and clay colour, not individual tiles.
// One repeating material avoids placing thousands of separate roof meshes.
function courses() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const roll = ctx.createLinearGradient(0, 0, 32, 0)
  for (const [x, color] of [
    [0, '#77402f'],
    [0.13, '#bd795d'],
    [0.26, '#d39677'],
    [0.42, '#9b5542'],
    [0.57, '#804734'],
    [1, '#ad654b'],
  ])
    roll.addColorStop(x, color)
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.translate(i * 32, 0)
    ctx.fillStyle = roll
    ctx.fillRect(0, 0, 32, 256)
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = ['#46231515', '#eed5b613', '#82452313'][(i * 7 + j * j) % 3]
      ctx.fillRect(0, j * 64, 32, 64)
      ctx.fillStyle = '#43251988'
      ctx.fillRect(0, j * 64, 32, 3)
      ctx.fillStyle = '#ffe0c738'
      ctx.fillRect(0, j * 64 + 3, 32, 2)
    }
    ctx.restore()
  }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Walk the two eaves in opposite directions. Roof height and hip inset
// are unsurveyed. The eave itself follows every mapped change of direction.
export function courtRoof(scene, outline, height, add) {
  const eave = outline.map(([x, z]) => new T.Vector3(x, height + 0.16, z))
  const mid = (a, b) => eave[a].clone().lerp(eave[b], 0.5)
  const left = mid(2, 18),
    right = mid(5, 16)
  const west = mid(0, 1).lerp(left, 0.32),
    east = mid(11, 13).lerp(right, 0.32)
  for (const v of [west, left, right, east]) v.y += 2.15
  const positions = [],
    uv = []
  function face(a, b, c, axis) {
    const normal = new T.Triangle(a, b, c).getNormal(new T.Vector3())
    if (normal.y < 0) [a, b] = [b, a]
    for (const v of [a, b, c]) {
      positions.push(v.x, v.y, v.z)
      uv.push(v.dot(axis) / 1.54, (v.y - height) * 2.25)
    }
  }
  function slope(start, end, p, q = p) {
    const axis = eave[end].clone().sub(eave[start]).normalize()
    for (let i = start; i < end; i++) face(eave[i], eave[i + 1], p, axis)
    if (p !== q) face(eave[end], q, p, axis)
  }
  slope(0, 1, west)
  slope(1, 2, west, left)
  slope(2, 3, left)
  slope(3, 4, left, right)
  slope(4, 5, right)
  slope(5, 11, right, east)
  slope(11, 13, east)
  slope(13, 16, east, right)
  slope(16, 18, right, left)
  slope(18, 19, left, west)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  const mesh = new T.Mesh(g, new T.MeshLambertMaterial({ map: courses() }))
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  for (const [a, b] of [
    [west, left],
    [left, right],
    [right, east],
    [west, eave[0]],
    [west, eave[1]],
    [east, eave[11]],
    [east, eave[13]],
    [left, eave[2]],
    [right, eave[5]],
  ]) {
    const d = b.clone().sub(a),
      m = a.clone().lerp(b, 0.5)
    add(
      'paint',
      m.x,
      m.y + 0.035,
      m.z,
      d.length() + 0.06,
      0.115,
      0.19,
      '#925841',
      Math.atan2(-d.z, d.x),
      0,
      Math.asin(d.y / d.length()),
    )
  }
}
