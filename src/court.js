import { thali } from './landmarks.js'
import * as T from 'three'
import {
  at,
  stairPoint,
  steps,
  run,
  outlets,
  huts,
  shade,
  courtPosts,
  fountain,
  hutSeats,
} from './food.js'

// Repeatable material grain only. All furniture positions are in food.js.
export function courtTexture(kind) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  let seed = 167
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  if (kind === 'wood') {
    ctx.fillStyle = '#d1c1a8'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = i % 3 ? '#5638241a' : '#fff1cf54'
      ctx.fillRect(rand() * 670 - 160, rand() * 512, rand() * 173, 0.3 + rand() * 1.6)
    }
  } else {
    ctx.fillStyle = '#645648'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 24000; i++) {
      const x = rand() * 512,
        y = rand() * 512,
        r = 0.9 + rand() * 2.8
      ctx.beginPath()
      ctx.ellipse(x, y, r, r * 0.74, rand() * 3.14, 0, Math.PI * 2)
      ctx.fillStyle = ['#84786b', '#a89a86', '#90867e', '#716562', '#c4b4a3', '#b5a698'][i % 6]
      ctx.fill()
      ctx.fillStyle = '#faead67a'
      ctx.fillRect(x - r * 0.56, y - r * 0.49, r * 0.82, 0.8)
    }
    for (let i = 0; i < 38; i++) {
      ctx.beginPath()
      ctx.ellipse(rand() * 512, rand() * 512, 4 + rand() * 6, 2.6, rand() * 3.14, 0, Math.PI * 2)
      ctx.fillStyle = i % 2 ? '#906638' : '#b38343'
      ctx.fill()
    }
  }
  return new T.CanvasTexture(canvas)
}

const iron = '#49423d',
  steel = '#a5aaa4',
  dark = '#293235',
  milk = '#ece8dc'
