import { media } from './media.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { areas, buildings, paths, boundary, mapBoard, lawSchool, places } from './ground.js'
import { surfaceImage } from './materials.js'
import { footZ, roadHalfWidth, gateController } from './gate.js'

// Sample the supplied front elevation directly on the sign, pitched tiles
// and individual masonry bays. Keep structures and moving parts in 3D.
function facade(scene) {
  const texture = surfaceImage(media + '/surfaces/gate-reference.webp')
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  // The lossless texture spans rows 264–503 of the 1200 × 650 reference.
  const v = (row) => 1 - (row - 264) / 240
  const surfaces = []
  function panel(x, y, z, w, h, left, top, right, bottom) {
    const plane = new T.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, y, z)
    const uv = plane.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (left + uv.getX(i) * (right - left)) / 1200,
        v(bottom + uv.getY(i) * (top - bottom)),
      )
    surfaces.push(plane.toNonIndexed())
  }
  function roof() {
    const corners = [
      [0.55, 3.8, 11.49],
      [0.55, 3.8, 4.8],
      [-4.58, 3.8, 4.8],
      [-4.58, 3.8, 11.49],
    ]
    for (let i = 0; i < 4; i++) {
      const face = new T.BufferGeometry()
      face.setAttribute(
        'position',
        new T.Float32BufferAttribute([...corners[i], ...corners[(i + 1) % 4], -1.6, 5.29, 8.15], 3),
      )
      face.setAttribute(
        'uv',
        new T.Float32BufferAttribute(
          [159 / 1200, v(324), 411 / 1200, v(324), 325 / 1200, v(283)],
          2,
        ),
      )
      face.computeVertexNormals()
      surfaces.push(face)
    }
    const finish = new T.Mesh(
      mergeGeometries(surfaces),
      new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide }),
    )
    finish.material.color.setRGB(2.25, 2.13, 1.96)
    finish.castShadow = finish.receiveShadow = true
    scene.add(finish)
    surfaces.forEach((part) => part.dispose())
  }
  return { panel, roof }
}

