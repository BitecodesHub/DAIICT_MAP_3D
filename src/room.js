import { texture, atmosphere } from './materials.js'
import { counters } from './food.js'
import { usesSeat } from './pedestrians.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sign } from './campus.js'

const pi = Math.PI
const dark = 0x262a2c,
  steel = 0x959da0,
  oak = 0xc69767,
  white = 0xf7f4e9
const burgundy = 0x842042,
  ink = 0x163957
// Reuse a tile of fine aggregate instead of issuing hundreds of thousands
// of canvas draws for each room on every visit.
let grainTile
function floorNoise() {
  if (!grainTile) {
    grainTile = document.createElement('canvas')
    grainTile.width = grainTile.height = 256
    const ctx = grainTile.getContext('2d')
    let n = 137
    const sample = () => (n = (n * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 10486; i++) {
      ctx.fillStyle = sample() > 0.5 ? '#30464b19' : '#ffffff1b'
      ctx.fillRect(sample() * 256, sample() * 256, 1.5, 1)
    }
  }
  return grainTile
}

function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function furnish(name, room, hasNeighbor, stairDepth) {
  const { kind, w: W, d: D, h: H, level, title } = room
  const scene = new T.Group(),
    L = W / 2,
    B = D / 2
  const seats = [],
    hands = []
  const lecture = kind === 'lecture',
    dorm = kind === 'dorm',
    cafe = kind === 'dining',
    sport = kind === 'sport'
  const bigHall = lecture && W > 20
  const hallRun = bigHall ? 16.35 : 10.35
  const women = name.includes('Women')

  let seed = [...name].reduce((s, c) => s * 1.01 + c.charCodeAt(0), 1 + level)
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  const occluders = [],
    walls = [],
    fans = [],
    batches = new Map()
  const floor = paint(W * 64, D * 64, (c, w, h) => {
    c.fillStyle =
      kind === 'studio'
        ? '#365e89'
        : kind === 'gym'
          ? '#4d5051'
          : sport
            ? '#c79561'
            : lecture
              ? '#696468'
              : women
                ? '#dacdb8'
                : cafe
                  ? '#878d85'
                  : '#7e8c8d'
    c.fillRect(0, 0, w, h)
    const tw = sport ? 9 : 40,
      td = sport ? 124 : 40
    for (let x = 0; x < w; x += tw)
      for (let z = sport ? -rand() * td : 0; z < h; z += td) {
        c.fillStyle = rand() > 0.5 ? 'rgba(240,241,233,.045)' : 'rgba(14,21,33,.05)'
        c.fillRect(x, z, tw, td)
        c.strokeStyle = '#27303450'
        c.lineWidth = 0.65
        c.strokeRect(x, z, tw, td)
      }
    c.fillStyle = c.createPattern(floorNoise(), 'repeat')
    c.fillRect(0, 0, w, h)
    c.shadowColor = '#170e0a'
    c.shadowBlur = 55
    c.lineWidth = 36
    c.strokeStyle = '#201c18'
    c.strokeRect(-18, -18, w + 36, h + 36)
  })
  const ctx = floor.image.getContext('2d')
  function block(x, z, w, d) {
    walls.push([x, z, w, d])
    ctx.save()
    ctx.fillStyle = '#15111942'
    ctx.shadowColor = '#08070a'
    ctx.shadowBlur = 18
    ctx.fillRect(64 * (x + L - w * 0.5), 64 * (z + B - d * 0.5), w * 64, d * 64)
    ctx.restore()
  }
  function occupied(x, z) {
    return walls.some(([a, b, w, d]) => Math.abs(a - x) < w / 2 + 0.2 && Math.abs(b - z) < d / 2 + 0.2)
  }
  function mesh(geo, mat, x, y, z, yaw = 0) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.rotation.y = yaw
    scene.add(m)
    return m
  }
  const ground = mesh(
    new T.PlaneGeometry(W, D),
    new T.MeshStandardMaterial({ map: floor, roughness: 0.48 }),
    0,
    0,
    0,
  )
  ground.rotation.x = -pi / 2
  ground.receiveShadow = true
  const grain = texture('wood_table_001_diff')
  grain.colorSpace = T.SRGBColorSpace
  const dummy = new T.Object3D()
  function shape(type, x, y, z, w, h, d, color, yaw = 0, rx = 0, rz = 0) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(rx, yaw, rz, 'YXZ')
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    if (!batches.has(type)) batches.set(type, [])
    batches.get(type).push([dummy.matrix.clone(), new T.Color(color)])
  }
  const box = (...args) => shape('box', ...args),
    wood = (...args) => shape('wood', ...args),
    round = (...args) => shape('round', ...args),
    tube = (...args) => shape('tube', ...args)
  const light = (...args) => shape('glow', ...args)
  function label(text, x, y, z, w, h, yaw = 0, bg = '#163956', fg = '#ffffff', sub = '') {
    const m = sign(text, w, h, bg, fg, sub)
    m.position.set(x, y, z)
    m.rotation.y = yaw
    scene.add(m)
  }
  function panel(texture, x, y, z, w, h, yaw = 0) {
    return mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture }), x, y, z, yaw)
  }
  function fan(x, z) {
    tube(x, H - 0.22, z, 0.035, 0.44, 0.035, 0xaba89d)
    tube(x, H - 0.42, z, 0.27, 0.11, 0.27, white)
    const spinner = new T.Group()
    spinner.position.set(x, H - 0.44, z)
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * pi) / 3,
        blade = new T.Mesh(
          new T.BoxGeometry(0.62, 0.017, 0.119),
          new T.MeshStandardMaterial({ color: 0xccc7ba }),
        )
      blade.position.set(0.38 * Math.cos(a), 0, -0.38 * Math.sin(a))
      blade.rotation.y = a
      spinner.add(blade)
    }
    scene.add(spinner)
    fans.push(spinner)
  }
  function partition(x, z, w, d, col = 0xeee9df) {
    box(x, H / 2, z, w, H, d, col)
    box(x, 0.085, z, w + 0.024, 0.17, d + 0.024, 0x5e5a55)
    block(x, z, w, d)
    occluders.push([x, z, w, d])
  }
  function windowBay(side, z, len, bottom, top) {
    const x = side * L
    box(x, bottom / 2, z, 0.2, bottom, len, white)
    box(x, (H + top) / 2, z, 0.2, H - top, len, white)
    box(x - side * 0.07, bottom, z, 0.39, 0.07, len, 0xb9ad95)
    for (const y of [bottom + 0.05, top - 0.045, top - 0.39]) box(x, y, z, 0.12, 0.055, len, dark)
    const n = Math.ceil(len / 1.08)
    for (let j = 0; j <= n; j++)
      box(x, (bottom + top) / 2, z - len / 2 + (j * len) / n, 0.115, top - bottom, 0.058, dark)
    for (const s of [-1, 1]) box(x, H / 2, z + (s * len) / 2, 0.35, H, 0.38, white)
    if (dorm) for (let y = bottom + 0.19; y < top; y += 0.21) box(x, y, z, 0.019, 0.018, len, steel)
    if (dorm && women)
      for (const s of [-1, 1])
        for (let j = 0; j < 8; j++)
          tube(
            x - side * 0.21,
            1.73,
            z + s * (len / 2 - 0.31 - 0.06 * j),
            0.12,
            1.94,
            0.11,
            j % 2 ? 0x883441 : 0x6d2329,
          )
  }
  const wallColor = lecture ? 0xbf8b62 : 0xefeae0
  for (const s of [-1, 1]) {
    if (s < 0) {
      box(0, H / 2, -B - 0.06, W + 0.2, H, 0.14, wallColor)
      box(0, 0.09, -B + 0.03, W, 0.18, 0.07, 0x555352)
    }
    // The back of the room has a real opening into the common gallery.
    const sideWidth = L - 1.1
    box(s * (1.1 + sideWidth / 2), H / 2, B, sideWidth, H, 0.15, wallColor)
    box(s * (1.1 + sideWidth / 2), 0.09, B - 0.07, sideWidth, 0.18, 0.07, 0x555352)

    box(L * s, 0.09, 0, 0.26, 0.18, D, 0x555352)
    if (lecture) {
      for (let j = 0; j < D * 4; j++) {
        const z = -B + (j + 0.5) / 4
        wood(s * L, H / 2, z, 0.16, H, 0.246, pick([0xc6916a, 0xbf8963, 0xb9845a]))
      }
      if (s < 0)
        for (let j = 0; j < W * 4; j++) wood(-L + (j + 0.5) / 4, H / 2, s * B, 0.246, H, 0.12, wallColor)
      for (let j = -6; j <= 6; j += 4) box(s * (L - 0.22), 3.71, j, 0.3, 0.61, 0.37, dark)
    } else {
      const n = dorm ? room.bays : Math.ceil(D / 4)
      for (let j = 0; j < n; j++) {
        const z = -B + ((j + 0.5) * D) / n
        const behindLounge = hasNeighbor && (!dorm || B - z - D / n / 2 < 10)
        if ((s < 0 && behindLounge) || (s > 0 && (room.x < 0 || B - z - D / n / 2 < stairDepth))) {
          box(s * L, H / 2, z, 0.2, H, D / n, white)
          if (dorm) {
            for (const t of [-1, 1]) {
              const a = z + t * (D / n / 2 - 0.768)
              for (const h of [1.45, 1.97]) wood(s * (L - 0.27), h, a, 0.381, 0.046, 1.235, oak)
              for (let k = 0; k < 8; k++) {
                const h = 0.193 + rand() * 0.12
                box(
                  s * (L - 0.25),
                  1.474 + h / 2,
                  a - 0.463 + 0.052 * k,
                  0.194,
                  h,
                  0.05,
                  pick([0x335051, 0x334172, 0xb94637, 0xe6cd88]),
                )
              }
              light(s * (L - 0.35), 1.418, a, 0.075, 0.026, 0.938, 0xfffcea)
            }
            wood(s * (L - 0.128), 1.686, z, 0.051, 1.141, 1.62, oak)
            box(s * (L - 0.16), 1.686, z, 0.031, 1.053, 1.55, 0x755445)
            for (let u = -2; u <= 2; u++) {
              const v = z + 0.252 * u,
                a = 1.58 + rand() * 0.29
              box(
                s * (L - 0.194),
                a,
                v,
                0.008,
                0.281,
                0.209,
                pick([0xf8e4b3, white, 0xc1d9ef]),
                0,
                rand() * 0.25 - 0.125,
              )
              tube(s * (L - 0.207), a + 0.112, v, 0.027, 0.028, 0.027, 0x94352c, 0, 0, pi / 2)
              for (let j = 0; j < 6; j++)
                box(s * (L - 0.201), a + 0.066 - 0.026 * j, v, 0.005, 0.006, 0.14, ink)
            }
          }
        } else windowBay(s, z, D / n, sport ? 4.2 : 0.92, sport ? 6 : H - 0.55)
      }
    }
  }
  const infill = H - room.drop - 2.48
  box(0, H - infill / 2, B, 2.2, infill, 0.15, wallColor)
  if (room.drop) box(0, room.drop / 2, B, 2.2, room.drop, 0.15, wallColor)
  mesh(
    new T.BoxGeometry(W, 0.16, D),
    new T.MeshStandardMaterial({ color: kind === 'studio' ? 0x292930 : 0xf5f1e8 }),
    0,
    H + 0.08,
    0,
  )
  if (lecture) {
    for (let x = -L; x < L; x += 0.7) shape('fixture', x, H - 0.006, 0, 0.018, 0.015, D, 0x918e82)
    for (let z = -B; z < B; z += 0.7) shape('fixture', 0, H - 0.006, z, W, 0.015, 0.018, 0x918e82)
  }
  const nx = Math.max(2, Math.floor(W / (lecture ? 2 : 3.6))),
    nz = Math.max(2, Math.floor(D / (lecture ? 2 : 3.8)))
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = -L + ((i + 0.5) * W) / nx,
        z = -B + ((j + 0.5) * D) / nz
      const l = lecture ? 0.21 : 1.39
      shape('fixture', x, H - 0.04, z, l + 0.08, 0.08, 0.29, 0xa39f94)
      light(x, H - 0.087, z, l, 0.024, 0.21, 0xfffef9)
    }
  if (!sport && !lecture && !dorm)
    for (let x = -Math.floor(L / 5) * 4; x < L - 1; x += 4)
      for (let z = -B + 3; z < B - 1; z += 5) fan(x, z)
  label('CORRIDOR', 0, room.drop + 2.74, B - 0.11, 1.74, 0.3, pi, '#246151')
  const screen = paint(512, 290, (c, w, h) => {
    c.fillStyle = '#192739'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#293c4f'
    c.fillRect(0, 0, 99, h)
    c.fillRect(0, 0, w, 25)
    for (let i = 0; i < 16; i++) {
      c.fillStyle = '#85a8b9'
      c.fillRect(13, 33 + i * 15, rand() * 50 + 20, 4)
      let x = 115 + Math.round(rand() * 3) * 19
      for (let j = 0; j < 4; j++) {
        c.fillStyle = pick(['#a5e6cb', '#eb9e71', '#94c4f1', '#c68bcd'])
        const d = rand() * 63 + 7
        c.fillRect(x, 33 + i * 15, d, 5)
        x += d + 8
      }
    }
  })
  function pc(x, z, y = 0.78, flip = false) {
    const s = flip ? -1 : 1
    box(x, y + 0.02, z, 0.31, 0.033, 0.19, dark)
    box(x, y + 0.16, z, 0.065, 0.32, 0.05, dark)
    box(x, y + 0.36, z, 0.57, 0.35, 0.047, 0x1d2022)
    panel(screen, x, y + 0.365, z + s * 0.025, 0.536, 0.299, flip ? pi : 0)
    box(x, y + 0.019, z + s * 0.31, 0.42, 0.03, 0.14, dark)
    for (let j = 0; j < 4; j++)
      box(x, y + 0.036, z + s * (0.26 + j * 0.03), 0.38, 0.008, 0.021, 0x444849)
    round(x + 0.3, y + 0.022, z + s * 0.31, 0.066, 0.047, 0.11, dark)
  }
  function table(x, z, w, d, top = 0xe6bf95, metal = false) {
    block(x, z, w, d)
    if (metal) shape('steel', x, 0.738, z, w, 0.074, d, top)
    else wood(x, 0.738, z, w, 0.074, d, top)
    box(x, 0.68, z, w - 0.09, 0.07, d - 0.08, metal ? steel : 0x764834)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const a = x + s * (w * 0.5 - 0.093),
          b = z + t * (d * 0.5 - 0.087)
        tube(a, 0.35, b, 0.047, 0.7, 0.047, metal ? steel : dark)
      }
  }
  function chair(x, z, s = 1, color = 0x243e44, base = 0) {
    block(x, z, 0.46, 0.48)
    const occupied = usesSeat(name, kind, seats.length)
    seats.push({ x: x + room.x, z: z - B, y: base - room.drop, yaw: s > 0 ? 0 : pi, occupied })
    if (occupied) {
      if (['coffee', 'mealRoom'].includes(kind)) tray(x, z - s * 0.562)
      if (['lecture', 'reading', 'classroom', 'library', 'electronics', 'lounge'].includes(kind)) {
        const y = base + (lecture ? 0.756 : 0.781)
        const center = z - s * (kind === 'library' ? 0.567 : 0.44)
        box(x + 0.036, y, center, 0.324, 0.005, 0.226, 0x45607a)
        for (const side of [-1, 1]) {
          box(x + 0.036 + side * 0.078, y + 0.006, center, 0.154, 0.008, 0.218, white)
          for (let j = 0; j < 8; j++)
            box(
              x + 0.031 + side * 0.078,
              y + 0.011,
              center - 0.07 + j * 0.019,
              0.12 - (j % 3) * 0.017,
              0.002,
              0.003,
              0x70859a,
            )
        }
      }
    }
    if (kind === 'mealRoom') {
      const plastic = 0x484747
      round(x, 0.462, z, 0.477, 0.059, 0.458, plastic)
      for (const a of [-1, 1]) {
        for (const b of [-1, 1])
          tube(
            x + a * 0.189,
            0.237,
            z + b * 0.172,
            0.047,
            0.471,
            0.049,
            plastic,
            0,
            b * 0.106,
            -a * 0.077,
          )
        round(x + a * 0.235, 0.637, z, 0.042, 0.048, 0.457, plastic)
        tube(x + a * 0.232, 0.55, z - 0.18 * s, 0.036, 0.169, 0.046, plastic)
      }
      for (let j = -5; j <= 5; j++)
        box(
          x + 0.039 * j,
          0.687,
          z + s * (0.219 - j * j * 0.001),
          0.026,
          0.436 - 0.002 * j * j,
          0.029,
          plastic,
          0,
          0.0,
          -0.009 * j,
        )
      round(x, 0.877, z + 0.211 * s, 0.457, 0.083, 0.052, plastic)
      return
    }
    if (kind === 'reading' || kind === 'library') {
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) wood(x + a * 0.201, 0.225, z + b * 0.184, 0.046, 0.45, 0.046, 0x723f24)
        wood(x + a * 0.201, 0.657, z + s * 0.184, 0.046, 0.49, 0.046, 0x723f24)
      }
      round(x, 0.45, z, 0.458, 0.076, 0.43, 0x9b4d42)
      round(x, 0.736, z + 0.205 * s, 0.369, 0.213, 0.055, 0xa85349)
      return
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        tube(x + 0.19 * a, base + 0.225, z + 0.18 * b, 0.031, 0.45, 0.031, dark, 0, 0.09 * b)
    round(x, base + 0.456, z, 0.472, 0.081, 0.461, color)
    round(x, base + 0.696, z + 0.21 * s, 0.462, 0.445, 0.061, color, 0, 0.115 * s)
  }
  function tray(x, z) {
    shape('steel', x, 0.79, z, 0.4, 0.025, 0.269, 0xb9c1c1)
    for (let j = 0; j < 3; j++) {
      tube(x - 0.13 + j * 0.13, 0.819, z - 0.064, 0.113, 0.046, 0.11, 0xa8afb0)
      tube(x - 0.13 + j * 0.13, 0.843, z - 0.064, 0.101, 0.009, 0.1, [0xb1581b, 0xe0a137, 0x5d7829][j])
    }
    for (let j = 0; j < 3; j++)
      tube(x + 0.105, 0.809 + 0.009 * j, z + 0.052, 0.149, 0.009, 0.125, 0xe4ad63)
    round(x - 0.07, 0.827, z + 0.052, 0.149, 0.045, 0.098, 0xfaf0ce)
    tube(x + 0.266, 0.859, z, 0.074, 0.16, 0.074, 0x909da4)
    tube(x + 0.266, 0.94, z, 0.062, 0.003, 0.062, 0x535e60)
  }
  function book(x, y, z) {
    const a = rand() * 0.66 - 0.33,
      c = pick([0x8d5236, 0x345263, 0x276466, 0xcc9347])
    box(x, y + 0.022, z, 0.25, 0.044, 0.31, c, a)
    box(x, y + 0.023, z + 0.008, 0.247, 0.032, 0.31, white, a)
  }
  function notice(x, z) {
    const notes = paint(512, 315, (c, w, h) => {
      c.fillStyle = '#37616b'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          c.save()
          c.translate(24 + i * 122, 14 + j * 150)
          c.rotate(rand() * 0.09 - 0.045)
          c.fillStyle = pick(['#fef8df', '#a2cddc', '#f9c98d', '#f5f2e9'])
          c.fillRect(0, 0, 97, 130)
          c.fillStyle = '#223552'
          c.font = 'bold 12px Arial'
          c.fillText(pick(['DA-IICT', 'SEMINAR', 'CLUBS', 'EVENTS', 'WORKSHOP', 'NOTICE']), 8, 22)
          for (let k = 0; k < 12; k++) c.fillRect(9, k * 7 + 35, 52 + rand() * 27, 2)
          c.fillStyle = '#af3439'
          c.fillRect(44, 3, 7, 7)
          c.restore()
        }
    })
    wood(x, 1.77, z, 1.96, 1.27, 0.12, oak)
    panel(notes, x, 1.77, z + 0.063, 1.87, 1.18)
  }
  function clock(x, y, z) {
    tube(x, y, z, 0.43, 0.073, 0.43, dark, 0, pi / 2)
    tube(x, y, z + 0.041, 0.39, 0.014, 0.39, white, 0, pi / 2)
    for (let i = 0; i < 12; i++)
      box(
        x + 0.166 * Math.cos((i * pi) / 6),
        y + 0.166 * Math.sin((i * pi) / 6),
        z + 0.05,
        0.015,
        0.015,
        0.009,
        dark,
      )
    for (const [length, hours] of [
      [0.09, true],
      [0.147, false],
    ]) {
      const geo = new T.BoxGeometry(0.011, length, 0.008).translate(0, length / 2, 0)
      const hand = mesh(geo, new T.MeshBasicMaterial({ color: dark }), x, y, z + 0.061)
      hands.push({ hand, hours })
    }
  }
  function board(x, z, w, title) {
    notice(-L + 1.68, z)
    clock(L - 1.7, 2.33, z)
    box(x, 1.78, z, w, 1.69, 0.11, steel)
    box(x, 1.78, z + 0.06, w - 0.05, 1.61, 0.02, 0xf5f6eb)
    box(x, 0.95, z + 0.09, w, 0.045, 0.17, dark)
    label(title, x, 2.91, z + 0.08, Math.min(w, 4.5), 0.36)
  }
  function counter(x, z, title) {
    block(x, z, 4.8, 1)
    wood(x, 0.49, z, 4.8, 0.98, 0.91, oak)
    box(x, 0.085, z + 0.45, 4.79, 0.16, 0.04, dark)
    box(x, 1, z, 4.9, 0.066, 1.04, 0xf4dfbf)
    for (const s of [-1, 1]) {
      wood(x + s * 1.85, 1.11, z, 0.97, 0.25, 1, oak)
      pc(x + s * 0.81, z, 1.04, true)
      chair(x + s * 0.81, z - 0.87, -1)
    }
    label(title, x, 0.65, z + 0.465, 2.18, 0.29)
  }
  function deskRows(rows, cols, computer = false) {
    for (let i = 0; i < rows; i++)
      for (const s of [-1, 1]) {
        const w = L - 2,
          x = s * (1 + w / 2),
          z = -B + 3.2 + i * 2.37
        table(x, z, w, 0.86)
        for (let j = 0; j < cols; j++) {
          const a = x + w * ((j + 0.5) / cols - 0.5)
          chair(a, z + 0.68, 1, computer ? 0x1d3334 : 0x773849)
          if (computer) {
            pc(a, z - 0.19)
            box(a + 0.48, 1.004, z - 0.14, 0.18, 0.46, 0.41, dark)
            box(a + 0.48, 1.13, z + 0.073, 0.149, 0.037, 0.018, 0x484e51)
            light(a + 0.53, 1.04, z + 0.073, 0.012, 0.012, 0.01, 0x81ddff)
          } else if (rand() > 0.35) book(a - 0.37, 0.78, z - 0.12)
        }
      }
  }
  function bed(x, z, s, clinic = false) {
    const col = clinic ? 0xfdfdf5 : women ? 0xc08c50 : 0xdadbd3
    block(x, z, 1.05, 2.06)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) tube(x + a * 0.478, 0.4, z + b * 0.99, 0.049, 0.8, 0.049, col)
    for (let y = 0.46; y < 0.85; y += 0.1) box(x, y, z + s * 0.99, 1.02, 0.053, 0.04, col)
    box(x, 0.37, z, 1.03, 0.1, 2.05, col)
    round(x, 0.5, z, 1, 0.18, 1.98, 0xf6ead6)
    const base = clinic ? 0x94bcc0 : women ? 0xf3d7ad : pick([0x384268, 0x9b4555, 0x315666])
    round(x, 0.575, z - s * 0.23, 1.01, 0.1, 1.48, base)
    if (!clinic && !women)
      for (let j = -4; j <= 4; j++)
        for (let a = -2; a <= 2; a++)
          box(
            x + a * 0.19,
            0.627,
            z - s * 0.23 + j * 0.149,
            0.104,
            0.006,
            0.104,
            (j + a) % 2 ? 0xd8c9b2 : 0x9d8092,
            0.785,
          )
    round(x, 0.641, z + s * 0.726, 0.69, 0.161, 0.383, white)
  }

  function shelves(x, z, n) {
    block(x, z, 0.62, 4.35)
    occluders.push([x, z, 0.62, 4.35])
    for (let j = 0; j <= 3; j++) box(x, 1.17, z + (j - 1.5) * 1.43, 0.62, 2.34, 0.045, 0x657077)
    for (let j = 0; j <= 6; j++) {
      const y = 0.107 + 0.366 * j
      box(x, y, z, 0.64, 0.046, 4.34, 0x475156)
      if (j === 6) break
      for (let k = -1; k <= 1; k++) {
        for (let a = -0.687; a < 0.605;) {
          const w = 0.033 + rand() * 0.056,
            h = 0.226 + rand() * 0.103
          const u = z + k * 1.43 + a + w * 0.5
          const c = pick([
            0x71302c, 0x2d434f, 0x837250, 0x315366, 0xcfc0a4, 0x48563b, 0x88381b, 0x273e60,
          ])
          box(x, y + 0.023 + h / 2, u, 0.56, h, w - 0.003, c)
          box(x, y + 0.076, u, 0.564, 0.035, w * 0.93, white)
          if (rand() > 0.35) box(x, y + h - 0.038, u, 0.563, 0.012, w * 0.75, 0xeac477)
          a += w
        }
      }
    }
    label('STACK  ' + n, x, 1.68, z + 2.18, 0.52, 0.16)
  }
  function lectureHall() {
    const rows = bigHall ? 13 : 9
    const delta = 1.89 / rows
    const step = hallRun / rows
    for (let j = 0; j < rows; j++) {
      const z = -B + 4.68 + (j + 0.5) * step,
        y = (j + 1) * delta
      wood(0, y / 2, z, W - 0.15, y, step, 0x996748)
      box(0, y + 0.006, z, W - 0.16, 0.015, step - 0.05, 0x504d4b)
      for (const s of [-1, 1]) {
        for (let k = 0; k < (bigHall ? 12 : 8); k++) {
          const x = s * (1.22 + k * 0.817 + (bigHall && k >= 7 ? 0.93 : 0))
          chair(x, z + 0.17, 1, burgundy, y)
          block(x, z - 0.25, 0.799, 0.326)
          box(x, y + 0.73, z - 0.25, 0.799, 0.048, 0.326, 0xf5e8d8)
          box(x + s * 0.36, y + 0.363, z - 0.25, 0.032, 0.727, 0.048, dark)
          box(x + s * 0.296, y + 0.625, z + 0.11, 0.07, 0.055, 0.409, oak)
        }
        light(s * 0.81, y - 0.063, z - step / 2 - 0.009, 0.13, 0.025, 0.018, 0xffdd99)
      }
    }
    box(0, 0.945, B - 1.485, W - 0.12, 1.89, 2.97, 0x504d4b)
    box(0, 2.34, -B + 0.15, 7.38, 3.67, 0.19, dark)
    const slide = paint(1024, 480, (c, w, h) => {
      c.fillStyle = '#f2f7fc'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#123454'
      c.fillRect(0, 0, w, 66)
      c.fillRect(0, h - 10, w, 10)
      c.fillStyle = 'white'
      c.font = 'bold 24px Arial'
      c.fillText('DA-IICT      /      INFORMATION AND COMMUNICATION TECHNOLOGY', 39, 42)
      c.fillStyle = '#16324e'
      c.font = 'bold 46px Arial'
      c.fillText('Signals and systems', 48, 148)
      c.font = '27px Georgia'
      c.fillText('x(t) = A sin(2πft + φ)', 50, 211)
      c.strokeStyle = '#afbcc7'
      c.beginPath()
      c.moveTo(52, 333)
      c.lineTo(962, 333)
      c.stroke()
      for (let j = 0; j < 2; j++) {
        c.beginPath()
        c.lineWidth = 4
        c.strokeStyle = ['#1260ac', '#c54e2f'][j]
        for (let i = 0; i < 900; i++)
          c.lineTo(52 + i, 333 - (75 - j * 34) * Math.sin(0.026 * i * (1 + j)))
        c.stroke()
      }
    })
    panel(slide, 0, 2.34, -B + 0.26, 7.13, 3.4)
    block(4.8, -B + 2.61, 1.65, 0.82)
    wood(4.8, 0.55, -B + 2.61, 1.54, 1.1, 0.74, 0x493429)
    box(4.8, 1.12, -B + 2.61, 1.66, 0.06, 0.82, white)
    pc(4.8, -B + 2.75, 1.15, true)
    tube(4.18, 1.41, -B + 2.62, 0.027, 0.55, 0.027, dark, 0, 0.41)
    box(0, H - 0.45, 0.83, 0.65, 0.25, 0.44, white)
    tube(0, H - 0.22, 0.83, 0.045, 0.44, 0.045, dark)
  }
  function dining() {
    const small = kind === 'coffee'
    const stalls = small
      ? [
          [
            name === 'NesCafe' ? 'N E S C A F É' : 'Coffee & snacks',
            'Cold coffee  ·  Sandwiches',
            '#98282a',
          ],
        ]
      : counters
    const w = small ? 4.6 : 2.87,
      z = -B + 1.53
    for (const [i, [heading, menu, col]] of stalls.entries()) {
      const x = (i - (stalls.length - 1) / 2) * w
      box(x, 1.54, -B + 0.149, w - 0.06, 2.74, 0.264, 0x333a3b)
      box(x - w / 2, 1.49, -B + 0.6, 0.12, 2.98, 1.22, white)
      label(heading, x, 2.62, -B + 0.94, w - 0.058, 0.635, 0, col, '#ffffff', menu)
      light(x, 2.26, -B + 0.79, w - 0.27, 0.041, 0.17, white)
      table(x, z, w - 0.04, 1.03, 0xbac6cb, true)
      shape('steel', x, 0.458, z, w - 0.082, 0.916, 0.961, 0xa3afb2)
      shape('steel', x, 0.926, z, w - 0.02, 0.061, 1.08, 0xcdced0)
      for (let k = -1; k <= 1; k++) {
        const a = x + k * 0.717
        shape('steel', a, 0.953, z, 0.664, 0.048, 0.64, 0x6c7e85)
        box(a, 0.979, z, 0.557, 0.01, 0.531, [0xc67c27, 0x9d4920, 0xd9a75e][k + 1])
        if ((k + i) % 2) {
          shape('steel', a, 0.992, z - 0.056, 0.592, 0.022, 0.59, 0xb4c1c5)
          box(a, 1.021, z, 0.094, 0.062, 0.037, dark)
        } else tube(a + 0.157, 1.07, z, 0.022, 0.32, 0.022, steel, 0.55)
      }
      for (let j = 0; j < 9; j++) {
        const a = x - 0.94 + j * 0.228
        tube(a, 1.777, -B + 0.451, 0.093, 0.31, 0.093, i === 5 ? 0xef9839 : 0xded4ac)
        tube(a, 1.76, -B + 0.451, 0.098, 0.123, 0.098, [0x1a6971, 0x934539, 0xe7b94d][j % 3])
        tube(a, 1.94, -B + 0.451, 0.046, 0.045, 0.046, dark)
      }
      box(x, 1.601, -B + 0.415, w - 0.12, 0.055, 0.347, white)
      for (let k = 0; k < 8; k++)
        tube(x + 0.995, 0.975 + 0.019 * k, z + 0.227, 0.356, 0.022, 0.356, white)
      if (i === 2 || small) {
        for (const h of [1, 1.31, 1.6, 1.88]) box(x, h, z, 1.42, 0.044, 0.54, 0xaf2821)
        for (const s of [-1, 1])
          for (const t of [-1, 1]) box(x + s * 0.685, 1.44, z + t * 0.244, 0.041, 0.89, 0.042, 0xaf2821)
        for (let k = 0; k < 10; k++)
          round(
            x - 0.527 + (k % 5) * 0.26,
            1.1 + Math.floor(k / 5) * 0.31,
            z,
            0.237,
            0.117,
            0.21,
            0xd49649,
          )
      }
    }
    if (!small) {
      clock(0, 3.61, -B + 0.19)
      for (const side of [-1, 1])
        for (const z of [-4.7, 2.28]) {
          const x = side * 9.23
          tube(x, 2.29, z, 0.345, 4.58, 0.345, white)
          tube(x, 0.17, z, 0.394, 0.34, 0.394, steel)
          block(x, z, 0.37, 0.37)
        }
    }
    for (const s of [-1, 1]) {
      if (!small)
        for (let z = -6; z < 8; z += 4) {
          box((s * L) / 2, H - 0.86, z, L * 1.014, 0.21, 0.22, white, 0, 0, -s * 0.125)
          box((s * L) / 2, H - 1.49, z, L, 0.115, 0.155, white)
          for (let j = 1; j <= 5; j++)
            box(
              s * 1.55 * j,
              H - 1.49 + (L - 1.55 * j) * 0.062,
              z,
              0.075,
              (L - 1.55 * j) * 0.125,
              0.08,
              white,
            )
        }
      for (let j = 0; j < (small ? 1 : 3); j++) {
        const x = s * (small ? 2.22 : 4.69),
          z = small ? 1.31 : -3.59 + j * 3.62
        table(x, z, small ? 2 : 6, 0.89, small ? oak : 0xb3b9b8, !small)
        for (const t of [-1, 1])
          for (let k = small ? -1 : -3; k <= (small ? 1 : 3); k++) {
            const a = x + k * 0.787,
              b = z + t * 0.79
            if (small) chair(a, b, t, 0x903327)
            else {
              block(a, b, 0.37, 0.37)
              const occupied = usesSeat(name, kind, seats.length)
              seats.push({ x: a + room.x, z: b - B, y: 0, yaw: t > 0 ? 0 : pi, occupied })
              tube(a, 0.235, b, 0.067, 0.46, 0.067, steel)
              tube(a, 0.036, b, 0.185, 0.056, 0.185, steel)
              tube(a, 0.456, b, 0.355, 0.048, 0.355, 0xd1d6cf)
              tube(a, 0.485, b, 0.331, 0.014, 0.331, 0xa6b6ba)
              box(a, 0.184, b - t * 0.18, 0.046, 0.05, 0.411, steel)
              if (occupied) tray(a, z + t * 0.226)
              if (k === 0 && t === 1) {
                tube(a - 0.352, 0.927, z, 0.079, 0.3, 0.079, j % 2 ? 0xb53627 : 0x1b6f77)
                tube(a - 0.352, 1.092, z, 0.047, 0.04, 0.047, dark)
              }
            }
          }
      }
    }
  }
  function bedroom(s, z, slot, third) {
    const pos = z + slot
    const timber = women ? 0xc68742 : 0x936041
    const color = women ? 0xf7ecdc : pick([0x486482, 0xa05c54, 0x498576, 0x607589])
    const x = s * 4.16
    block(x, pos, 2.02, 1.024)
    for (const t of [-1, 1]) {
      for (const u of [-1, 1]) box(x + t * 0.929, 0.206, pos + u * 0.45, 0.068, 0.412, 0.068, timber)
      wood(x + s * t * 0.991, t > 0 ? 0.387 : 0.272, pos, 0.066, t > 0 ? 0.776 : 0.55, 1.03, timber)
    }
    wood(x, 0.372, pos, 2.051, 0.117, 1.042, timber)
    round(x, 0.498, pos, 1.95, 0.148, 1.016, 0xf2ebde)
    round(x + 0.711 * s, 0.621, pos, 0.37, 0.145, 0.726, white)
    round(x - 0.313 * s, 0.588, pos, 1.293, 0.055, 1.011, color)
    for (let j = 0; j < 3; j++)
      box(x - 0.679 * s + j * 0.052 * s, 0.617, pos, 0.013, 0.004, 1.006, 0xd6d9cf)
    const wardrobe = z + (third ? -1.34 : slot)
    wood(1.947 * s, 1.09, wardrobe, 0.954, 2.18, 1.024, women ? oak : 0xb7b8b1)
    block(s * 1.947, wardrobe, 0.954, 1.024)
    for (const t of [-1, 1]) {
      box(2.444 * s, 1.091, wardrobe + 0.256 * t, 0.036, 2.138, 0.496, women ? 0xd3a66a : 0xc6c6be)
      box(2.48 * s, 1.15, wardrobe + 0.051 * t, 0.053, 0.217, 0.036, steel)
    }
    const desk = s * 6.431,
      seat = s * 5.69
    table(desk, pos, 0.798, 1.238, women ? oak : 0xe6dcca)
    book(desk, 0.785, pos + 0.292)
    tube(desk, 0.914, pos - 0.349, 0.086, 0.287, 0.086, pick([0x3f768e, 0x834b39, 0x6c8082]))
    tube(desk, 1.07, pos - 0.349, 0.061, 0.04, 0.061, steel)
    block(seat, pos, 0.49, 0.465)
    const yaw = (-s * pi) / 2
    const occupied = usesSeat(name, kind, seats.length)
    seats.push({ x: seat + room.x, z: pos - B, y: 0, yaw, occupied })
    const plastic = women ? 0x6a3824 : 0x493c37
    round(seat, 0.453, pos, 0.459, 0.056, 0.48, plastic)
    for (const t of [-1, 1]) {
      for (const u of [-1, 1])
        tube(
          seat + t * 0.18,
          0.221,
          pos + u * 0.193,
          0.047,
          0.443,
          0.046,
          plastic,
          0,
          u * 0.063,
          -t * 0.068,
        )
      round(seat, 0.638, pos + t * 0.231, 0.432, 0.042, 0.042, plastic)
      tube(seat + s * 0.135, 0.54, pos + t * 0.23, 0.037, 0.159, 0.04, plastic)
    }
    for (let j = -5; j <= 5; j++)
      box(seat - s * 0.213, 0.677, pos + 0.039 * j, 0.032, 0.41, 0.025, plastic)
    round(seat - s * 0.218, 0.877, pos, 0.047, 0.077, 0.46, plastic)
    if (occupied) {
      box(s * 6.185, 0.783, pos, 0.22, 0.011, 0.344, white)
      for (let j = -4; j <= 4; j++) box(s * 6.185 + 0.019 * j, 0.79, pos, 0.003, 0.003, 0.261, ink)
    }
  }
  function hostel() {
    for (const s of [-1, 1]) {
      const spacing = D / room.bays,
        half = spacing / 2
      for (let j = 0; j < room.bays; j++) {
        const z = -B + (j + 0.5) * spacing
        if (j > 0) partition(s * 4.17, z - half, 5.66, 0.13)
        for (const t of [-1, 1]) {
          partition(1.36 * s, z + ((0.62 + half) / 2) * t, 0.128, half - 0.62)
          box(1.36 * s, 1.14, z + 0.61 * t, 0.19, 2.28, 0.08, 0x593623)
          bedroom(s, z, t * (half - 0.768), false)
        }
        if (name === 'Block L & M' && j % 2 === 0) bedroom(s, z, 0, true)
        for (let k = 0; k < 4; k++) box(s * 1.263, 2.704 + k * 0.062, z, 0.045, 0.041, 1.135, 0x603c2b)
        light(s * 4.177, 2.26, z - half + 0.098, 1.31, 0.073, 0.05, 0xfffcdd)
        wood(1.36 * s, 1.15, z + 1.19, 0.175, 2.3, 1.14, women ? oak : 0x64352b)
        box(1.36 * s, 2.7, z, 0.14, 0.87, 1.27, white)
        label(
          (name.match(/^. Wing/) ? name[0] + ' · ' : '') + (101 + level * 100 + j * 2 + (s > 0 ? 1 : 0)),
          1.26 * s,
          2.53,
          z,
          0.58,
          0.19,
          (-s * pi) / 2,
        )
        fan(4.43 * s, z)
      }
    }
    label(name, 0, 1.9, -B + 0.04, 2.27, 0.38)
  }
  function offices() {
    notice(-L + 1.54, -B + 0.09)
    clock(L - 1, 2.53, -B + 0.075)
    const reception = kind === 'admin' || kind === 'clinic'
    if (kind === 'clinic') {
      for (const s of [-1, 1]) {
        const x = s * 4.37
        block(x, -3, 0.18, 2.72)
        for (const t of [-1, 1]) tube(x, 0.917, -3 + t * 1.27, 0.036, 1.81, 0.036, steel)
        for (let k = 0; k < 25; k++)
          tube(x, 1.04, -4.2 + k * 0.1, 0.153, 1.411, 0.129, k % 2 ? 0x286754 : 0x367f75)
      }
      for (let i = 0; i < 5; i++) {
        box(0, 0.35 + i * 0.36, -B + 0.37, 1.684, 0.043, 0.531, white)
        for (let j = -3; j <= 3; j++)
          box(j * 0.226, 0.481 + i * 0.36, -B + 0.38, 0.191, 0.212, 0.21, j % 2 ? 0x99c5c1 : 0xeae3d1)
      }
      block(0, -B + 0.37, 1.75, 0.58)
    }
    if (reception) counter(0, 1, kind === 'clinic' ? 'RECEPTION' : 'STUDENT SERVICES')
    else {
      partition(0, -2, 0.14, 7.9)
      for (const s of [-1, 1]) {
        partition(s * 4.5, 1.9, 4, 0.12)
        label('OFFICE   ' + (s === 1 ? '02' : '01'), s * 3.56, 1.71, 1.99, 1.38, 0.26)
      }
    }
    for (const s of [-1, 1]) {
      if (kind === 'clinic') bed(3.32 * s, -3, -1, true)
      else {
        const x = s * 3.36
        table(x, -2.4, 2.25, 0.98)
        pc(x, -2.18, 0.78, true)
        chair(x, -3.24, -1)
        book(x + 0.79, 0.783, -2.35)
        for (const d of [-1, 1]) chair(x + d * 0.57, -1.39)
      }
      for (let j = 0; j < 3; j++) chair((1.67 + j * 0.69) * s, B - 1, 1, 0x395970)
    }
    if (reception) label(name, 0, 2, -B + 0.075, 4, 0.55)
  }
  function recreation() {
    if (sport) {
      // DAU sports photographs, pp. 5–8. Three adjacent green mats
      // with a continuous net line and dark doors below the gallery.
      for (const x of [-7.85, 0, 7.85]) {
        box(x, 0.001, 0, 7.76, 0.006, 15.48, 0x187261)
        for (const t of [-1, 1]) {
          for (const u of [2.59, 3.05]) box(x + u * t, 0.008, 0, 0.041, 0.012, 13.41, white)
          for (const z of [1.98, 5.94, 6.7]) box(x, 0.008, z * t, 6.12, 0.012, 0.042, white)
          box(x, 0.008, t * 4.34, 0.04, 0.012, 4.72, white)
          tube(x + t * 3.12, 0.78, 0, 0.061, 1.56, 0.061, ink)
          wood(x + 1.88 * t, 1.2, -B + 0.125, 1.52, 2.4, 0.1, 0x6f3726)
          box(x + 1.88 * t, 1.2, -B + 0.18, 0.03, 2.4, 0.025, dark)
        }
        box(x, 1.55, 0, 6.31, 0.061, 0.042, white)
        for (let i = -60; i <= 60; i++) box(x + i * 0.05, 1.16, 0, 0.006, 0.72, 0.006, dark)
        for (let i = 0; i <= 14; i++) box(x, 0.8 + i * 0.05, 0, 6, 0.006, 0.006, dark)
        block(x, 0, 6.26, 0.065)
      }
      box(0, 3.77, B - 0.52, W, 0.22, 1.18, white)
      box(0, 4.717, B - 1.08, W, 0.042, 0.051, 0x295542)
      for (let x = -L; x < L; x += 0.24) box(x, 4.24, B - 1.08, 0.031, 0.882, 0.035, 0x295542)
      // Blue table with red tubular chassis and folding feet.
      const end = -14.2
      for (const z of [-4, 2.5]) {
        block(end, z, 1.53, 2.74)
        for (const side of [-1, 1]) {
          box(end, 0.737, z + side * 0.69, 1.525, 0.046, 1.36, 0x225787)
          box(end + side * 0.752, 0.762, z, 0.02, 0.005, 2.74, white)
          box(end, 0.762, z + side * 1.36, 1.525, 0.005, 0.02, white)
          box(end + side * 0.628, 0.671, z, 0.038, 0.056, 2.62, 0x902c25)
          for (const k of [-1, 1]) {
            box(end + side * 0.628, 0.39, z + k * 1.09, 0.04, 0.68, 0.04, 0xba3027)
            tube(end + side * 0.628, 0.057, z + k * 1.09, 0.104, 0.04, 0.104, dark, 0, 0, pi / 2)
          }
        }
        box(end, 0.762, z, 0.008, 0.005, 2.74, white)
        box(end, 0.837, z, 1.82, 0.153, 0.019, ink)
        box(end, 0.915, z, 1.82, 0.009, 0.025, white)
      }
      for (const z of [-3.6, 3.6]) {
        const x = 14.12
        table(x, z, 1.1, 1.1, 0xc99661)
        for (const t of [-1, 1]) chair(x, z + t * 0.85, t, 0x5e4342)
        if (z < 0) {
          for (let j = 0; j < 8; j++)
            for (let k = 0; k < 8; k++) {
              const u = x + (j - 3.5) * 0.084,
                v = z + (k - 3.5) * 0.084
              box(u, 0.782, v, 0.084, 0.011, 0.084, (j + k) % 2 ? 0x694932 : 0xd7b882)
              if (k < 2 || k > 5) {
                const tint = k < 2 ? 0x382a21 : 0xf5deb1
                const h = k === 1 || k === 6 ? 0.051 : 0.081
                tube(u, 0.798, v, 0.048, 0.02, 0.048, tint)
                tube(u, 0.802 + h / 2, v, 0.022, h, 0.022, tint)
                tube(u, 0.804 + h, v, 0.036, 0.026, 0.036, tint)
              }
            }
        } else {
          wood(x, 0.79, z, 0.84, 0.036, 0.84, 0xe0bb79)
          for (const t of [-1, 1]) {
            wood(x + t * 0.433, 0.82, z, 0.048, 0.066, 0.902, 0x523425)
            wood(x, 0.82, z + t * 0.433, 0.902, 0.066, 0.048, 0x523425)
            for (const k of [-1, 1]) tube(x + t * 0.376, 0.81, z + k * 0.376, 0.058, 0.008, 0.058, dark)
          }
          tube(x, 0.814, z, 0.033, 0.012, 0.033, 0xb42a30)
          for (let j = 0; j < 18; j++) {
            const theta = (2 * pi * j) / (j < 6 ? 6 : 12),
              r = j < 6 ? 0.034 : 0.069
            tube(
              x + r * Math.cos(theta),
              0.814,
              z + r * Math.sin(theta),
              0.032,
              0.012,
              0.032,
              j % 2 ? dark : white,
            )
          }
        }
      }
    } else {
      for (let i = -2; i <= 2; i++) {
        box(i * 2, 1.38, -B + 0.128, 1.982, 1.96, 0.042, 0xb8cad0)
        box(i * 2, 2.36, -B + 0.156, 1.995, 0.034, 0.051, steel)
      }
      for (const s of [-1, 1])
        for (let i = -1; i < 2; i++) {
          box(3 * s, 0.014, i * 3.23, 2.7, 0.027, 2.7, 0x272c31)
          const x = 3 * s,
            z = i * 3.23
          block(x, z, 2.38, 1.92)
          for (const t of [-1, 1]) {
            box(x + t * 0.76, 0.9, z, 0.077, 1.8, 0.07, steel)
            tube(x + t * 0.91, 1.29, z, 0.47, 0.15, 0.47, dark, 0, 0, pi / 2)
          }
          tube(x, 1.29, z, 0.035, 2.31, 0.035, steel, 0, 0, pi / 2)
          round(x, 0.51, z + 0.53, 0.44, 0.113, 1.5, 0x762434)
          box(x, 0.24, z + 0.56, 0.2, 0.48, 1.35, dark)
        }
    }
    if (!sport) label(title, 0, 2.23, -B + 0.1, 4, 0.55)
  }
  switch (kind) {
    case 'lecture':
      lectureHall()
      break
    case 'dorm':
      hostel()
      break
    case 'mealRoom': {
      for (const t of [-1, 1]) {
        for (let i = -1; i <= 1; i++) {
          const x = t * 3.32,
            z = i * 3.31
          table(x, z, 2.08, 1.08, 0xd9d5c9, true)
          for (const k of [-1, 1])
            for (const side of [-1, 1]) chair(x + k * 0.49, z + 0.837 * side, side)
        }
        box(t * (L - 0.521), H - 0.62, 0, 1.051, 0.555, D, 0x85969c)
        for (let z = -4.8; z < 6; z += 3.2) {
          box(t * (L - 1.063), H - 0.67, z, 0.051, 0.256, 0.77, dark)
          for (let j = -2; j <= 2; j++)
            box(t * (L - 1.093), H - 0.67 + j * 0.045, z, 0.021, 0.019, 0.754, steel)
          for (let k = 0; k < 19; k++)
            tube(
              t * (L - 0.234),
              1.88,
              z - 0.82 + 0.091 * k,
              0.154,
              1.946,
              0.148,
              k % 2 ? 0x9d8974 : 0xc7b49c,
            )
        }
      }
      label('FACULTY CANTEEN', 0, 2.35, -B + 0.124, 3.15, 0.393)
      break
    }
    case 'coffee':
    case 'dining':
      dining()
      break
    case 'library':
      counter(-3, 4, 'CIRCULATION')
      notice(6, -B + 0.09)
      clock(3, 2.52, -B + 0.09)
      for (let j = 0; j < 6; j++) book(-4.34, 1.04 + j * 0.046, 4.18)
      tube(-3, 1.16, 4, 0.24, 0.25, 0.24, 0xf5f1e8)
      for (let j = 0; j < 18; j++) {
        const a = j * 2.4
        round(
          -3 + 0.108 * Math.cos(a),
          1.37 + rand() * 0.084,
          4 + 0.108 * Math.sin(a),
          0.058,
          0.273,
          0.046,
          pick([0x386731, 0x509b55]),
          -a,
          0,
          -0.88,
        )
      }
      for (let i = 0; i < 6; i++) shelves(-8.85 + i * 1.99, -3.43, i + 1)
      for (let i = -1; i <= 1; i++) {
        table(6.33, 4.6 * i, 5.31, 1.21)
        for (const t of [-1, 1])
          for (let k = -1; k <= 1; k++) {
            chair(6.33 + 1.55 * k, 4.6 * i + t * 0.93, t)
            if (rand() > 0.34) book(6.82 + 1.55 * k, 0.78, 4.6 * i + t * 0.31)
          }
      }
      label('RESOURCE CENTRE', 0, 2.59, -B + 0.05, 5.3, 0.56)
      label('STACKS', -4, 2.84, -0.6, 2, 0.35)
      label('READING AREA', 6, 2.84, 6.4, 2, 0.35)
      for (const x of [-4, 6])
        for (const s of [-1, 1])
          tube(x + s * 0.89, (H + 3) / 2, x === -4 ? -0.6 : 6.4, 0.014, H - 3, 0.014, dark)
      break
    case 'studio':
      for (let j = -35; j <= 35; j++)
        box(
          j * 0.15,
          1.774,
          -B + 0.171 + 0.025 * (j % 2),
          0.165,
          3.47,
          0.113,
          j % 2 ? 0x272431 : 0x36343f,
        )
      label('M M D    /    Design studio', 0, 2.76, -B + 0.32, 3.82, 0.45)
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const x = s * (1.48 + j * 1.35),
            z = -3.23
          block(x, z, 1.04, 0.7)
          for (const t of [-1, 1]) wood(x + t * 0.355, 0.91, z, 0.049, 1.82, 0.055, oak, 0, 0, t * 0.127)
          wood(x, 0.893, z - 0.303, 0.067, 1.83, 0.076, oak, 0, 0.324)
          wood(x, 0.846, z + 0.056, 1.02, 0.065, 0.16, oak)
          box(x, 1.295, z + 0.046, 0.806, 0.846, 0.036, 0xfff3da)
          tube(x, 1.333, z + 0.071, 0.409, 0.016, 0.409, [0x994633, 0x0d6978, 0xd0a346][j], 0, pi / 2)
          box(x + 0.161, 1.129, z + 0.084, 0.212, 0.22, 0.012, ink)
        }
        for (let j = 0; j < 2; j++) {
          const z = -0.72 + j * 2.54
          table(2.91 * s, z, 3.557, 0.846, 0xaa613b)
          for (const t of [-1, 1]) {
            const x = 2.91 * s + t * 0.855
            pc(x, z - 0.116)
            chair(x, z + 0.682, 1, 0xb0552d)
          }
        }
      }
      break
    case 'lab':
    case 'classroom':
    case 'electronics':
    case 'reading':
      board(0, -B + 0.13, 5, kind === 'lab' && name === 'Resource Centre' ? 'Digital resources' : title)
      deskRows(kind === 'lab' ? 5 : 4, kind === 'lab' ? 4 : 3, kind === 'lab')
      if (kind === 'electronics')
        for (const s of [-1, 1])
          for (let j = 0; j < 4; j++) {
            const z = -B + 3.12 + j * 2.37,
              x = s * 3.4
            box(x, 0.98, z, 0.74, 0.41, 0.37, white)
            box(x - 0.09, 0.98, z + 0.192, 0.43, 0.329, 0.01, dark)
            for (let i = 0; i < 4; i++)
              tube(x + 0.19 + i * 0.045, 0.97, z + 0.195, 0.034, 0.052, 0.034, dark, 0, pi / 2)
          }
      break
    case 'admin':
    case 'faculty':
    case 'clinic':
      offices()
      break
    case 'sport':
    case 'gym':
      recreation()
      break
    case 'plant':
      for (const t of [-1, 1])
        for (let j = -1; j <= 1; j++) {
          const x = t * 1.77
          block(x, j * 1.69, 0.99, 1.5)
          box(x, 1.12, j * 1.69, 0.99, 2.24, 1.5, steel)
          for (let k = 0; k < 9; k++)
            box(x - t * 0.5, 0.45 + k * 0.045, j * 1.69, 0.035, 0.025, 0.98, dark)
          for (let i = 0; i < 4; i++)
            light(x - t * 0.5, 1.57, j * 1.69 + i * 0.13, 0.04, 0.06, 0.06, i ? 0x9af6b0 : 0xff5222)
        }
      break
    default: {
      const small = kind === 'annex'
      label(name, 0, kind === 'lounge' ? 2.6 : 2.34, -B + 0.06, small ? 2.12 : 4.8, 0.44)
      const desk = kind === 'home' ? 1.22 : 0
      table(desk, -B + 1.81, small ? 2.11 : 3.6, 1.03)
      chair(desk - 0.49, -B + 0.89, -1)
      book(desk + 0.25, 0.79, -B + 1.58)
      if (!small) {
        if (kind === 'lounge') {
          round(0, 1.532, -B + 0.132, 2.282, 1.292, 0.119, dark)
          panel(screen, 0, 1.532, -B + 0.201, 2.18, 1.19)
          for (const t of [-1, 1]) box(1.32 * t, 1.432, -B + 0.139, 0.187, 0.58, 0.189, dark)
        }
        if (kind === 'home') {
          partition(-1, -B + 2.42, 0.12, 4.84)
          bed(-3, -B + 1.89, -1)
        }
        for (const t of [-1, 1]) {
          round(3.72 * t, 0.35, 1.69, 1.19, 0.61, 3.57, 0x355269)
          round(4.27 * t, 0.77, 1.69, 0.23, 0.71, 3.57, 0x345068)
          block(3.72 * t, 1.69, 1.19, 3.57)
        }
        table(0, 1.51, 2.32, 1.27)
        book(0.31, 0.78, 1.71)
      }
    }
  }
  if (['library', 'reading', 'lab', 'classroom', 'electronics', 'admin', 'lecture'].includes(kind)) {
    for (const s of [-1, 1]) {
      const y = lecture ? H - 0.57 : H - 0.34
      round(s * (L - 2.2), y, -B + 0.22, 1.65, 0.394, 0.368, white)
      box(s * (L - 2.2), y - 0.11, -B + 0.414, 1.51, 0.096, 0.01, 0x53514a)
      for (let j = 0; j < 3; j++)
        box(s * (L - 2.2), y - 0.144 + 0.034 * j, -B + 0.429, 1.51, 0.012, 0.035, 0x999992)
    }
  }
  for (const [type, items] of batches) {
    const geo =
      type === 'tube'
        ? new T.CylinderGeometry(0.5, 0.5, 1, 16)
        : type === 'round'
          ? new RoundedBoxGeometry(1, 1, 1, 1, 0.124)
          : new T.BoxGeometry()
    const mat =
      type === 'glow'
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial({
            map: type === 'wood' ? grain : null,
            normalMap:
              type === 'wood' && atmosphere.quality.value > 0 ? texture('wood_table_001_nor_gl') : null,
            normalScale: new T.Vector2(0.32, 0.32),
            roughness: type === 'steel' ? 0.29 : type === 'tube' ? 0.38 : 0.77,
            metalness: type === 'steel' ? 0.31 : type === 'tube' ? 0.16 : 0,
          })
    if (type === 'wood') {
      mat.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <map_fragment>',
          'vec3 plank=texture2D(map,vMapUv).rgb; diffuseColor.rgb*=mix(vec3(.79),plank*vec3(2.4,3.1,4.3),.54);',
        )
      }
    }
    const m = new T.InstancedMesh(geo, mat, items.length)
    items.forEach(([matrix, color], i) => {
      m.setMatrixAt(i, matrix)
      m.setColorAt(i, color)
    })
    m.receiveShadow = m.castShadow = type !== 'glow' && type !== 'fixture'
    scene.add(m)
  }
  function height(z) {
    return lecture ? Math.min(1.89, Math.max(0, ((z + B - 4.68 + 0.54) * 1.89) / hallRun)) : 0
  }

  function animate(dt, minutes) {
    for (const f of fans) f.rotation.y += dt * 4
    for (const { hand, hours } of hands) hand.rotation.z = (-minutes * 2 * pi) / (hours ? 720 : 60)
  }
  return { scene, animate, occupied, height, walls, seats, occluders }
}
