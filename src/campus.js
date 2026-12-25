import { courtRoof } from './courtRoof.js'
import { staticBatches, terrainTiles } from './visibility.js'
import { buildCourt, courtTexture } from './court.js'
import { pavement, areaLevel, lawnLevel } from './surfaces.js'
import paving from './paving.json' with { type: 'json' }
import { entrance, directory } from './entrance.js'
import { landmarks } from './landmarks.js'
import { grove } from './grove.js'
import { glazing, surface, pools, contactShadows } from './materials.js'
import { pondSurface } from './pond.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  boundary,
  paths,
  areas,
  buildings,
  doors,
  edges,
  inside,
  center,
  passages,
  passageWidth,
  verticalPassages,
  nearRoad,
  volleyball,
} from './ground.js'

export function sign(text, width, height, bg = '#172941', ink = '#fff6dd', sub = '') {
  const c = document.createElement('canvas')
  c.width = width < 0.8 ? 256 : 1024
  c.height = Math.round((c.width * height) / width)
  const ctx = c.getContext('2d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold ' + c.height * (sub ? 0.46 : 0.56) + 'px Arial'
  ctx.fillText(text, c.width / 2, c.height * (sub ? 0.36 : 0.54), c.width * 0.93)
  if (sub) {
    ctx.font = 'bold ' + c.height * 0.26 + 'px Arial'
    ctx.fillText(sub, c.width / 2, c.height * 0.77, c.width * 0.92)
  }
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 12
  return new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }),
  )
}

