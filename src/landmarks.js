import { inCourt, terrace, at, tableFrame } from './food.js'
import { tiers, center, edges, blocked, nearRoad, paths, inside } from './ground.js'

export function thali(add, xx, zz) {
  add('disk', xx, 0.827, zz, 0.382, 0.022, 0.349, '#929fa4')
  add('disk', xx, 0.841, zz, 0.371, 0.008, 0.337, '#dbe3e2')
  add('disk', xx, 0.846, zz, 0.354, 0.005, 0.321, '#94a4a6')
  for (let j = 0; j < 3; j++)
    add(
      'disk',
      xx + 0.058 + j * 0.003,
      0.851 + 0.006 * j,
      zz + 0.012,
      0.185,
      0.006,
      0.174,
      j % 2 ? '#b78247' : '#e6bd7c',
    )
  for (let j = 0; j < 14; j++) {
    const angle = j * 2.4,
      r = 0.02 + j * 0.004
    add(
      'disk',
      xx + 0.064 + r * Math.cos(angle),
      0.868,
      zz + 0.012 + r * Math.sin(angle),
      0.012 + (j % 3) * 0.005,
      0.002,
      0.009,
      j % 2 ? '#c5894e' : '#a86d39',
    )
  }
  for (const t of [-1, 1]) {
    const u = xx - 0.082,
      v = zz + t * 0.057
    add('disk', u, 0.873, v, 0.106, 0.058, 0.106, '#96a2a5')
    add('disk', u, 0.905, v, 0.109, 0.008, 0.109, '#d7dfdf')
    add('disk', u, 0.909, v, 0.096, 0.005, 0.096, t < 0 ? '#b44d19' : '#e9a030')
    for (let j = 0; j < 6; j++)
      add(
        'disk',
        u + Math.cos(j) * 0.028,
        0.914,
        v + Math.sin(j) * 0.029,
        0.013,
        0.008,
        0.017,
        j % 2 ? '#5e7521' : '#de8731',
      )
  }
  add('disk', xx + 0.26, 0.9, zz, 0.071, 0.166, 0.072, '#91a4ae')
  add('disk', xx + 0.26, 0.984, zz, 0.076, 0.014, 0.076, '#c7d0ce')
  add('disk', xx + 0.26, 0.992, zz, 0.067, 0.003, 0.067, '#52616b')
}

