import * as T from 'three'
import { sign } from './campus.js'
import { hallDepth as D, lane, landing } from './plan.js'

const plaster = 0xf1ebdf,
  basalt = 0x38444b,
  stone = 0xc9c4b4,
  teak = 0x7a4931,
  rail = 0x576470

export function gallery(scene, plan, name) {
  const { left, core, right, rise, run, steps, floors } = plan
  const width = right - left,
    mid = (right + left) / 2,
    end = -run - landing
  const pieces = [],
    tmp = new T.Object3D(),
    doors = []
  function box(x, y, z, w, h, d, color, rx = 0) {
    tmp.position.set(x, y, z)
    tmp.rotation.set(rx, 0, 0)
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    pieces.push([tmp.matrix.clone(), new T.Color(color)])
  }
  function plaque(text, x, y, z, w, h, yaw = 0, bg = '#143855', ink = '#f4f8fc') {
    const m = sign(text, w, h, bg, ink)
    m.position.set(x, y, z)
    m.rotation.y = yaw
    scene.add(m)
    return m
  }
  const glass = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.19,
    color: 0x8acbeb,
    depthWrite: false,
  })
  const trim = new T.MeshStandardMaterial({ color: basalt, metalness: 0.24, roughness: 0.43 })
  function doorway(room, y) {
    const { x, title, number } = room
    for (const s of [-1, 1]) {
      box(x + s * 1.13, y + 1.24, 0.025, 0.108, 2.48, 0.31, teak)
      const group = new T.Group()
      function leaf(a, b, w, h, d, material) {
        const m = new T.Mesh(new T.BoxGeometry(w, h, d), material)
        m.position.set(a, b, 0)
        group.add(m)
      }
      leaf(0, 1.23, 1.06, 2.37, 0.025, glass)
      for (const t of [-1, 1]) leaf(t * 0.517, 1.23, 0.045, 2.42, 0.083, trim)
      for (const h of [0.1, 1.03, 2.38]) leaf(0, h, 1.071, 0.096, 0.074, trim)
      leaf(-s * 0.392, 1.15, 0.045, 0.53, 0.14, trim)
      scene.add(group)
      group.position.set(x + s * 0.54, y, 0.133)
      doors.push({ x, y, s, group, amount: 0 })
    }
    box(x, y + 2.47, 0.058, 2.37, 0.122, 0.38, teak)
    box(x, y + 0.008, 0.01, 2.14, 0.016, 0.41, basalt)
    plaque(number + '    ' + title, x, y + 2.804, 0.136, 2.29, 0.345)
  }
  function directory(x, y) {
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 620
    const c = canvas.getContext('2d')
    c.fillStyle = '#123651'
    c.fillRect(0, 0, 800, 620)
    c.fillStyle = '#8edfff'
    c.font = 'bold 30px Arial'
    c.fillText('D A U      /      D I R E C T O R Y', 48, 67)
    c.fillStyle = 'white'
    c.font = 'bold 55px Arial'
    c.fillText(name, 48, 145, 704)
    floors.forEach((rooms, i) => {
      const top = 194 + i * 128
      c.fillStyle = '#396480'
      c.fillRect(46, top, 706, 2)
      c.fillStyle = '#8edfff'
      c.font = 'bold 43px Arial'
      c.fillText(i ? 'L' + i : 'G', 48, top + 68)
      c.fillStyle = 'white'
      c.font = '36px Arial'
      rooms.forEach((r, j) => c.fillText(r.number + '   ' + r.title, 172, top + 49 + j * 45, 572))
    })
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    const m = new T.Mesh(new T.PlaneGeometry(1.45, 1.13), new T.MeshBasicMaterial({ map: tex }))
    m.position.set(x, y + 1.64, 0.165)
    scene.add(m)
    box(x, y + 1.64, 0.105, 1.51, 1.19, 0.109, teak)
  }
  // Close the space below the flights, and the joints between corridor ceilings and upper slabs.
  box(core + lane, -0.12, end / 2, 2 * lane, 0.24, -end, stone)
  for (let i = 1; i < floors.length; i++)
    box(core + lane, i * rise - (rise - 3.39) / 2, 0.04, 2 * lane, rise - 3.39, 0.2, plaster)
  for (const [level, rooms] of floors.entries()) {
    const y = level * rise,
      high = 3.39
    box(mid, y - 0.112, D / 2, width, 0.224, D, stone)
    for (let a = left + 0.6; a < right; a += 0.65) box(a, y + 0.002, D / 2, 0.008, 0.004, D, 0x958f82)
    for (let z = 0.33; z < D; z += 0.65) box(mid, y + 0.002, z, width, 0.004, 0.008, 0x958f82)
    for (const z of [0.31, D - 0.31]) box(mid, y + 0.006, z, width, 0.012, 0.118, basalt)
    box(mid, y + high + 0.09, D / 2, width, 0.18, D, plaster)
    for (const x of [left, right]) box(x, y + high / 2, D / 2, 0.17, high, D, plaster)
    for (let x = left + 1.5; x < right; x += 3.2) {
      box(x, y + high - 0.034, D / 2, 1.31, 0.072, 0.31, basalt)
      plaque('', x, y + high - 0.076, D / 2, 1.26, 0.27, 0, '#fffff3').rotation.x = Math.PI / 2
    }
    // Continuous corridor wall with open bays around the moving glass leaves.
    let cursor = left
    function wall(a, b, z) {
      if (b <= a) return
      box((a + b) / 2, y + high / 2, z, b - a, high, 0.14, plaster)
      box((a + b) / 2, y + 0.095, z, b - a, 0.19, 0.185, basalt)
      box((a + b) / 2, y + 0.96, z, b - a, 0.074, 0.16, teak)
    }
    for (const room of [...rooms].reverse()) {
      wall(cursor, room.x - 1.1, 0.013)
      cursor = room.x + 1.1
      box(room.x, y + 2.46 + (high - 2.46) / 2, 0.025, 2.2, high - 2.46, 0.151, plaster)
      doorway(room, y)
    }
    wall(cursor, core, 0.013)
    directory(Math.min(2.43, core - 0.86), y)
    // Stainless drinking-water unit and wash basin against the end wall
    const u = left + 0.44,
      v = D / 2 - 0.43
    box(u, y + 0.654, v, 0.676, 1.302, 0.98, 0x9ca7a6)
    box(u, y + 1.34, v, 0.694, 0.086, 1.018, 0xd9e2e5)
    for (let j = 0; j < 10; j++) box(u + 0.341, y + 0.17 + j * 0.038, v, 0.012, 0.017, 0.713, 0x495456)
    box(u + 0.356, y + 0.814, v, 0.038, 0.315, 0.87, 0x41494c)
    box(u + 0.39, y + 0.688, v, 0.18, 0.055, 0.865, 0xd2d8d5)
    for (const s of [-1, 1]) {
      box(u + 0.412, y + 0.956, v + s * 0.218, 0.168, 0.043, 0.054, 0xe0dfdf)
      box(u + 0.483, y + 0.943, v + s * 0.218, 0.038, 0.105, 0.039, 0x4ca0c2)
    }
    plaque('DRINKING WATER', u + 0.345, y + 1.157, v, 0.74, 0.136, Math.PI / 2)
    const basin = v + 1.019
    box(u - 0.07, y + 0.714, basin, 0.462, 0.242, 0.683, 0xadbabc)
    box(u - 0.07, y + 0.838, basin, 0.387, 0.021, 0.617, rail)
    box(u - 0.07, y + 0.35, basin, 0.08, 0.69, 0.086, 0x949b9d)
    box(u - 0.26, y + 0.948, basin, 0.048, 0.24, 0.048, 0xb9c7ca)
    box(u - 0.16, y + 1.062, basin, 0.23, 0.044, 0.048, rail)
    plaque(level ? '←   Rooms' : '↑   Main exit', left + 0.12, y + 2.54, 2.32, 2.21, 0.41, Math.PI / 2)
    const next = level < floors.length - 1
    const stairText = next ? (level ? 'Stairs   ↑ ↓' : 'Stairs   ↑') : 'Stairs   ↓'
    plaque(stairText + '    →', -Math.min(2.49, -left - 0.94), y + 1.66, 0.147, 1.78, 0.39)
    plaque(stairText + '   ←', right - 0.13, y + 1.73, 2.19, 2.36, 0.43, -Math.PI / 2)
    if (rooms.length > 1) {
      const other = rooms[1]
      plaque('←    ' + other.number + '   ' + other.title, -4.68, y + 1.66, 0.143, 2.68, 0.39)
    }
    for (let x = left + 2; x < core - 1.5; x += 5.4) {
      if (rooms.some((room) => Math.abs(room.x - x) < 3.6) || Math.abs(x + 4.68) < 3) continue
      box(x, y + 1.73, 0.144, 2.3, 1.3, 0.091, teak)
      box(x, y + 1.73, 0.197, 2.19, 1.2, 0.023, 0x2a5454)
      for (let j = 0; j < 5; j++) {
        const u = x + (j - 2) * 0.412
        box(
          u,
          y + 1.665,
          0.216,
          0.354,
          0.76,
          0.016,
          [0xfbf3ca, 0xe2f8ff, 0xffeee3, 0xbdddef, 0xf2e2d8][j],
        )
        for (let k = 0; k < 9; k++)
          box(u, y + 1.9 - k * 0.059, 0.227, 0.25 - (k % 3) * 0.03, 0.012, 0.006, 0x66797b)
      }
      plaque('N O T I C E S', x, y + 2.18, 0.225, 1.14, 0.164)
    }

    // Broad windows and slatted benches opposite the classrooms.
    let a = left
    for (const x of [...plan.benches[level]].sort((a, b) => a - b)) {
      if (a < 0 && x > 0) {
        wall(a, -1.21, D)
        a = 1.21
      }
      wall(a, x - 1.68, D)
      box(x, y + 0.54, D, 3.36, 1.08, 0.16, plaster)
      box(x, y + 3.09, D, 3.36, 0.6, 0.16, plaster)
      for (const h of [1.06, 2.46, 2.78]) box(x, y + h, D, 3.36, 0.055, 0.13, basalt)
      for (let j = -2; j <= 2; j++) box(x + j * 0.836, y + 1.92, D, 0.055, 1.75, 0.127, basalt)
      box(x, y + 1.033, D - 0.05, 3.45, 0.077, 0.36, stone)
      for (let j = 0; j < 5; j++) box(x, y + 0.45, D - 0.59 + j * 0.097, 2.51, 0.058, 0.09, teak)
      for (let j = 0; j < 4; j++) box(x, y + 0.56 + 0.099 * j, D - 0.16, 2.51, 0.086, 0.05, teak)
      for (const side of [-1, 1]) {
        box(x + side * 0.98, y + 0.229, D - 0.397, 0.066, 0.458, 0.44, basalt)
        box(x + side * 0.98, y + 0.69, D - 0.13, 0.067, 0.51, 0.049, basalt)
      }
      a = x + 1.68
    }
    if (a < 0) {
      wall(a, -1.21, D)
      a = 1.21
    }
    wall(a, right, D)
    if (!level) {
      box(0, y + high / 2, D, 2.42, high, 0.18, teak)
      for (const s of [-1, 1]) {
        box(s * 0.57, y + 1.23, D - 0.1, 1.09, 2.39, 0.087, basalt)
        box(s * 0.57, y + 1.62, D - 0.165, 0.87, 1.21, 0.045, 0x597580)
        box(s * 0.13, y + 1.06, D - 0.25, 0.048, 0.55, 0.09, stone)
      }
      plaque('EXIT    /    CAMPUS', 0, 2.8, D - 0.13, 2.23, 0.372, Math.PI, '#127151')
    } else {
      wall(-1.21, 1.21, D)
      plaque('LEVEL   ' + level, 0, y + 1.98, D - 0.1, 2.5, 0.51, Math.PI)
    }
    // Highlight the route from the stair landing back to each room.
    const guide = rooms.map((r) => r.number + '  ' + r.title).join('       ·       ')
    plaque('→     ' + guide, core + lane, y + 1.83, D - 0.11, 4.19, 0.39, Math.PI)
    box(core + lane, y + 3.085, 0.01, lane * 2, 0.65, 0.21, plaster)
    for (let i = 0; i < 2; i++) {
      const x = core + lane * (i + 0.5)
      const allowed = i ? level > 0 : next
      if (!allowed) wall(x - lane / 2, x + lane / 2, 0.02)
      plaque(
        allowed ? (i ? '↓   Down' : '↑   Up') : level ? 'LEVEL  ' + level : 'GROUND FLOOR',
        x,
        y + 3.06,
        0.14,
        1.94,
        0.36,
      )
    }
  }
  const total = (floors.length - 1) * rise + 3.42
  box(core + lane, total + 0.08, end / 2, 2 * lane, 0.16, -end, plaster)
  for (const x of [core, right]) box(x, total / 2, end / 2, 0.17, total, -end, plaster)
  box(core + lane, 0.66, end, lane * 2, 1.32, 0.17, plaster)
  for (let i = 0; i <= 6; i++)
    box(core + (i * lane) / 3, (total + 1.29) / 2, end, 0.072, total - 1.28, 0.11, basalt)
  for (let y = 1.32; y < total; y += 1.23) box(core + lane, y, end, 2 * lane, 0.067, 0.14, basalt)
  const half = rise / 2,
    tread = run / steps,
    riser = half / steps
  for (let i = 0; i < floors.length - 1; i++) {
    const y = i * rise
    box(core + lane, y + half - 0.108, -run - landing / 2, lane * 2, 0.216, landing, stone)
    box(core + lane, y + half + 0.58, end + 0.03, lane * 2, 1.16, 0.145, plaster)
    box(core + lane, y + half + 1.16, end + 0.075, lane * 2, 0.063, 0.184, teak)
    for (const s of [1, -1]) {
      const x = core + lane * (s > 0 ? 0.5 : 1.5)
      const start = y + (s > 0 ? 0 : rise)
      const slope = Math.atan2(s * half, run)
      for (let j = 0; j < steps; j++) {
        const z = -(j + 0.5) * tread
        const top = start + s * riser * (j + (s > 0 ? 1 : 0))
        box(x, top - riser / 2 - 0.055, z, lane - 0.055, riser + 0.05, tread, 0xbebaaa)
        box(x, top - 0.015, z, lane - 0.04, 0.03, tread, 0xe2ded2)
        box(x, top + 0.002, z + s * (tread / 2 - 0.032), lane - 0.06, 0.004, 0.049, basalt)
        for (const edge of [-1, 1])
          if (j % 2 === 0) box(x + edge * (lane / 2 - 0.119), top + 0.44, z, 0.04, 0.92, 0.04, rail)
      }
      for (const edge of [-1, 1]) {
        const a = x + edge * (lane / 2 - 0.119)
        for (const h of [0.49, 0.99])
          box(
            a,
            start + (s * half) / 2 + h,
            -run / 2,
            0.079,
            0.066,
            Math.hypot(run, half),
            h > 0.5 ? teak : rail,
            slope,
          )
      }
      box(
        x,
        start + (s * half) / 2 - 0.183,
        -run / 2,
        lane - 0.05,
        0.162,
        Math.hypot(run, half),
        plaster,
        slope,
      )
    }
    plaque('↑  ' + (i + 1) + '     →', core + lane / 2, y + half + 0.76, end + 0.118, 1.45, 0.34)
    plaque('←     ↓  ' + (i || 'G'), core + 1.5 * lane, y + half + 0.76, end + 0.118, 1.45, 0.34)
  }
  const batch = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.63 }),
    pieces.length,
  )
  pieces.forEach(([m, c], i) => {
    batch.setMatrixAt(i, m)
    batch.setColorAt(i, c)
  })
  batch.receiveShadow = true
  scene.add(batch)
  function animate(dt, [x, z], height) {
    for (const d of doors) {
      const close = Math.abs(height - d.y) < 0.55 && Math.abs(x - d.x) < 1.95 && Math.abs(z) < 2.58
      d.amount = T.MathUtils.damp(d.amount, close ? 1 : 0, close ? 11 : 4, dt)
      d.group.position.x = d.x + d.s * (0.54 + 1.1 * d.amount)
    }
  }
  return animate
}