function shop(site, { add, scene, sign }) {
  const { width: w, yaw: r, name, kind, menu, number } = site
  function part(x, y, z, width, h, d, color, type = 'paint', roll = 0) {
    const [a, b] = at(site, x, z)
    add(type, a, y, b, width, h, d, color, r, 0, roll)
  }
  function label(x, y, z, width, h, title, bg, ink, sub = '') {
    const [a, b] = at(site, x, z)
    const plane = sign(title, width, h, bg, ink, sub)
    plane.position.set(a, y, b)
    plane.rotation.y = r
    scene.add(plane)
  }
  const accent =
    { nescafe: '#b61f23', coffee: '#632b24', dairy: '#185493', juice: '#396038' }[kind] || '#25464a'
  // Recessed serving bay, enamel tilework and narrow yellow tile stripe.
  part(0, 1.74, 0.23, w - 0.01, 2.86, 0.34, '#67665d', 'box')
  part(0, 0.51, 1.195, w - 0.015, 0.97, 0.25, '#adafa6')
  part(0, 1.029, 1.17, w - 0.01, 0.075, 0.4, '#454843')
  part(0, 1.05, 1.373, w - 0.014, 0.019, 0.01, '#a6aaa3')
  const n = Math.round(w / 0.226)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < 4; i++)
      part(
        ((j + 0.5 - n / 2) * w) / n,
        0.18 + i * 0.231,
        1.33,
        w / n - 0.005,
        0.226,
        0.023,
        j === n - 3 ? '#f3d966' : (i + j) % 4 ? '#efece0' : '#e6e5dc',
      )
  for (const s of [-1, 1]) {
    part(s * (w / 2 - 0.075), 1.65, 0.84, 0.146, 3.25, 1.29, number ? '#3f5356' : iron)
    part(s * (w / 2 - 0.159), 1.89, 1.32, 0.025, 1.59, 0.046, steel)
  }
  part(0, 2.98, 0.9, w - 0.012, 0.71, 1.72, accent)
  part(0, 3.41, 0.95, w - 0.01, 0.17, 2.07, '#eae9e1', 'box')
  part(0, 2.61, 0.94, 1.83, 0.042, 0.13, '#fffee6', 'bulb')
  for (let i = 0; i < 5; i++) part(0, 2.433 + i * 0.048, 1.43, w - 0.32, 0.044, 0.045, '#596363')
  label(
    0,
    2.986,
    1.77,
    w - 0.08,
    0.602,
    number && number < 4 ? number + '    ' + name : kind === 'nescafe' ? 'NESCAFÉ' : name,
    accent,
    '#fff9e8',
    kind === 'coffee' ? 'Ken’s Koffee ++' : menu.slice(0, 3).join('    ·    '),
  )
  // Warm service lights, shelves, stacked crockery and utensils.
  const coffee = kind === 'coffee' || kind === 'nescafe'
  // A compact board above the server stays legible from the queue.
  const boardX = coffee ? -0.665 : -0.142
  if (kind !== 'dairy') {
    part(boardX, 2.18, 0.423, 1.065, 0.394, 0.04, iron)
    label(
      boardX,
      2.18,
      0.451,
      1.022,
      0.354,
      menu[0],
      coffee ? '#285574' : accent,
      milk,
      menu.slice(1, 3).join(' · '),
    )
  }
  if (kind !== 'dairy')
    for (const y of [coffee ? 1.96 : 1.35, coffee ? 2.23 : 1.83]) {
      part(0.954, y, 0.57, 1.064, 0.044, 0.32, steel)
      for (let i = 0; i < 5; i++) {
        const x = i * 0.207 + 0.535
        part(x, y + 0.127, 0.6, 0.139, 0.199, 0.139, [milk, '#d5a354', '#ae4227', steel][i % 4], 'disk')
        part(x, y + 0.233, 0.6, 0.145, 0.023, 0.145, iron, 'disk')
      }
    }
  const left = -w / 2 + 0.58
  if (['nescafe', 'chai', 'coffee', 'dairy'].includes(kind)) {
    // Open-front cooler and product rows.
    part(left, 1.71, 0.73, 0.762, 1.25, 0.584, kind === 'dairy' ? '#2467ae' : '#b32d29')
    part(left, 1.644, 1.021, 0.656, 1.01, 0.023, '#202e33')
    for (let j = 0; j < 3; j++) {
      part(left, 1.163 + j * 0.326, 1.102, 0.672, 0.021, 0.175, '#c1cecc')
      for (let i = -2; i <= 2; i++) {
        const x = left + i * 0.117,
          y = 1.28 + j * 0.326
        part(x, y, 1.11, 0.081, 0.209, 0.08, [milk, '#dda746', '#a93727', '#517674'][j], 'disk')
        part(x, y + 0.12, 1.11, 0.046, 0.053, 0.046, '#eeeeea', 'disk')
        part(x, y + 0.02, 1.11, 0.084, 0.079, 0.084, ['#3889ab', '#ae3021', milk][j], 'disk')
      }
    }
    part(left, 2.138, 1.11, 0.646, 0.012, 0.08, '#e9ffff', 'bulb')
    if (kind === 'dairy') label(left, 2.236, 1.027, 0.654, 0.142, 'Amul', '#fcf8f0', '#cf252b')
  } else if (kind === 'biscuits') {
    for (let i = 0; i < 3; i++) {
      const x = left + i * 0.292
      part(x, 1.09, 1.157, 0.255, 0.047, 0.251, steel, 'disk')
      for (let j = 0; j < 7 - i; j++)
        part(
          x,
          1.131 + j * 0.041,
          1.157,
          0.212,
          0.038,
          0.212,
          ['#b07739', '#dcac67', '#733f23'][i],
          'disk',
        )
      part(x, 1.414 - i * 0.041, 1.157, 0.238, 0.04, 0.238, '#ad2725', 'disk')
    }
  } else if (kind === 'juice' || kind === 'snacks') {
    for (let i = 0; i < 3; i++) {
      const base = left + i * 0.5
      part(base, 1.115, 1.17, 0.49, 0.09, 0.371, '#72513b')
      for (let j = 0; j < 12; j++) {
        const fruit = kind === 'juice'
        part(
          base + ((j % 4) - 1.5) * 0.12,
          1.208,
          1.18 + (Math.floor(j / 4) - 1) * 0.121,
          0.115,
          fruit ? 0.12 : 0.078,
          0.119,
          (fruit ? ['#f89c23', '#82ad42', '#c0311d'] : ['#efc951', '#f9e4a2', '#ca7b2e'])[i],
          fruit ? 'petal' : 'paint',
        )
      }
    }
    for (const x of [left - 0.29, left + 1.39]) part(x, 1.315, 1.23, 0.024, 0.49, 0.024, steel)
    part(left + 0.55, 1.56, 1.17, 1.71, 0.025, 0.372, steel)
  } else {
    part(left + 0.15, 1.14, 0.956, 1.11, 0.129, 0.53, iron)
    for (let i = 0; i < 2; i++) {
      part(left - 0.09 + i * 0.48, 1.216, 0.976, 0.354, 0.038, 0.355, '#222623', 'disk')
      part(
        left - 0.09 + i * 0.48,
        1.24,
        0.976,
        0.272,
        0.018,
        0.26,
        kind === 'egg' ? '#ffefbd' : '#e7aa59',
        'disk',
      )
    }
  }
  const right = w / 2 - 0.63
  if (kind === 'juice') {
    // Fruit blender with a clear measuring scale and a side handle.
    part(right, 1.18, 1.144, 0.232, 0.23, 0.23, '#344648')
    part(right, 1.466, 1.144, 0.186, 0.354, 0.186, '#f1b144', 'disk')
    part(right, 1.658, 1.144, 0.211, 0.04, 0.211, dark, 'disk')
    part(right + 0.145, 1.493, 1.144, 0.024, 0.177, 0.029, steel)
    for (const dy of [-0.085, 0.085]) part(right + 0.11, 1.493 + dy, 1.144, 0.089, 0.02, 0.03, steel)
    for (let j = 0; j < 5; j++) part(right, 1.36 + 0.046 * j, 1.238, 0.048, 0.006, 0.006, milk)
  }
  if (kind === 'coffee' || kind === 'nescafe') {
    part(0.34, 1.49, 0.862, 0.91, 0.84, 0.49, iron)
    part(0.34, 1.64, 1.17, 0.89, 0.31, 0.23, steel)
    for (const x of [0.13, 0.55]) {
      for (let i = -1; i <= 1; i++)
        part(x + i * 0.07, 1.683, 1.291, 0.038, 0.032, 0.024, i === 0 ? '#ef5641' : '#dbded8')
      part(x, 1.586, 1.292, 0.166, 0.055, 0.027, dark)
      part(x, 1.445, 1.19, 0.096, 0.1, 0.096, dark, 'disk')
      part(x, 1.16, 1.19, 0.14, 0.181, 0.14, milk, 'disk')
    }
  } else if (kind !== 'juice' && kind !== 'dairy') {
    if (kind === 'chai' || kind === 'biscuits') {
      part(right, 1.34, 1.242, 0.046, 0.107, 0.153, iron)
      part(right, 1.401, 1.316, 0.091, 0.041, 0.036, '#c83322')
      part(right, 1.29, 1.308, 0.027, 0.06, 0.028, steel, 'disk')
    }
    part(right, 1.322, 0.984, 0.473, 0.51, 0.474, '#99a0a2', 'disk')
    for (const y of [1.094, 1.163, 1.495, 1.549])
      part(right, y, 0.984, 0.481, 0.016, 0.481, '#ced3d1', 'disk')
    part(right, 1.59, 0.984, 0.493, 0.043, 0.493, '#d3dcdd', 'disk')
    part(right, 1.64, 0.984, 0.111, 0.055, 0.111, iron, 'disk')
    for (const s of [-1, 1]) part(right + 0.259 * s, 1.464, 0.984, 0.11, 0.052, 0.12, iron)
  }
  if (kind === 'dairy') {
    label(0.06, 2.138, 0.425, 0.635, 0.206, 'Amul', '#ffffff', '#d41f25')
    part(0.792, 1.23, 1.07, 0.793, 0.315, 0.56, '#3264a5')
    label(0.792, 1.235, 1.358, 0.733, 0.189, 'Ice cream', '#2d6099', '#f3f6ff')
    for (let i = 0; i < 2; i++) {
      const x = 0.603 + 0.38 * i
      part(x, 1.405, 1.07, 0.366, 0.046, 0.543, milk)
      part(x, 1.432, 1.07, 0.32, 0.011, 0.482, '#829ca5')
      part(x, 1.455, 1.238, 0.126, 0.036, 0.025, iron)
    }
    return
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 6 - j * 2; i++) {
      const drink = ['chai', 'biscuits', 'coffee', 'nescafe', 'juice'].includes(kind)
      const size = drink ? 0.102 : 0.248
      part(
        right - 0.39 - j * 0.281,
        1.085 + i * (drink ? 0.037 : 0.021),
        1.197,
        size,
        drink ? 0.035 : 0.016,
        size,
        i % 2 ? milk : steel,
        'disk',
      )
    }
}