// Proportions from the supplied 1200 × 650 view. Depths and movement
// are inferred. The wicket travels left and the two road panels stack
// behind the name wall, leaving the pedestrian path clear at all times.
export function entrance({ scene, box, add, lamps, posts, bush }) {
  const plaster = new T.Color('#fff5e4').multiplyScalar(2.95),
    metal = '#adc6d5'
  const painted = (...args) => add('paint', ...args)
  const { panel, roof } = facade(scene)
  // South cabin with a deep reveal, closed shutter and open barred section.
  painted(-2.15, 1.79, 8.15, 3.68, 3.58, 6.08, plaster)
  painted(-0.143, 0.633, 8.15, 0.34, 1.266, 6.08, plaster)
  painted(-0.143, 3.003, 8.15, 0.34, 1.156, 6.08, plaster)
  painted(-0.143, 1.8455, 5.7, 0.34, 1.159, 1.18, plaster)
  painted(-0.143, 1.8455, 10.95, 0.34, 1.159, 0.48, plaster)
  painted(-0.285, 1.85, 8.5, 0.08, 1.18, 4.43, '#302e26')
  painted(-0.18, 1.803, 8.97, 0.08, 1.074, 3.32, new T.Color('#fbf7ea').multiplyScalar(2.4))
  add('window', -0.2, 1.804, 6.8, 0.061, 1.07, 0.96, '#26382e')
  for (const z of [6.43, 6.59, 6.78, 7.29]) painted(-0.078, 1.846, z, 0.055, 1.15, 0.045, plaster)
  painted(-0.08, 1.247, 8.5, 0.27, 0.049, 4.46, '#c8bcaa')
  painted(-2.015, 3.689, 8.15, 5.18, 0.222, 6.76, plaster)
  painted(0.36, 0.096, 8.49, 0.36, 0.15, 5.26, '#b5a58f')
  for (let j = 0; j < 18; j++)
    painted(0.56, 0.1, 5.96 + j * 0.295, 0.06, 0.139, 0.28, j % 2 ? '#d3c7ad' : '#bbb19a')
  for (const z of [5.82, 8.15, 10.48]) add('bulb', 0.35, 3.558, z, 0.17, 0.05, 0.22, '#fff7e2')
  add('box', 0.36, 3.29, 5.15, 0.3, 0.116, 0.14, plaster, 0, 0, -0.37)
  painted(0.487, 3.237, 5.15, 0.047, 0.094, 0.11, '#232e31')
  painted(0.29, 3.44, 5.15, 0.05, 0.25, 0.05, metal)
  // Opposite wall, with an inset nameplate and narrow frame.
  painted(-0.226, 1.828, -7.17, 0.41, 3.656, 6.46, plaster)
  painted(0.036, 0.652, -7.17, 0.116, 1.304, 6.46, plaster)
  painted(0.036, 3.09, -7.17, 0.116, 1.13, 6.46, plaster)
  painted(0.036, 1.9145, -4.55, 0.116, 1.221, 1.22, plaster)
  painted(0.036, 1.9145, -10.14, 0.116, 1.221, 0.52, plaster)
  panel(-0.013, 1.915, -7.52, 4.73, 1.235, 850, 384, 1053, 436)

  // Capped stone boundary with forked steel uprights and wire coils.
  const wires = []
  for (const side of [-1, 1]) {
    const start = side > 0 ? 11.18 : 10.395
    const bay = (22 - start) / 5
    for (let j = 0; j < 5; j++) {
      const z = side * (start + bay * (j + 0.5))
      box(-0.22, 1.13, z, 0.43, 2.26, bay + 0.002, '#a68f78')
      panel(0.006, 1.14, z, bay, 2.215, 1078, 398, 1197, 482)
      box(-0.18, 1.132, z + side * bay * 0.5, 0.51, 2.264, 0.15, '#cfbda5')
      box(0, 2.71, z, 0.046, 0.85, 0.044, metal)
      for (const sign of [-1, 1])
        add('box', sign * 0.097, 3.234, z, 0.033, 0.43, 0.034, metal, 0, 0, -sign * 0.48)
    }
    const z = (side * (start + 22)) / 2
    box(-0.21, 2.27, z, 0.57, 0.115, 22 - start, '#dccbb9')
    for (let j = 0; j < 6; j++) box(0, 2.41 + j * 0.156, z, 0.013, 0.013, 22 - start, '#696d6a')
    const coil = []
    for (let j = 0; j <= 320; j++) {
      const a = (j * Math.PI) / 8
      coil.push(
        new T.Vector3(
          0.242 * Math.cos(a),
          3.31 + 0.232 * Math.sin(a),
          side * (start + (j * (22 - start)) / 320),
        ),
      )
    }
    wires.push(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 320, 0.009, 4, false))
  }
  scene.add(new T.Mesh(mergeGeometries(wires), new T.MeshLambertMaterial({ color: '#6f7474' })))
  wires.forEach((part) => part.dispose())
  roof()
  const steel = new T.MeshStandardMaterial({ color: metal, roughness: 0.56, metalness: 0.13 })
  steel.color.multiplyScalar(1.68)
  function grille(x, z, width, count, frame) {
    const parts = []
    const rail = (y, d, w, h, depth) => parts.push(new T.BoxGeometry(w, h, depth).translate(0, y, d))
    for (const side of [-1, 1]) {
      rail(1.01, (side * (width - frame)) / 2, 0.087, 1.84, frame)
      rail(1.01 + (side * (1.84 - frame)) / 2, 0, 0.083, frame, width - 2 * frame)
    }
    for (let i = 1; i <= count; i++)
      rail(1.01, (width - 2 * frame) * (i / (count + 1) - 0.5), 0.029, 1.84 - 2 * frame, 0.026)
    for (const side of [-1, 1]) {
      parts.push(
        new T.CylinderGeometry(0.04, 0.04, 0.055, 12)
          .rotateZ(Math.PI / 2)
          .translate(0, 0.077, side * (width / 2 - 0.13)),
      )
    }
    const leaf = new T.Mesh(mergeGeometries(parts), steel)
    parts.forEach((part) => part.dispose())
    leaf.position.set(x, 0, z)
    leaf.castShadow = leaf.receiveShadow = true
    scene.add(leaf)
    return leaf
  }
  for (const side of [-1, 1]) {
    painted(-0.066, 0.974, side * 3.755, 0.222, 1.948, 0.204, metal)
    for (const y of [0.386, 1.593]) box(-0.25, y, side * 3.625, 0.394, 0.118, 0.177, '#465765')
  }
  // Narrow recessed tracks underneath the rollers. The long track
  // continues past the midpoint to the far pocket on the sign side.
  for (const [x, from, to] of [
    [0.128, 3.89, 6.32],
    [-0.505, -7.55, 3.6],
    [-0.625, -7.55, 0],
  ]) {
    painted(x, 0.031, (from + to) / 2, 0.045, 0.013, to - from, '#746c63')
  }
  const wicket = grille(0.128, footZ, 1.157, 10, 0.047)
  const left = grille(-0.505, roadHalfWidth / 2, roadHalfWidth - 0.018, 31, 0.09)
  const right = grille(-0.625, -roadHalfWidth / 2, roadHalfWidth - 0.018, 31, 0.09)

  // Narrow median with paired curved street lights.
  box(-36, 0.069, 0.5, 43, 0.14, 0.87, '#c4b59e')
  box(-36, 0.143, 0.5, 42.85, 0.025, 0.66, '#815c47')
  for (const u of [-17.4, -19.6, -21.8, -24, -26.2, -28.4]) {
    posts.push([u, 0.5])
    add('trunk', u, 0.354, 0.5, 0.54, 0.42, 0.54, '#a1573c', 0, Math.PI)
    add('disk', u, 0.55, 0.5, 0.59, 0.078, 0.59, '#c97952')
    bush(u, 0.815, 0.5, 0.6)
  }
  const lampMetal = new T.MeshLambertMaterial({ color: '#e3e6e5' })
  for (const u of [-16, -30, -44, -56]) {
    posts.push([u, 0.5])
    add('disk', u, 3.2, 0.5, 0.148, 6.4, 0.148, '#ccd2d3')
    for (const side of [-1, 1]) {
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(u, 5.7, 0.5),
        new T.Vector3(u, 7.37, 0.5 + side * 0.43),
        new T.Vector3(u, 7.66, 0.5 + side * 2.56),
      )
      const arm = new T.Mesh(new T.TubeGeometry(curve, 12, 0.043, 7, false), lampMetal)
      scene.add(arm)
      add('bulb', u, 7.66, 0.5 + side * 2.72, 0.27, 0.112, 0.76, '#fff5d6')
      lamps.push([u, 0.5 + side * 2.72, 7.66])
    }
  }
  return gateController((foot, road) => {
    wicket.position.z = footZ + 1.27 * foot
    left.position.z = roadHalfWidth / 2 - (2 * roadHalfWidth + 0.35) * road
    right.position.z = -roadHalfWidth / 2 - (roadHalfWidth + 0.35) * road
  })
}