export function buildCampus(scene) {
  const batches3D = staticBatches(scene)
  const { bush, finish, trunks } = grove(scene, batches3D)
  const lamps = []
  const posts = []
  const lawn = surface('grass_ground', 4.2, [2.15, 4.15, 2.2], true)
  const stone = surface('grey_plaster_02', 8.6, [3.6, 4.0, 4.85], true)
  // Printed wraps and enamel give the counter fittings a readable close-up finish.
  const wrap = document.createElement('canvas')
  wrap.width = 256
  wrap.height = 128
  const ink = wrap.getContext('2d')
  ink.fillStyle = '#ffffff'
  ink.fillRect(0, 0, 256, 128)
  ink.fillStyle = '#777777'
  for (const y of [8, 15, 105, 113]) ink.fillRect(0, y, 256, 3)
  ink.font = 'bold 15px Arial'
  ink.textAlign = 'center'
  for (const x of [64, 192]) {
    ink.fillText('200 ml', x, 58)
    for (let j = 0; j < 4; j++) ink.fillRect(x - 28, 68 + j * 6, 56 - j * 5, 2)
  }
  const wrapMap = new T.CanvasTexture(wrap)
  wrapMap.colorSpace = T.SRGBColorSpace
  wrapMap.anisotropy = 8
  const finishes = {
    enamel: new T.MeshPhongMaterial({ shininess: 26, specular: 0x30393c }),
    bottleShoulder: new T.MeshPhongMaterial({ shininess: 32, specular: 0x333333 }),
    bottleLabel: new T.MeshPhongMaterial({ map: wrapMap, shininess: 12, specular: 0x161616 }),
    wood: surface(courtTexture('wood'), 1.32, [1.53, 1.79, 2.14]),
    sheet: new T.MeshPhongMaterial({
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      shininess: 18,
    }),
    net: new T.MeshLambertMaterial({
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    path: surface('rectangular_paving', 2.8, [1.75, 1.79, 1.94]),
    box: surface('grey_plaster_02', 3.1, [3.72, 4.2, 5.05]),
  }
  let seed = 2345
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const shapes = {
    box: new T.BoxGeometry(),
    trunk: new T.CylinderGeometry(0.38, 0.5, 1, 7),
    disk: new T.CylinderGeometry(0.5, 0.5, 1, 24),

    enamel: new T.BoxGeometry(),
    bottleShoulder: new T.CylinderGeometry(0.26, 0.5, 1, 16),
    bottleLabel: new T.CylinderGeometry(0.5, 0.5, 1, 16),
    wood: new T.BoxGeometry(),
    sheet: new T.BoxGeometry(),
    net: new T.BoxGeometry(),
    path: new T.BoxGeometry(),
    petal: new T.SphereGeometry(0.5, 8, 6),
    window: new T.BoxGeometry(),
    paint: new T.BoxGeometry(),
    bulb: new T.BoxGeometry(),
  }
  const batches = {},
    matrix = new T.Object3D()
  function add(type, x, y, z, w, h, d, color, angle = 0, tilt = 0, roll = 0) {
    matrix.position.set(x, y, z)
    matrix.rotation.set(tilt, angle, roll)
    matrix.scale.set(w, h, d)
    matrix.updateMatrix()
    ;(batches[type] ??= []).push([matrix.matrix.clone(), new T.Color(color)])
  }
  const box = (...args) => add('box', ...args)
  const brick = [],
    walls = [],
    floors = []
  function polygon({ pts, holes = [] }, height, base, color, target = height ? walls : floors) {
    const ring = (points) => points.map(([x, z]) => new T.Vector2(x, -z))
    const shape = new T.Shape(ring(pts))
    shape.holes = holes.map((r) => new T.Path(ring(r)))
    const geo = height
      ? new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
      : new T.ShapeGeometry(shape).toNonIndexed()
    geo.rotateX(-Math.PI / 2).translate(0, base, 0)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    const tint = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    target.push(geo)
  }
  const sites = landmarks({
    add,
    box,
    sign,
    scene,
    polygon: (b, h, y, color) => polygon(b, h, y, color, brick),
    bush,
    posts,
  })
  const land = new T.PlaneGeometry(1800, 1800, 260, 260).rotateX(-Math.PI / 2)
  const colors = new Float32Array(land.attributes.position.count * 3)
  const grassTint = new T.Color('#a5c294'),
    earthTint = new T.Color('#ffb6ac')
  for (let i = 0; i < land.attributes.position.count; i++) {
    const x = land.attributes.position.getX(i),
      z = land.attributes.position.getZ(i)
    const noise = 0.86 + random() * 0.18 + 0.07 * Math.cos(x * 0.15) * Math.sin(z * 0.1)
    const grass = inside([x, z], boundary)
    const tint = grass ? grassTint : earthTint
    colors[3 * i] = tint.r * noise
    colors[3 * i + 1] = tint.g * noise
    colors[3 * i + 2] = tint.b * noise
  }
  land.setAttribute('color', new T.BufferAttribute(colors, 3))
  scene.add(...terrainTiles(land, lawn, lawnLevel))

  for (const [areaIndex, area] of areas.entries()) {
    if (area.kind === 'wood') continue
    polygon(
      area,
      0,
      areaLevel(area, areaIndex),
      { water: '#409996', garden: '#abc289', parking: '#ad9f8c', pitch: '#9fc983' }[area.kind] || '#8ca365',
    )
    if (area.kind === 'pitch' && !area.name) {
      sites.court(area)
      continue
    }
    if (area.kind === 'pitch') {
      add('path', -280, 0.007, -170, 3.4, 0.033, 20.12, '#cebb88')
      for (const side of [-1, 1])
        for (let n = -1; n < 2; n++) box(-280 + n * 0.11, 0.36, -170 + side * 9, 0.04, 0.72, 0.04, '#d8bd8c')
      const [x, z] = center(area.pts),
        w = Math.max(...area.pts.map((p) => Math.abs(p[0] - x))) * 1.5
      const d = Math.max(...area.pts.map((p) => Math.abs(p[1] - z))) * 1.4
      for (const s of [-1, 1]) {
        box(x + (s * w) / 2, 0.01, z, 0.16, 0.03, d, '#f4ecd5')
        box(x, 0.01, z + (s * d) / 2, w, 0.03, 0.16, '#f4ecd5')
        for (const end of [-1, 1]) box(x + (s * w) / 2, 1.2, z + end * 3.5, 0.15, 2.4, 0.15, 'white')
        box(x + (s * w) / 2, 2.4, z, 0.15, 0.15, 7, 'white')
      }
      box(x, 0.01, z, 0.16, 0.03, d, 'white')
    }
  }
  // The handbook places the sand court between SAC-1 and the field.
  // A regulation court fits the clearing. Its line positions are estimated.
  {
    const [x, z] = volleyball
    box(x, 0.002, z, 23, 0.044, 13, '#dbbd8a')
    for (const side of [-1, 1]) {
      box(x + 9 * side, 0.03, z, 0.05, 0.01, 9, '#fffafa')
      box(x, 0.03, z + 4.5 * side, 18, 0.01, 0.05, '#fffafa')
      box(x, 1.28, z + 5.25 * side, 0.087, 2.56, 0.087, '#546077')
      posts.push([x, z + 5.25 * side])
    }
    for (let i = -49; i <= 49; i++) box(x, 1.92, z + 0.1 * i, 0.012, 1, 0.012, '#464439')
    for (let i = 0; i <= 10; i++)
      box(x, 1.42 + 0.1 * i, z, 0.018, i === 10 ? 0.066 : 0.012, 10.5, i === 10 ? '#fffaf1' : '#4c4b45')
    for (let i = -9; i <= 9; i++) posts.push([x, z + i * 0.54])
  }
  // Practice lanes on the west side of the ground. The aerial strip
  // indicates their extent, while pole spacing and net height are inferred.
  {
    const x = -337,
      z = -186
    for (let i = -1; i <= 1; i++) {
      box(x + 3.34 * i, 0.004, z, 3.22, 0.036, 19.7, '#b2a581')
      box(x + i * 3.34, 0.028, z - 7.8, 2.32, 0.012, 0.058, '#faf6ea')
    }
    for (let i = -1.5; i <= 1.5; i++) {
      const u = x + i * 3.34
      for (let j = -2; j <= 2; j++) add('disk', u, 1.87, z + j * 5, 0.069, 3.74, 0.069, '#495953')
      for (let j = 0; j <= 40; j++) posts.push([u, z - 10 + j * 0.5])
      for (let j = 0; j < 29; j++) box(u, 0.12 + j * 0.127, z, 0.009, 0.009, 20, '#4d5c4f')
      for (let j = -80; j <= 80; j++) box(u, 1.86, z + j * 0.125, 0.009, 3.65, 0.009, '#4d5c4f')
    }
  }
  function lamp(x, z, angle) {
    if (nearRoad([x, z], 0.24)) return
    posts.push([x, z])
    add('trunk', x, 3.4, z, 0.21, 6.8, 0.21, '#353536')
    box(x + Math.cos(angle) * 0.9, 6.74, z - Math.sin(angle) * 0.9, 1.85, 0.11, 0.12, '#303137', angle)
    lamps.push([x + Math.cos(angle) * 1.78, z - Math.sin(angle) * 1.78])
    add('bulb', x + Math.cos(angle) * 1.78, 6.67, z - Math.sin(angle) * 1.78, 1, 0.16, 0.42, '#fff2ba', angle)
  }
  // Each top surface belongs to one finish, including intersections and
  // rounded corners. The partition is baked by scripts/paving.py.
  const asphalt = [],
    gravel = [],
    apron = [],
    pavingStones = []
  for (const [layer, tint, group] of [
    ['boulevard', '#c5c1bb', pavingStones],
    ['apron', '#ffffff', apron],
    ['asphalt', '#ffffff', asphalt],
    ['walkways', '#ffffff', pavingStones],
    ['passages', '#ede2ca', pavingStones],
    ['entrances', '#ece1cd', pavingStones],
    ['gravel', '#ffffff', gravel],
    ['terrace', '#c4b397', pavingStones],
    ['kerbs', '#bdb8ad', walls],
  ]) {
    for (const [pts, ...holes] of paving[layer])
      polygon({ pts, holes }, pavement[layer] + 0.1, -0.1, tint, group)
  }

  for (const { pts, road } of paths) {
    if (!road || pts.some(([x, z]) => x > 0 && Math.abs(z) < 1)) continue
    const w = 6.4
    let next = 12
    edges(pts, ([a, b], _, l, r) => {
      while (next < l) {
        const lx = a + Math.cos(r) * next + Math.sin(r) * (w / 2 + 0.6),
          lz = b - Math.sin(r) * next + Math.cos(r) * (w / 2 + 0.6)
        if (lx < -62 || Math.abs(lz) > 10) lamp(lx, lz, r + Math.PI / 2)
        next += 27
      }
      next -= l
    })
  }
  // Join the straight stone bays on both sides to the surveyed perimeter.
  const perimeter = boundary.filter(([x, z]) => Math.abs(x) > 6 || Math.abs(z) > 22)
  edges([[0, 22], ...perimeter, [0, -22]], ([x, z], [a, b], l, r) => {
    box((x + a) / 2, 1.05, (z + b) / 2, l, 2.1, 0.33, '#c7b797', r)
    box((x + a) / 2, 2.1, (z + b) / 2, l, 0.13, 0.46, '#9f9078', r)
  })
  function shelterPost(x, z, h, width, colour, angle) {
    // A shared vertex can be a mapped entrance, not a support column.
    if (doors.some((d) => Math.hypot(d.x - x, d.z - z) < 1.55)) return
    posts.push([x, z])
    box(x, h / 2, z, width, h, width, colour, angle)
  }
  for (const building of buildings) {
    const { pts, holes, name, roof, levels } = building
    if (name === 'OAT') {
      sites.theater(building)
      continue
    }
    const residence = /Wing|L & M|Residence Women/.test(name)
    const lecture = name.startsWith('Lecture Theatre')
    const academic = /Faculty Block|CEP|Lab Building|Admin/.test(name)
    const utility = /Substation|DG Room|Clinic|NesCafe|Net House/.test(name)
    const floorsCount = residence ? Math.max(3, levels) : utility ? 1 : levels
    const library = name === 'Resource Centre'
    const h = roof ? 3.2 : library ? 5.55 : floorsCount * 3.65
    const plaster = residence
      ? '#fff9f2'
      : academic
        ? '#fcffff'
        : lecture
          ? '#ebe2ce'
          : library
            ? '#e9e2d4'
            : '#e6dfce'
    const vertical = verticalPassages[name] !== undefined
    const cut = vertical ? verticalPassages[name] : passages[name]
    const width = library ? 11.1 : passageWidth
    const coord = (x, z) => (vertical ? x : z)
    if (cut) {
      polygon(building, h - 3.13, 3.13, plaster)
      for (const side of [-1, 1]) {
        const line = cut + (side * width) / 2,
          hits = []
        for (const ring of [pts, ...holes])
          edges(ring, ([x, z], [a, b]) => {
            if (vertical) {
              if (x > line !== a > line) hits.push(z + ((b - z) * (line - x)) / (a - x))
              return
            }
            if (z > line !== b > line) hits.push(x + ((a - x) * (line - z)) / (b - z))
          })
        hits.sort((a, b) => a - b)
        for (let i = 0; i < hits.length; i += 2) {
          const x = (hits[i] + hits[i + 1]) * 0.5
          if (vertical) {
            box(line, 1.565, x, 0.15, 3.13, hits[i + 1] - hits[i], plaster)
            add('bulb', line - side * 1.87, 3.075, x, 0.22, 0.085, 1.2, '#ffffea')
            continue
          }
          box(x, 1.565, line, hits[i + 1] - hits[i], 3.13, 0.15, plaster)
          add('bulb', x, 3.075, line - side * 1.87, 1.2, 0.085, 0.22, '#ffffea')
        }
      }
    } else if (!roof) polygon(building, h, 0, plaster)
    const greenhouse = name === 'Net House'
    const cafeteria = name === 'Cafeteria Building'
    if (building.parkingGable) {
      // The mapped rectangular parking roofs have a ridge parallel to
      // the long sides. Pitch is estimated, edge spans use the source points.
      const [cx, cz] = center(pts)
      const [a, b, c] = pts
      const ab = Math.hypot(a[0] - b[0], a[1] - b[1])
      const bc = Math.hypot(c[0] - b[0], c[1] - b[1])
      const end = ab > bc ? a : c
      const angle = Math.atan2(b[1] - end[1], end[0] - b[0])
      const half = Math.min(ab, bc) / 2
      const slope = 0.18
      const rise = half * Math.tan(slope)
      for (const side of [-1, 1]) {
        const offset = (side * half) / 2
        add(
          'paint',
          cx + offset * Math.sin(angle),
          h + rise / 2,
          cz + offset * Math.cos(angle),
          Math.max(ab, bc),
          0.13,
          half / Math.cos(slope),
          '#c4cace',
          angle,
          side * slope,
        )
      }
      box(cx, h + rise, cz, Math.max(ab, bc), 0.15, 0.18, '#899599', angle)
    } else if (cafeteria) {
      polygon(building, 0.15, h, '#e0daca')
      courtRoof(scene, pts, h, add)
    } else polygon(building, 0.28, h, greenhouse ? '#258e76' : '#f2e6ce')
    if (name === 'Lab Building') {
      // Panel groups follow the visible rooftop banks around the courtyard.
      // Clip all four corners of each module to the mapped roof.
      for (const [cx, cz, count] of [
        [-173, 142, 8],
        [-171, 153, 6],
        [-150, 161, 5],
        [-150, 167, 5],
        [-150, 174, 5],
        [-150, 181, 5],
        [-171, 189, 6],
        [-171, 195, 6],
        [-171, 200, 6],
        [-195, 173, 5],
        [-195, 192, 4],
        [-195, 201, 4],
      ]) {
        for (let j = 0; j < count; j++) {
          const u = cx + (j - (count - 1) / 2) * 1.89
          if (
            ![-1, 1].every((i) =>
              [-1, 1].every((k) => {
                const pt = [u + i, cz + 2 * k]
                return inside(pt, pts) && !holes.some((hole) => inside(pt, hole))
              }),
            )
          )
            continue
          for (const side of [-1, 1]) {
            add('box', u, h + 0.88 - side * 0.18, cz + side * 0.94, 1.88, 0.1, 1.88, '#adb3b2', 0, 0.19)
            add('window', u, h + 0.946 - side * 0.18, cz + side * 0.94, 1.78, 0.045, 1.77, '#202f46', 0, 0.19)
            box(u, h + 0.497 - side * 0.09, cz + side * 0.94, 0.076, 0.43 - side * 0.18, 0.076, '#697073')
          }
        }
      }
    }
    if (greenhouse) {
      const [cx, cz] = center(pts)
      for (const side of [-1, 1])
        for (let i = -3; i <= 3; i++)
          for (let j = 0; j < 2; j++) {
            const a = cx + side * (1.4 + 0.77 * j),
              b = cz + i * 0.993
            if (!inside([a, b], pts)) continue
            add('disk', a, 0.148, b, 0.399, 0.3, 0.39, '#964b33')
            bush(a, 0.546, b, 0.72)
          }
    }

    for (const outline of [pts, ...holes])
      edges(outline, ([x, z], [a, b], l, r) => {
        const mx = (x + a) / 2,
          mz = (z + b) / 2
        if (roof) {
          shelterPost(x, z, h, 0.144, '#464747', r)
          box(mx, h - 0.084, mz, l, 0.147, 0.125, '#525953', r)
          if (greenhouse) {
            const gap = Math.abs(a - x) > Math.abs(b - z) ? 2 : 0
            for (const s of [-1, 1]) {
              const t = (s * (l + gap)) / 4
              add(
                'net',
                mx + t * Math.cos(r),
                h / 2,
                mz - t * Math.sin(r),
                (l - gap) / 2,
                h,
                0.044,
                '#1dbb92',
                r,
              )
            }
          } else if (l > 7) {
            for (let j = 3; j < l - 1; j += 4.5) {
              const u = x + Math.cos(r) * j,
                v = z - Math.sin(r) * j
              shelterPost(u, v, h, 0.13, '#596565', r)
              add('bulb', u, h - 0.19, v, 1.17, 0.06, 0.17, '#f3edd6', r)
            }
          }
          return
        }
        const into = inside([mx + Math.sin(r) * 0.3, mz + Math.cos(r) * 0.3], pts)
        const outward = into && outline === pts ? -1 : 1
        const shift = (offset) => [
          mx + outward * Math.sin(r) * offset,
          mz + outward * Math.cos(r) * offset,
        ]
        const band = (offset, y, w, height, depth, color) => {
          const [cx, cz] = shift(offset)
          box(cx, y, cz, w, height, depth, color, r)
        }
        if (cut) {
          const limits = [0, 1]
          for (const z0 of [cut - width / 2, cut + width / 2]) {
            const t = (z0 - coord(x, z)) / coord(a - x, b - z)
            if (t > 0 && t < 1) limits.push(t)
          }
          limits.sort((a, b) => a - b)
          for (let i = 1; i < limits.length; i++) {
            const t = (limits[i] + limits[i - 1]) * 0.5,
              cz = z + (b - z) * t
            if (Math.abs(coord(x + (a - x) * t, cz) - cut) >= width / 2)
              box(x + (a - x) * t, 1.565, cz, l * (limits[i] - limits[i - 1]), 3.13, 0.11, plaster, r)
          }
        }
        if (vertical && Math.abs(mx - cut) < width / 2 + 0.02 && Math.abs(a - x) > Math.abs(b - z)) {
          box(mx, h + 0.42, mz, l, 0.48, 0.2, '#ebddcb', r)
          return
        }
        if (cafeteria) {
          band(0.07, h - 0.032, l + 0.04, 0.314, 0.38, '#e5e1d5')
          band(0.15, h + 0.111, l + 0.05, 0.077, 0.41, '#935d47')
          // Keep the mapped entrance and approach on the rear elevation.
          // No generic window or parapet through the serving bays or stairs.
          const edge = pts.findIndex((pt) => pt[0] === x && pt[1] === z)
          if (edge >= 2 && edge < 13) {
            band(0.08, 3.52, l + 0.024, 0.256, 0.383, '#e6e3d8')
            return
          }
        }
        if (outline === pts && l > 8 && !utility) {
          const u = x + Math.cos(r) * 0.49 + outward * Math.sin(r) * 0.19
          const v = z - Math.sin(r) * 0.49 + outward * Math.cos(r) * 0.19
          add('disk', u, h * 0.5, v, 0.14, h, 0.14, '#aea99d')
          for (let n = 1; n < h; n += 2.5) add('disk', u, n, v, 0.174, 0.061, 0.174, '#675e50')
        }
        if (!cafeteria) box(mx, h + 0.42, mz, l, 0.48, 0.2, '#ebddcb', r)
        if (!cut) box(mx, 0.23, mz, l, 0.45, 0.22, '#948673', r)
        if (lecture) {
          band(0.17, h - 0.74, l, 0.82, 0.38, '#f4eee1')
          if (l > 5)
            for (let j = 1; j < l; j += 2.1) {
              const u = x + j * Math.cos(r),
                v = z - j * Math.sin(r)
              box(u, h / 2, v, 0.31, h, 0.77, '#ded2ba', r)
              for (let k = 0; k < 4; k++)
                box(
                  u + 0.76 * Math.cos(r),
                  h - 1.55 + k * 0.14,
                  v - 0.76 * Math.sin(r),
                  1.08,
                  0.074,
                  0.27,
                  '#514d43',
                  r,
                )
            }
          return
        }
        if (library) {
          band(0.06, 2.61, l, 1.94, 0.24, '#333c40')
          band(0.54, 3.73, l + 0.12, 0.33, 1.26, '#eee5cc')
          band(0.1, 1.48, l, 0.24, 0.54, '#d5c3a1')
          for (let j = 0.35; j < l; j += 1.49)
            box(x + j * Math.cos(r), 2.58, z - j * Math.sin(r), 0.118, 2.2, 0.54, '#cfcbb8', r)
          return
        }
        const count = Math.floor(l / 3.3)
        const mainBay = outline === pts && l > 12 && (!cut || Math.abs(mz - cut) > 4)
        if (residence && mainBay) {
          const [u, v] = shift(1.39)
          const panel = sign(name.toUpperCase(), 3.54, 0.57, '#374349', '#f2eee1')
          panel.position.set(u, 3.24, v)
          panel.rotation.y = r + (outward < 0 ? Math.PI : 0)
          scene.add(panel)
        }
        for (let k = 0; k < h - 0.5; k += 3.65) {
          if (residence && l > 11) {
            band(0.62, k + 3.57, l, 0.21, 1.45, '#ede5d6')
            if (k > 0) {
              band(1.23, k + 0.19, l, 0.27, 0.16, '#eadfcf')
              for (let off = 0.29; off < l; off += 0.49) {
                box(
                  x + Math.cos(r) * off + outward * 1.23 * Math.sin(r),
                  k + 0.665,
                  z - off * Math.sin(r) + outward * 1.23 * Math.cos(r),
                  0.042,
                  0.72,
                  0.05,
                  '#4a4039',
                  r,
                )
              }
            }
            if (k > 0) band(1.23, k + 1.01, l, 0.062, 0.065, '#4d4541')
            for (let j = 0; j <= count; j++) {
              const t = j / count
              box(
                x + (a - x) * t + outward * Math.sin(r) * 1.18,
                k + 1.79,
                z + (b - z) * t + outward * Math.cos(r) * 1.18,
                0.235,
                3.63,
                0.25,
                plaster,
                r,
              )
            }
          }
          if (academic && l > 8) {
            band(0.065, k + 3.224, l, 0.372, 0.16, '#d7d6c9')
            if (k > 0) band(0.14, k + 0.052, l, 0.285, 0.47, '#fdfdfa')
          }
          if (academic && l > 5) {
            band(0.38, k + 2.98, l + 0.21, 0.18, 0.98, '#deddd3')
            if (k === 0 && !cut) band(0.41, 0.13, l, 0.23, 1.18, '#bcb4a6')
          }
          box(mx, k + 3.45, mz, l + 0.12, 0.18, 0.44, '#d4c3a8', r)
          for (let j = 0; j < count; j++) {
            const t = (j + 0.5) / count,
              cx = x + (a - x) * t,
              cz = z + (b - z) * t
            if (cut && k === 0 && Math.abs(coord(cx, cz) - cut) < width / 2 + 1.3) continue
            if (k === 0 && building.doors?.some((d) => Math.hypot(d.x - cx, d.z - cz) < 2.15)) continue
            if (residence && l > 11 && j % 2 === 0) {
              box(cx, k + 1.23, cz, 1.13, 2.44, 0.24, '#684434', r)
              for (let n = 0; n < 4; n++) box(cx, k + 2.19 + n * 0.085, cz, 1.04, 0.036, 0.284, '#39291d', r)
              box(
                cx + 0.37 * Math.cos(r),
                k + 1.067,
                cz - 0.37 * Math.sin(r),
                0.058,
                0.23,
                0.335,
                '#bfa375',
                r,
              )
              continue
            }
            // Narrow, grouped glazing along the long CEP elevations.
            if (name === 'CEP Block' && outline === pts && l >= 8) {
              for (const off of [-0.66, 0, 0.66]) {
                const u = cx + Math.cos(r) * off,
                  v = cz - Math.sin(r) * off
                add('window', u, k + 2.07, v, 0.565, 0.71, 0.175, '#303738', r)
                box(u, k + 1.68, v, 0.65, 0.085, 0.36, '#dfdbcd', r)
              }
              continue
            }
            add('window', cx, k + 1.94, cz, 1.85, 1.56, 0.16, '#394447', r)
            if (academic || residence || name === 'DAU General Clinic') {
              for (let row = 0; row < 4; row++)
                box(cx, k + 1.35 + row * 0.232, cz, 1.83, 0.017, 0.259, '#454742', r)
            }
            box(cx, k + 2.83, cz, 2.16, 0.11, 0.8, '#ede2ca', r)
            box(cx, k + 1.94, cz, 0.057, 1.56, 0.22, '#373837', r)
            box(cx, k + 2.36, cz, 1.89, 0.048, 0.23, '#323939', r)
            box(cx, k + 1.13, cz, 2.04, 0.11, 0.52, '#c5b69c', r)
            for (const side of [-1, 1])
              box(
                cx + side * Math.cos(r) * 0.95,
                k + 1.94,
                cz - side * Math.sin(r) * 0.95,
                0.08,
                1.6,
                0.24,
                '#635d50',
                r,
              )
          }
        }
      })
    if (name === 'Lecture Theatre 1') {
      for (const side of [-1, 1]) {
        box(-122 + side * 4.88, h + 1.09, 235, 10.05, 0.24, 16.5, '#c8b797', 0, 0, -side * 0.133)
        for (const z of [227, 243]) {
          for (let k = 0; k < 10; k++) {
            const rise = 1.42 - 0.125 * k
            box(-122 + side * (k + 0.5), h + 0.24 + rise * 0.5, z, 1.01, rise, 0.15, '#e2d7c6')
          }
        }
      }
    }
    for (const { x, z, yaw } of building.doors || []) {
      const r = yaw
      add('window', x, 1.45, z, 2.6, 2.9, 0.68, '#303b41', r)
      for (const side of [-1, 1]) {
        const u = x + Math.sin(yaw) * 0.39 + Math.cos(yaw) * side * 0.145
        const v = z + Math.cos(yaw) * 0.39 - Math.sin(yaw) * side * 0.145
        box(u, 1.17, v, 0.045, 0.52, 0.054, '#c8c1af', yaw)
      }
      for (const offset of [-1.34, 0, 1.34])
        box(x + offset * Math.cos(r), 1.45, z - offset * Math.sin(r), 0.105, 2.9, 0.72, '#393830', r)
      if (!cut)
        for (const s of [-1, 1]) {
          const dx = Math.cos(yaw) * s * 2.2 + Math.sin(yaw) * 1.33
          const dz = -Math.sin(yaw) * s * 2.2 + Math.cos(yaw) * 1.33
          posts.push([x + dx, z + dz])
          box(x + dx, 1.53, z + dz, 0.21, 3.16, 0.21, '#64645f', r)
        }
      if (!cut) box(x, 3.22, z, 5, 0.28, 3.3, '#e1dccf', r)
      if (!cut)
        for (const side of [-1, 1]) {
          for (let q = 0; q < 4; q++) {
            const dx = Math.cos(yaw) * side * 3.18 + Math.sin(yaw) * (q * 0.8 + 1.1)
            const dz = -Math.sin(yaw) * side * 3.18 + Math.cos(yaw) * (q * 0.8 + 1.1)
            if (!nearRoad([x + dx, z + dz], 0.2)) bush(x + dx, 0.41, z + dz, 1.15)
          }
        }
      if (lecture) {
        box(x, 1.32, z, 2.4, 2.64, 0.72, '#76462f', r)
        box(x, 1.32, z, 0.045, 2.67, 0.78, '#d7d1c5', r)
      }
      const plaque = sign(
        name === 'NesCafe' ? 'NESCAFÉ' : name,
        cut ? 3.3 : 4.75,
        cut ? 0.45 : 0.78,
        name === 'DAU General Clinic' ? '#1f674e' : name === 'NesCafe' ? '#922620' : '#172941',
      )
      plaque.rotation.y = yaw
      plaque.position.set(
        x + (cut ? 0.43 : 1.68) * Math.sin(yaw),
        cut ? 2.65 : 3.25,
        z + (cut ? 0.43 : 1.68) * Math.cos(yaw),
      )
      scene.add(plaque)
    }
  }

  for (const [x, z, label] of [
    [-143.94, 172, 'LAB BUILDING'],
    [-165.43, 15.2, 'CONTINUING EDUCATION PROGRAMME'],
  ]) {
    sites.board(label, x + 1.71, 3.53, z, Math.PI / 2, 5.7, 0.58)
    box(x + 1.61, 3.53, z, 0.18, 0.63, 5.74, '#596464')
    for (const side of [-1, 1]) {
      box(x + 0.13, 1.52, z + side * 2.35, 0.52, 3.04, 0.38, '#e9e6dc')
    }
    box(x + 0.68, 3.13, z, 1.78, 0.21, 5.4, '#dfd8ce')
  }
  sites.foodCourt()
  const boards = []
  const updateCourt = buildCourt({
    scene,
    sign,
    add,
    box,
    bush,
    posts,
    board: (pts, color) => polygon({ pts }, 0.08, 0.736, color, boards),
  })
  sites.walkway()
  for (const [x, z] of [
    [-153, 15.2],
    [-136, 172],
  ]) {
    for (let i = 0; i < 10; i++) {
      const cx = x - i * 1.05
      for (const side of [-1, 1]) bush(cx, 0.32, z + side * 3.67, 0.87)
    }
  }
  const pond = areas.find((a) => a.name === 'Lotus Pond')
  const ripple = pondSurface(scene, pond)
  edges(pond.pts, ([x, z], [a, b], len, yaw) => {
    box((x + a) / 2, 0.12, (z + b) / 2, len + 0.12, 0.3, 0.42, '#cfb895', yaw)
  })
  const [px, pz] = center(pond.pts)
  // The aerial shows an exposed, round centre with water all around.
  add('disk', px, 0.078, pz, 7.14, 0.16, 7.14, '#b6ae94')
  add('disk', px, 0.16, pz, 6.87, 0.05, 6.87, '#947755')
  // Light masonry lip, path and an outer bank of low planting.
  for (const [inner, outer, height, tint] of [
    [7.35, 8.26, 0.028, '#c8c3b5'],
    [8.26, 8.47, 0.106, '#e2decb'],
    [8.47, 14.7, 0.021, '#435937'],
    [14.7, 15.02, 0.036, '#adae9d'],
  ]) {
    const ring = new T.Mesh(new T.RingGeometry(inner, outer, 96), new T.MeshLambertMaterial({ color: tint }))
    ring.rotation.x = -Math.PI / 2
    ring.position.set(px, height, pz)
    ring.receiveShadow = true
    scene.add(ring)
  }
  for (const [radius, n, size] of [
    [8.9, 56, 0.84],
    [10.16, 58, 1.09],
    [11.48, 63, 1.12],
    [12.75, 68, 1.13],
    [14, 75, 0.98],
  ]) {
    for (let j = 0; j < n; j++) {
      const angle = ((j + radius) * Math.PI * 2) / n
      const u = px + Math.cos(angle) * radius,
        v = pz + Math.sin(angle) * radius
      if (!nearRoad([u, v], 0.36)) bush(u, 0.25, v, size)
    }
  }
  for (let j = 0; j < 100; j++) {
    const [x, z] = center(pond.pts),
      a = j * 0.618 * 2 * Math.PI,
      r = Math.sqrt(3.94 ** 2 + ((j + 0.5) / 100) * (6.66 ** 2 - 3.94 ** 2))
    const px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r
    if (!inside([px, pz], pond.pts)) continue
    add('disk', px, 0.023, pz, 0.28 + r * 0.035, 0.018, 0.39, '#4c743f', a)
    if (j % 4 === 0) {
      add('disk', px, 0.085, pz, 0.026, 0.14, 0.026, '#5b7c33')
      for (let k = 0; k < 12; k++) {
        const t = k * 2.4,
          r = k < 6 ? 0.095 : 0.046
        add(
          'petal',
          px + Math.sin(t) * r,
          0.15 + (k < 6 ? 0 : 0.043),
          pz + Math.cos(t) * r,
          0.078,
          0.05,
          0.18,
          k < 6 ? '#f483a2' : '#ffcada',
          t,
          -(k < 6 ? 0.46 : 1),
        )
      }
      add('petal', px, 0.206, pz, 0.068, 0.085, 0.068, '#f9ca44')
    }
  }
  const gate = entrance({ scene, add, box, posts, lamps, bush })
  directory({ scene, box, posts })
  const clay = surface('brick_wall_001', 2.7, [3.55, 4.5, 5.7], true)
  for (const [group, material] of [
    [walls, stone],
    [boards, surface(finishes.wood.map, 1.32, [1.53, 1.79, 2.14], true)],
    [floors, lawn],
    [brick, clay],
    [gravel, surface(courtTexture('gravel'), 2.45, [1.13, 1.13, 1.13], true)],
    [apron, surface('asphalt_02', 5.8, [2.28, 1.82, 1.47], true)],
    [asphalt, surface('asphalt_02', 4.8, [0.88, 0.93, 1.03], true)],
    [pavingStones, surface('rectangular_paving', 2.8, [1.75, 1.79, 1.94], true)],
  ]) {
    if (!group.length) continue
    const mesh = new T.Mesh(mergeGeometries(group), material)
    mesh.castShadow = group === walls || group === brick
    mesh.receiveShadow = true
    scene.add(mesh)
    group.forEach((g) => g.dispose())
  }
  const windows = glazing(),
    lights = new T.MeshLambertMaterial()
  for (const [type, parts] of Object.entries(batches)) {
    const mat =
      type === 'window' ? windows : type === 'bulb' ? lights : (finishes[type] ?? new T.MeshLambertMaterial())
    const mesh = new T.InstancedMesh(shapes[type], mat, parts.length)
    parts.forEach(([m, color], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = type !== 'window' && type !== 'net'
    mesh.receiveShadow = true
    batches3D.register(mesh, type === 'disk' || type === 'petal' ? 9 : 17)
  }
  contactShadows(trunks, buildings, lamps)
  const updateTrees = finish(),
    updateLights = pools(scene, lamps)
  let courtDarkness = 0
  function illuminate(darkness) {
    courtDarkness = darkness
    updateLights(darkness)
    windows.emissive.setRGB(0.82 * darkness, 0.45 * darkness, 0.13 * darkness)
    lights.emissive.setRGB(darkness * 2, darkness * 1.8, darkness)
  }
  return {
    gate,
    benches: sites.benches,
    illuminate,
    trunks,
    posts,
    update(camera, renderer) {
      updateTrees(camera)
      batches3D.update(camera, ripple(camera))
      updateCourt(camera, courtDarkness, renderer)
    },
  }
}