// Six curved fabric panels tensioned between the cap and perimeter truss.
function shelter(x, z, { scene, add, box, board }) {
  const positions = [],
    frame = '#929993'
  const polar = (a, r, y) => [x + r * Math.sin(a), y, z + r * Math.cos(a)]
  const panels = 12
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      mid = a + Math.PI / 6
    const vertex = (j, k) => {
      const t = j / panels,
        f = k / panels,
        angle = a + (Math.PI * f) / 3
      const r = ((0.14 + 3.47 * t) * Math.cos(Math.PI / 6)) / Math.cos(angle - mid)
      return polar(angle, r, 3.51 + 1.62 * (1 - t) ** 2 - 0.16 * t * Math.sin(Math.PI * f))
    }
    for (let j = 0; j < panels; j++)
      for (let k = 0; k < panels; k++) {
        const p = vertex(j, k),
          q = vertex(j + 1, k + 1)
        positions.push(...p, ...vertex(j + 1, k), ...q, ...p, ...q, ...vertex(j, k + 1))
      }
    for (const h of [3.04, 3.31]) box(...polar(mid, 2.57, h), 3.02, 0.045, 0.043, frame, mid)
    for (const d of [-0.99, 0, 0.99]) {
      const [u, , v] = polar(mid, 2.57, 3.18)
      box(u + d * Math.cos(mid), 3.18, v - d * Math.sin(mid), 0.033, 0.254, 0.031, frame, mid)
    }
    box(...polar(a, 1.49, 3.285), 0.053, 0.07, 3.01, frame, a)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  const fabric = new T.Mesh(geo, new T.MeshLambertMaterial({ color: '#e5d7bc', side: T.DoubleSide }))
  fabric.castShadow = fabric.receiveShadow = true
  scene.add(fabric)
  add('petal', x, 5.125, z, 0.49, 0.22, 0.49, '#999992')
  add('bulb', x, 3.213, z, 0.35, 0.088, 0.35, '#fff4d6')
  // Clip each board to the hexagonal tabletop, preserving the plank seams.
  const edge = 0.72
  const halfWidth = (dz) => (2 * edge - Math.abs(dz)) / Math.sqrt(3)
  for (let i = -6; i < 6; i++) {
    const a = i * 0.12 + 0.0015,
      b = a + 0.117
    board(
      [
        [x - halfWidth(a), z + a],
        [x + halfWidth(a), z + a],
        [x + halfWidth(b), z + b],
        [x - halfWidth(b), z + b],
      ],
      i % 2 ? '#86593c' : '#906247',
    )
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const bar = (r, y, w, h, d, color, type = 'paint') => add(type, ...polar(a, r, y), w, h, d, color, a)
    bar(0.68, 0.71, 0.826, 0.108, 0.065, '#654232')
    bar(0.57, 0.409, 0.084, 0.673, 0.09, '#583e32')
    bar(0.79, 0.066, 0.079, 0.082, 0.81, '#583e32')
    bar(1.041, 0.254, 0.08, 0.374, 0.089, '#583e32')
    bar(1.041, 0.424, 0.854, 0.053, 0.046, '#583e32')
    for (const s of [-1, 1]) bar(1.041 + s * 0.09, 0.479, 1.03 + s * 0.1, 0.057, 0.17, '#906348', 'wood')
  }
}
function awning([x, z, w, d], { box, add }) {
  const rise = 0.88,
    length = Math.hypot(d / 2, rise)
  for (const s of [-1, 1]) {
    const tilt = s * Math.atan2(rise, d / 2)
    add('net', x, 3.953, z + (s * d) / 4, w, 0.036, length, '#198363', 0, tilt)
    for (let i = 1; i <= 8; i++)
      box(x, 4.33 - (rise * i) / 8, z + (s * i * d) / 16, w, 0.033, 0.034, iron)
    for (let i = -5; i <= 5; i++) {
      const u = x + (i * (w - 0.4)) / 10
      box(u, 3.88, z + (s * d) / 4, 0.046, 0.057, length, steel, 0, tilt)
      if (i % 5 === 0) {
        box(u, 3.32, z + (s * d) / 4, 0.05, 0.05, d / 2, steel)
        box(u, 3.815, z, 0.049, 1, 0.049, steel)
        box(u, 3.592, z + (s * d) / 8, 0.054, 0.05, length / 2, steel, 0, -tilt)
      }
    }
    add('bulb', x, 3.246, z + (s * d) / 4, 1.43, 0.069, 0.115, '#fffae3')
  }
}
function water({ add, bush, scene }) {
  const [x, z] = fountain
  add('disk', x, 0.194, z, 3.24, 0.38, 3.24, '#948175')
  add('disk', x, 0.379, z, 2.99, 0.014, 2.99, '#638d88')
  for (let j = 0; j < 24; j++)
    bush(x + Math.sin((j * Math.PI) / 12) * 1.71, 0.26, z + Math.cos((j * Math.PI) / 12) * 1.71, 0.65)
  // Gravity-driven spray in the small hedged fountain.
  const xyz = new Float32Array(1200 * 3),
    geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(xyz, 3)
  geo.setAttribute('position', pos)
  const drops = new T.Points(
    geo,
    new T.PointsMaterial({
      color: '#ecffff',
      size: 0.034,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
  )
  drops.position.set(x, 0.39, z)
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2)
  scene.add(drops)
  return (camera) => {
    drops.visible = camera.position.distanceToSquared(drops.position) < 2500
    if (!drops.visible) return
    const seconds = performance.now() / 1000
    for (let j = 0; j < pos.count; j++) {
      const a = j * 2.4,
        h = 1.3 + 0.93 * (0.5 + 0.5 * Math.sin(j * 31.8))
      const t = (j * 0.618 + seconds * Math.sqrt(9.81 / (8 * h))) % 1
      const r = 0.27 + t * (0.75 + 0.18 * Math.cos(j))
      pos.setXYZ(j, Math.sin(a) * r, 4 * t * (1 - t) * h, Math.cos(a) * r)
    }
    pos.needsUpdate = true
  }
}
export function buildCourt(tools) {
  const { add, posts, box } = tools
  for (const site of outlets) shop(site, tools)
  for (const [x, z] of huts) shelter(x, z, tools)
  for (const seat of hutSeats)
    if (seat.occupied) {
      thali(add, ...at(seat, 0, -0.613))
    }
  for (const cover of shade) awning(cover, tools)
  for (const [x, z] of courtPosts) {
    add('disk', x, 1.79, z, 0.087, 3.51, 0.087, steel)
    box(x, 0.136, z, 0.37, 0.222, 0.37, '#a8a295')
  }
  for (const [x, z, n] of [
    [-303.5, -18.93, 9],
    [-290.5, -20.16, 9],
    [-276.9, -13.86, 6],
    [-262.9, -12.75, 6],
  ]) {
    for (let i = 0; i < n; i++) tools.bush(x + 0.49 * i, 0.29, z + Math.sin(i * 0.26) * 0.32, 0.78)
  }
  for (const [x, z, color] of [
    [-280, -15.96, '#19564c'],
    [-280, -15.22, '#e4ac22'],
    [-263.4, -6.1, '#daa123'],
  ]) {
    posts.push([x, z])
    box(x, 0.458, z, 0.51, 0.86, 0.53, color)
    add('petal', x, 0.891, z, 0.734, 0.475, 0.727, color)
    box(x, 0.896, z + 0.313, 0.42, 0.165, 0.081, '#202726')
  }
  outsideSteps(tools)
  weatherShed(tools)
  const spin = ceilingFans(tools),
    spray = water(tools),
    light = courtLighting(tools.scene)
  return (camera, dark) => {
    spin(camera)
    spray(camera)
    light(camera, dark)
  }
}

// The photos show a straight exposed flight against the side wall, with
// projecting dark treads and two lengths of rail between each post.
function outsideSteps({ add }) {
  const { tread, rise, width, landing, count } = steps
  const yaw = steps.yaw + Math.PI / 2
  const fullHeight = 0.027 + count * rise
  function bar(u, v, height, w, h, d, color, roll = 0, type = 'paint') {
    const [x, z] = stairPoint(u, v)
    add(type, x, height, z, w, h, d, color, yaw, 0, roll)
  }
  // The main shell uses generic window bays. The stair side is rendered as
  // a solid light plaster return, as seen in the side elevation.
  bar(4.29, 1.015, 3.59, 9.64, 7.14, 0.255, '#e8e4d4', 0, 'box')
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * tread,
      top = 0.027 + (i + 1) * rise
    bar(u, 0, top - 0.046, tread + 0.012, 0.092, width, '#514f4b', 0, 'box')
    bar(u - tread * 0.5, 0, top - 0.012, 0.033, 0.022, width + 0.016, '#b3afa4')
  }
  const slope = Math.atan2(rise, tread)
  const hypotenuse = Math.hypot(run, count * rise)
  for (const side of [-1, 1]) {
    bar(run * 0.5, side * 0.668, fullHeight * 0.5 - 0.068, hypotenuse, 0.174, 0.082, iron, slope)
    const edge = side * (width / 2 - 0.052)
    for (let i = 0; i <= count; i += 2) {
      const y = 0.027 + i * rise
      bar(i * tread, edge, y + 0.5, 0.041, 1.037, 0.041, dark)
    }
    for (const h of [0.59, 1.035]) {
      bar(run * 0.5, edge, fullHeight * 0.5 + h, hypotenuse, 0.041, 0.046, dark, slope)
      bar(run + landing / 2, edge, fullHeight + h - 0.02, landing, 0.044, 0.046, dark)
      bar(run + landing, 0, fullHeight + h - 0.02, 0.046, 0.044, width - 0.094, dark)
    }
    bar(run + landing - 0.02, edge, fullHeight + 0.506, 0.043, 1.037, 0.043, dark)
    bar(
      run + landing - 0.144,
      side * 0.724,
      fullHeight * 0.5 - 0.08,
      0.148,
      fullHeight - 0.18,
      0.149,
      '#514e46',
    )
  }
  bar(run + landing * 0.5, 0, fullHeight - 0.098, landing, 0.196, width, '#817b72', 0, 'box')
}