// OSM node 13013298560. Draw from the same world data as the walkable
// map, oriented with the entrance at the bottom as on the campus sign.
export function directory({ scene, posts, box }) {
  const [x, z] = mapBoard
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 700
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f6f2df'
  ctx.fillRect(0, 0, 1200, 700)
  ctx.save()
  ctx.translate(489, 578)
  ctx.scale(-1.43, 1.43)
  function trace(pts, c, width) {
    ctx.beginPath()
    for (const [u, v] of pts) ctx.lineTo(v, u)
    if (width) {
      ctx.strokeStyle = c
      ctx.lineWidth = width
      ctx.stroke()
    } else {
      ctx.fillStyle = c
      ctx.fill()
    }
  }
  trace(boundary, '#c7d59e')
  for (const a of areas) trace(a.pts, a.kind === 'water' ? '#7fb3c7' : '#afc391')
  for (const p of paths) trace(p.pts, '#fffbec', p.road ? 6 : 2)
  for (const b of buildings) {
    trace(b.pts, '#93665b')
    for (const h of b.holes) trace(h, '#dce4b5')
  }
  ctx.restore()
  ctx.fillStyle = '#22394c'
  ctx.font = 'bold 26px Arial'
  ctx.fillText('DHIRUBHAI AMBANI UNIVERSITY', 38, 663)
  ctx.font = 'bold 21px Arial'
  ctx.fillText('CAMPUS MAP', 948, 60)
  // Letter keys on the university handbook plan (2026–27, p. 36).
  // Grouped markers use an existing building in that group as the anchor.
  const legend = [
    ['A', 'Admin'],
    ['B', 'Faculty Block 4'],
    ['C', 'Faculty Block 3'],
    ['D', 'Faculty Block 2'],
    ['E', 'Faculty Block 1'],
    ['F', 'Resource Centre'],
    ['G', 'CEP Block'],
    ['H', 'Lab Building'],
    ['I', 'Lecture Theatre 1'],
    ['J', 'Lecture Theatre 2'],
    ['K', 'Lecture Theatre 3'],
    ['L', 'A Wing', 'Boys’ hostel'],
    ['M', 'Cafeteria Building', 'Canteen'],
    ['N', 'Food Court'],
    ['O', 'Student Activity Center 1', 'SAC 1'],
    ['P', lawSchool, 'Law & Placement'],
    ['Q', 'House of Residence Women', 'Girls’ hostel'],
    ['R', 'Faculty Residence 2', 'Bungalows'],
    ['T', 'DG Room', 'DG room / substation'],
  ]
  for (const [i, [key, name, label = name]] of legend.entries()) {
    const [u, v] = places.find((place) => place.name === name).point
    const a = 489 - v * 1.43,
      b = 578 + u * 1.43
    ctx.fillStyle = '#173d47'
    ctx.beginPath()
    ctx.arc(a, b, 13, 0, 7)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.font = 'bold 15px Arial'
    ctx.fillText(key, a, b + 5)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#22394c'
    ctx.font = '17px Arial'
    ctx.fillText(key + '   ' + label, 939, 98 + 30 * i, 244)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const face = new T.Mesh(new T.PlaneGeometry(3.2, 1.87), new T.MeshLambertMaterial({ map: tex }))
  face.position.set(x, 1.54, z - 0.071)
  face.rotation.y = Math.PI
  scene.add(face)
  box(x, 1.54, z, 3.34, 2, 0.128, '#383e3c')
  for (const s of [-1, 1]) box(x + s * 1.62, 1.38, z, 0.08, 2.75, 0.08, '#474a47')
  for (let i = -3; i <= 3; i++) posts.push([x + i * 0.51, z])
}