export function landmarks({ add, box, polygon, sign, scene, bush, posts }) {
  const ivory = '#e3dfcf',
    steel = '#4a4b45'
  function board(text, x, y, z, angle, width = 3, height = 0.5) {
    const label = sign(text, width, height, '#e9e9df', '#25394b')
    label.position.set(x, y, z)
    label.rotation.y = angle
    scene.add(label)
  }
  const benches = []
  function bench(x, z, r) {
    benches.push({ x, z, yaw: r })
    // Pink precast benches with pierced ends and separated back rails.
    const wood = '#bc7e79'
    for (let j = -2; j <= 2; j++) posts.push([x + j * 0.43 * Math.cos(r), z - j * 0.43 * Math.sin(r)])
    for (const d of [-0.86, 0.86]) {
      box(
        x + Math.cos(r) * d - 0.2 * Math.sin(r),
        0.69,
        z - Math.sin(r) * d - 0.2 * Math.cos(r),
        0.105,
        0.65,
        0.093,
        wood,
        r,
      )
      box(x + Math.cos(r) * d, 0.665, z - Math.sin(r) * d, 0.123, 0.061, 0.54, wood, r)
    }
    for (const y of [0.72, 0.915])
      box(x - 0.211 * Math.sin(r), y, z - 0.211 * Math.cos(r), 2.13, 0.134, 0.07, wood, r)
    for (let i = -1; i <= 1; i++)
      box(x + Math.sin(r) * i * 0.17, 0.445, z + Math.cos(r) * i * 0.17, 2.15, 0.09, 0.153, wood, r)
    for (const d of [-0.81, 0.81])
      box(x + Math.cos(r) * d, 0.22, z - Math.sin(r) * d, 0.15, 0.44, 0.41, wood, r)
  }
  function walkway() {
    let offset = 18
    for (const path of paths) {
      if (path.road || path.link) continue
      edges(path.pts, ([x, z], [a, b], l, r) => {
        while (offset < l) {
          const px = x + offset * Math.cos(r),
            pz = z - offset * Math.sin(r)
          const side = Math.sin(px) > 0 ? 1 : -1
          const at = (d) => [px + Math.sin(r) * d * side, pz + Math.cos(r) * d * side]
          const [bx, bz] = at(2.26)
          const entrance =
            (Math.abs(bz - 172) < 3 && Math.abs(bx + 166) < 45) ||
            (Math.abs(bz - 15.2) < 3 && Math.abs(bx + 180) < 48)
          if (
            !entrance &&
            !inCourt(bx, bz) &&
            !(Math.abs(bx + 291) < 10 && Math.abs(bz - 16) < 7) &&
            !blocked([bx, bz]) &&
            !nearRoad([bx, bz], 0.6)
          )
            bench(bx, bz, side > 0 ? r + Math.PI : r)
          offset += 41
        }
        offset -= l
        if (l > 7 && Math.sin(x + z) > 0.2) {
          for (let i = 0; i < l; i += 1.33) {
            const u = x + i * Math.cos(r) - 1.85 * Math.sin(r),
              v = z - i * Math.sin(r) - 1.85 * Math.cos(r)
            if (!inCourt(u, v) && !blocked([u, v]) && !nearRoad([u, v], 0.24)) bush(u, 0.29, v, 0.81)
          }
        }
      })
    }
    for (const [x, z, r, lines] of [
      [
        -52,
        9,
        Math.PI / 2,
        [
          '←  Lecture Theatres 1 · 2 · 3',
          '←  Continuing Education',
          '←  Hall of Residence Men',
          '→  Hall of Residence Women',
        ],
      ],
      [
        -118,
        9,
        Math.PI / 2,
        ['↑  Continuing Education', '↑  Seminar Room', '←  Class Rooms & Workshop'],
      ],
      [-99.2, -18.4, 0.63, ['↑  Resource Centre', '↑  Faculty Blocks']],
      [-251, -18, Math.PI / 2, ['→  Open Air Theatre']],
      [-76, -26, 0, ['←  Resource Centre', '←  Faculty Blocks']],
    ]) {
      posts.push([x, z])
      box(x, 1, z, 0.105, 2, 0.105, ivory)
      const w = lines.length > 1 ? 2.56 : 1.97
      for (let j = 0; j < lines.length; j++) {
        const y = 1.96 - 0.298 * j
        box(x, y, z, w + 0.06, 0.294, 0.129, steel, r)
        board(lines[j], x + 0.068 * Math.sin(r), y, z + 0.068 * Math.cos(r), r, w, 0.276)
      }
      for (const a of [-1, 1]) bush(x + 0.62 * a, 0.3, z, 0.68)
    }
  }

  function theater(b) {
    // The narrow northern end of the fan is the stage. Keep both radial aisles clear.
    polygon(b, 0.06, -0.052, '#ffedcd')
    const x = -287.6,
      z = -60.4
    box(x, 0.36, z + 2.65, 16, 0.72, 7.1, '#ad826a')
    box(x, 2.15, z - 0.59, 16.2, 4.3, 0.39, '#c9bb9f')

    // Wedge edges meet on a radial line, without rectangular notches at the joins.
    for (const { radius, angle, height, aisle } of tiers) {
      const ring = (depth) => ({
        pts: [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([side, edge]) => {
          const distance = (radius + depth * edge) / Math.cos(0.025)
          const a = angle + 0.025 * side
          return [x + distance * Math.sin(a), z + distance * Math.cos(a)]
        }),
      })
      polygon(ring(0.93), height, 0, aisle ? '#c9bca8' : '#b9a896')
      if (!aisle) polygon(ring(0.38), 0.11, height, '#f1e7cf')
    }
  }

  function foodCourt() {
    // Picnic tables stand on steel frames beneath a translucent shade net.
    const x = -291.74,
      z = 16.61
    for (const side of [-1, 1]) {
      add('net', x, 4.25, z + side * 2.52, 13.94, 0.05, 5.35, '#3d9b88', 0, side * 0.262)
      for (let j = 0; j <= 10; j++)
        box(x, 4.88 - j * 0.135, z + side * j * 0.504, 13.94, 0.038, 0.036, steel)
      for (let j = -8; j <= 8; j += 2) {
        const u = x + j * 0.84
        box(u, 4.17, z + side * 2.52, 0.048, 0.087, 5.3, ivory, 0, side * 0.262)
        if (j % 4 === 0) {
          if (j !== 0) add('disk', u, 1.77, z + side * 4.91, 0.087, 3.54, 0.087, ivory)
          box(u, 3.51, z + side * 2.52, 0.063, 0.06, 5.13, steel)
          for (let k = 0; k < 5; k++) {
            const d = side * (k + 0.5)
            box(
              u,
              3.51 + (5 - k) * 0.061,
              z + d,
              0.044,
              0.049,
              1.085,
              steel,
              0,
              side * (k % 2 ? -0.37 : 0.37),
            )
          }
          if (j !== 0) add('bulb', u, 3.418, z + side * 2.33, 0.22, 0.087, 1.28, '#fffbe3')
        }
      }
    }
    const worldAdd = add
    for (const table of terrace) {
      const site = tableFrame(table)
      function add(type, u, y, v, w, h, d, color) {
        const [x, z] = at(site, u, v)
        worldAdd(type, x, y, z, w, h, d, color, site.yaw)
      }
      const box = (...args) => add('paint', ...args)
      const frame = '#492f26'
      for (let k = -2; k <= 2; k++)
        add('wood', 0, 0.779, 0.165 * k, 2.39, 0.073, 0.161, k % 2 ? '#946443' : '#aa7650')
      for (const s of [-1, 1]) {
        box(0, 0.681, s * 0.344, 2.34, 0.103, 0.067, frame)
        for (const t of [-1, 1]) {
          box(s * 0.98, 0.417, t * 0.304, 0.064, 0.674, 0.063, frame)
          add('disk', s * 0.98, 0.817, t * 0.337, 0.027, 0.004, 0.027, '#665848')
        }
        box(s * 0.98, 0.069, 0, 0.083, 0.09, 1.94, frame)
        for (const t of [-1, 1]) {
          box(s * 0.98, 0.269, t * 0.827, 0.078, 0.428, 0.073, frame)
          add('wood', 0, 0.474, s * 0.822 + t * 0.088, 2.38, 0.058, 0.17, '#946344')
        }
        const xx = -s * 0.42,
          zz = s * 0.23
        thali(add, xx, zz)
      }
      add('disk', 0, 0.993, 0, 0.1, 0.351, 0.1, site.x < -291 ? '#752d31' : '#245e67')
      add('disk', 0, 1.01, 0, 0.103, 0.139, 0.103, '#e5d7b9')
      for (const y of [0.96, 1.06]) add('disk', 0, y, 0, 0.105, 0.014, 0.105, '#8c4239')
      add('disk', 0, 1.194, 0, 0.064, 0.057, 0.064, steel)
    }
  }

  function court(area) {
    const [x, z] = center(area.pts)
    const angle = 0.0225
    function stripe(u, v, w, d, color = '#eae4cb', y = 0.032) {
      box(x + u + v * angle, y, z + v - u * angle, w, 0.012, d, color, angle)
    }
    stripe(0, 0, 18.85, 33.48, '#688577', 0.002)
    stripe(0, 0, 15, 28, '#7194a3', 0.009)
    stripe(0, 0, 15, 0.09)
    for (const side of [-1, 1]) {
      stripe(7.5 * side, 0, 0.1, 28)
      stripe(0, 14 * side, 15, 0.1)
      stripe(0, 11.1 * side, 4.8, 5.75, '#b66149', 0.019)
      const px = x + angle * side * 14.75,
        pz = z + 14.75 * side
      posts.push([px, pz])
      for (let j = 0; j <= 56; j++) {
        const a = -1.365 + (2.73 * j) / 56
        const u = 6.75 * Math.sin(a),
          v = side * (12.48 - 6.75 * Math.cos(a))
        box(
          x + u + v * angle,
          0.041,
          z + v - u * angle,
          0.347,
          0.011,
          0.065,
          '#f0ecdb',
          angle - side * a,
        )
        if (j < 56) {
          const theta = (j * 2 * Math.PI) / 56
          box(
            x + angle * side * 8.2 + 1.8 * Math.sin(theta),
            0.04,
            z + side * 8.2 + 1.8 * Math.cos(theta),
            0.21,
            0.014,
            0.059,
            '#f0ecdb',
            theta,
          )
        }
      }
      box(px, 1.8, pz, 0.135, 3.6, 0.135, steel)
      box(px, 3.44, pz - side * 0.97, 0.105, 0.11, 2, steel)
      box(px, 3.46, pz - 2 * side, 1.84, 1.05, 0.095, '#efebd6')
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6
        box(
          px + 0.23 * Math.sin(a),
          3.05,
          pz - 2.3 * side + 0.23 * Math.cos(a),
          0.125,
          0.04,
          0.032,
          '#cb552d',
          a,
        )
      }
      if (side > 0)
        for (let i = 0; i < 32; i++) {
          const a = (i * Math.PI) / 16
          box(x + 1.81 * Math.sin(a), 0.035, z + 1.81 * Math.cos(a), 0.36, 0.02, 0.091, '#efe9d7', a)
        }
    }
  }
  return { walkway, theater, foodCourt, court, board, benches }
}