// One strip above the numbered row. Its ribs run out from the fascia.
function weatherShed({ add }) {
  const center = outlets.find((s) => s.number === 3)
  const yaw = center.yaw - Math.PI / 2
  const angle = -0.126
  function strut(u, v, height, len, h, w, roll, color, type = 'paint') {
    const [x, z] = at(center, u, v)
    add(type, x, height, z, len, h, w, color, yaw, 0, roll)
  }
  strut(0, 2.56, 3.593, 2.208, 0.036, 18.24, angle, '#d0ded3', 'sheet')
  for (let i = -24; i <= 24; i++) strut(i * 0.378, 2.56, 3.617, 2.205, 0.027, 0.039, angle, '#b8c6bc')
  for (const [v, y] of [
    [1.63, 3.64],
    [2.58, 3.52],
    [3.602, 3.383],
  ])
    strut(0, v, y, 0.064, 0.085, 18.282, 0, steel)
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.8
    strut(x, 2.56, 3.491, 2.08, 0.076, 0.046, angle, '#697676')
    if (i % 2) {
      strut(x, 2.446, 3.173, 1.47, 0.057, 0.048, 0.366, '#697676')
      strut(x, 2.324, 3.292, 0.051, 0.232, 0.045, 0, steel)
    } else {
      strut(x, 2.87, 3.385, 0.081, 0.037, 1.26, 0, '#fff3ce', 'bulb')
    }
  }
}

// One animated instance batch for the three-blade rotors under the roofs.
function ceilingFans({ scene, add }) {
  const centers = shade.flatMap(([x, z, w, d]) =>
    (d > 6 ? [-1, 1] : [0]).flatMap((j) =>
      [-1, 1].map((i) => [x + i * w * 0.245, z + j * d * 0.246, j ? 3.765 : 4.245]),
    ),
  )
  const rotors = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial({ color: '#cdc5af' }),
    centers.length * 3,
  )
  const blade = new T.Object3D()
  for (const [x, z, top] of centers) {
    add('disk', x, (top + 3.12) / 2, z, 0.035, top - 3.12, 0.035, steel)
    add('petal', x, 3.134, z, 0.263, 0.152, 0.263, '#b5b19f')
    add('disk', x, 3.12, z, 0.302, 0.058, 0.302, '#6c685c')
    add('petal', x, 3.063, z, 0.178, 0.071, 0.178, '#dad7ca')
  }
  scene.add(rotors)
  const spin = () => {
    if (!rotors.visible) return
    const t = performance.now() * 0.009
    centers.forEach(([x, z], i) => {
      for (let j = 0; j < 3; j++) {
        const a = t * (1 + i * 0.019) + (j * 2 * Math.PI) / 3
        blade.position.set(x + Math.cos(a) * 0.389, 3.118, z - Math.sin(a) * 0.389)
        blade.scale.set(0.54, 0.017, 0.133)
        blade.rotation.set(0.106, a, 0, 'YXZ')
        blade.updateMatrix()
        rotors.setMatrixAt(i * 3 + j, blade.matrix)
      }
    })
    rotors.instanceMatrix.needsUpdate = true
  }
  spin()
  rotors.computeBoundingSphere()
  rotors.boundingSphere.radius += 0.8
  return (camera) => {
    rotors.visible = camera.position.distanceToSquared(rotors.boundingSphere.center) < 70 ** 2
    spin()
  }
}

// Reserve four local lights at night. Keep the rest of campus free of their
// shading cost, and blend between fixtures when walking from bay to bay.
function courtLighting(scene) {
  const fixtures = [
    ...outlets.map((s) => at(s, 0, 2.1)),
    ...huts,
    ...shade.flatMap(([x, z, w, d]) =>
      d > 6
        ? [
            [x, z - 1.95],
            [x, z + 1.95],
          ]
        : [[x, z]],
    ),
  ].map(([x, z]) => new T.Vector3(x, 2.92, z))
  const pool = Array.from({ length: 4 }, () => {
    const light = new T.PointLight(0xffe5bf, 0, 7.8, 2)
    light.visible = false
    scene.add(light)
    return light
  })
  const forward = new T.Vector3(),
    focus = new T.Vector3()
  let last = 0
  return (camera, dark) => {
    const active =
      dark > 0.01 && Math.abs(camera.position.x + 276) < 49 && Math.abs(camera.position.z + 5) < 31
    for (const light of pool) light.visible = active
    if (!active) return
    const now = performance.now(),
      dt = (now - last) / 1000
    last = now
    camera.getWorldDirection(forward)
    focus.copy(camera.position).addScaledVector(forward, 3.8)
    const nearest = fixtures
      .sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus))
      .slice(0, pool.length)
    const missing = nearest.filter((v) => !pool.some((l) => l.position.equals(v)))
    for (const l of pool) {
      if (!nearest.some((v) => v.equals(l.position))) {
        l.intensity *= Math.exp(-dt * 13)
        if (l.intensity > 0.25) continue
        l.position.copy(missing.shift())
      }
      l.intensity = T.MathUtils.damp(l.intensity, dark * 8.5, 11, dt)
    }
  }
}
