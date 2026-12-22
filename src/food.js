import data from './map.json' with { type: 'json' }

// DAU describes seven concessions. Menu examples and the counter order are illustrative.
export const counters = [
  ['North Indian', 'Dal  ·  Roti  ·  Sabzi', '#87373b'],
  ['South Indian', 'Idli  ·  Medu vada', '#165048'],
  ['Breakfast & bakes', 'Poha  ·  Puff  ·  Pastries', '#a54f33'],
  ['Thali', 'Rice  ·  Dal  ·  Curd', '#134568'],
  ['Dosa corner', 'Masala dosa  ·  Uttapam', '#345440'],
  ['Fruit & juice', 'Fruit  ·  Juice  ·  Amul dairy', '#227481'],
  ['Egg & non-veg', 'Omelette  ·  Egg curry', '#723546'],
]

export const terrace = []
for (const x of [-297.17, -293.92, -289.29, -286.08])
  for (const z of [15.62, 19.34]) terrace.push([x, z])
for (const x of [-261.52, -258.18]) for (const z of [-2.28, 1.48]) terrace.push([x, z])
// Use the same local frame for seats, table meshes, diners and walkable aisles.
export function tableFrame([x, z, yaw = 0]) {
  return { x, z, yaw }
}
function local(frame, x, z) {
  const c = Math.cos(frame.yaw),
    s = Math.sin(frame.yaw)
  return [(x - frame.x) * c - (z - frame.z) * s, (x - frame.x) * s + (z - frame.z) * c]
}
export function terraceBlocked(x, z) {
  const stair = courtStair(x, z)
  if (stair) return stair.blocked
  const court = inCourt(x, z)
  if (!court && !(x > -300 && x < -282 && z > 13 && z < 22)) return false
  for (const table of tables) {
    if (Math.abs(x - table.x) > 2 || Math.abs(z - table.z) > 2) continue
    const [u, v] = local(table, x, z)
    if (Math.abs(u) < 1.47 && Math.abs(v) < 1.26) return true
  }
  if (!court) return false
  if (
    Math.hypot(x - fountain[0], z - fountain[1]) < 2.08 ||
    huts.some(([a, b]) => Math.hypot(a - x, b - z) < 1.575) ||
    courtPosts.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 0.43 ** 2)
  )
    return true
  return outlets.some((s) => {
    const dx = x - s.x,
      dz = z - s.z
    const depth = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)
    return (
      depth > -0.25 &&
      depth < 1.67 &&
      Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) < s.width / 2 + 0.22
    )
  })
}

// Each side seats one diner and one visitor. Only offer a seat on the near side.
export function terraceSeat([x, z], yaw) {
  let choice,
    best = 1.59
  for (const frame of tables) {
    const depth = local(frame, x, z)[1]
    const side = Math.sign(depth)
    const [u, v] = at(frame, side * 0.42, side * 0.823)
    const d = Math.hypot(x - u, z - v)
    if (
      d < best &&
      Math.abs(depth) > 0.59 &&
      (x - u) * Math.sin(yaw) + (z - v) * Math.cos(yaw) > d * 0.25
    ) {
      best = d
      choice = { x: u, y: 0.033, z: v, yaw: frame.yaw + (side > 0 ? 0 : Math.PI) }
    }
  }
  if (inCourt(x, z))
    for (const seat of hutSeats) {
      const dx = x - seat.x,
        dz = z - seat.z,
        d = Math.hypot(dx, dz)
      if (
        !seat.occupied &&
        d < best &&
        dx * Math.sin(seat.yaw) + dz * Math.cos(seat.yaw) > 0.38 &&
        dx * Math.sin(yaw) + dz * Math.cos(yaw) > d * 0.4
      ) {
        choice = seat
        best = d
      }
    }
  return choice
}

// The model uses the three north-facing walls as local coordinate frames.
// The directory gives the first three names. See docs/food-court.md for
// evidence, changing tenancies and the assumptions behind these positions.
export function at({ x, z, yaw }, u, v) {
  return [x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v]
}
function stall(wall, along, width, name, menu, kind, number) {
  const [a, b, c, d] = wall
  const yaw = Math.atan2(d - b, a - c)
  const [x, z] = at({ x: a, z: b, yaw }, -along, 0)
  const vendor = at({ x, z, yaw }, kind === 'nescafe' || kind === 'coffee' ? -0.72 : 0, 0.736)
  const site = { x, z, yaw, width, name, menu, kind, number, vendor }
  return { ...site, arrival: at(site, kind === 'south' ? -0.51 : 0, 2.65) }
}
const footprint = data.buildings.find((b) => b.name === 'Cafeteria Building').pts
const wing = [...footprint[5], ...footprint[11]]
const middle = [...footprint[3], ...footprint[4]]
const cafe = data.buildings.find((b) => b.name === 'NesCafe').pts
// Project the public Koffee Plus POI onto the serving elevation. The pin
// locates the business, not its window. Use the same bay as #5 and clear the path.
const coffeePin = [(72.6269262 - 72.6296684) * 102320, (23.1885716 - 23.188602) * 111320]
const wingStart = { x: wing[0], z: wing[1], yaw: Math.atan2(wing[3] - wing[1], wing[0] - wing[2]) }
const coffeeAlong = Math.min(-local(wingStart, ...coffeePin)[0], 7 - 3.6)
export const outlets = [
  stall(wing, 21.4, 3.6, 'Honey Harvest', ['Poha', 'Khaman', 'Dhokla', 'Thali'], 'snacks', 1),
  stall(wing, 17.8, 3.6, 'Tea', ['Ginger chai', 'Elaichi chai', 'Biscuits'], 'chai', 2),
  stall(wing, 14.2, 3.6, 'Padma Kamal', ['Idli & sambar', 'Medu vada', 'Upma', 'Dosa'], 'south', 3),
  stall(wing, 10.6, 3.6, 'Food Court 4', ['Bread omelette', 'Egg biryani'], 'egg', 4),
  stall(wing, 7, 3.6, 'Food Court 5', ['Tea', 'Biscuits'], 'biscuits', 5),
  // The 2024–25 report records a dedicated dairy counter. Its exact bay is unknown.
  stall(wing, 24.6, 2.76, 'Amul', ['Milk', 'Ice cream'], 'dairy'),
  stall(wing, coffeeAlong, 3.6, 'KK Café', ['Coffee', 'Grilled sandwich', 'Pizza', 'Burger'], 'coffee'),
  stall(middle, 3, 4.35, 'Juice', ['Fresh fruit', 'Fruit juice', 'Sugarcane juice'], 'juice'),
  stall([...cafe[0], ...cafe[1]], 6.8, 5.55, 'Nescafé', ['Hot coffee', 'Cold coffee'], 'nescafe'),
]
export const huts = [
  [-299.85, -14.05],
  [-289.55, -16.3],
  [-282.95, -13.02],
]
export const fountain = [-265.15, -10.15]
// The photograph establishes the alignment, not exact dimensions. Fit the
// two existing tables between the canopy points outside the queue lane.
const row = outlets[2]
const [sx, sz] = at(row, 7.9, 6.2)
export const shade = [
  { x: -259.76, z: -0.4, w: 6.92, d: 8.3, yaw: 0, fanRows: [-1, 1] },
  { x: sx, z: sz, w: 7.3, d: 6.1, yaw: row.yaw, fanRows: [0] },
]
for (const u of [-1.7, 1.7]) terrace.push([...at(shade[1], u, 0), row.yaw - Math.PI / 2])
const tables = terrace.map(tableFrame)
// Limit low branches to the clear space outside the dining roofs.
export function underRoof(x, z, margin = 0) {
  if (!inCourt(x, z)) return false
  const center = row
  const dx = x - center.x,
    dz = z - center.z
  const u = dx * Math.cos(center.yaw) - dz * Math.sin(center.yaw)
  const v = dx * Math.sin(center.yaw) + dz * Math.cos(center.yaw)
  return (
    (Math.abs(u) < 9.12 + margin && Math.abs(v - 2.56) < 1.1 + margin) ||
    shade.some((cover) => {
      const [a, b] = local(cover, x, z)
      return Math.abs(a) < cover.w / 2 + margin && Math.abs(b) < cover.d / 2 + margin
    }) ||
    huts.some(([a, b]) => {
      const u = Math.abs(x - a),
        v = Math.abs(z - b)
      return Math.max(u, u * 0.5 + v * Math.cos(Math.PI / 6)) < 3.61 * Math.cos(Math.PI / 6) + margin
    })
  )
}
export const courtPoint = [-264.51, -2.21]
export function inCourt(x, z) {
  return x > -307 && x < -237 && z > -22 && z < 9.5
}
export function counterAt([x, z], yaw) {
  if (!inCourt(x, z)) return
  return outlets.find((s) => {
    const dx = x - s.x,
      dz = z - s.z
    const forward = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)
    return (
      forward > 1.23 &&
      forward < 3.25 &&
      Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw)) < s.width / 2 &&
      Math.cos(yaw - s.yaw) > 0.56
    )
  })
}
// The exterior flight follows the short return wall. The lower end is toward
// the food stalls. One frame drives the treads, side rails and camera.
export const steps = {
  x: -261.61,
  z: 9.07,
  yaw: Math.atan2(9.58, -11.74),
  start: 0.56,
  width: 1.84,
  offset: 1.13,
  count: 22,
  tread: 0.308,
  rise: 3.65 / 22,
  landing: 1.83,
}
export const run = steps.count * steps.tread
export const stairPoint = (along, across = 0) => at(steps, -steps.offset + across, -steps.start - along)
export function courtStair(x, z) {
  if (x < -269 || x > -259 || z < 8 || z > 19) return
  const dx = x - steps.x,
    dz = z - steps.z
  const along = -dx * Math.sin(steps.yaw) - dz * Math.cos(steps.yaw) - steps.start
  const side = Math.abs(dx * Math.cos(steps.yaw) - dz * Math.sin(steps.yaw) + steps.offset)
  if (along < -0.18 || along > run + steps.landing + 0.24 || side > steps.width / 2 + 0.24) return
  const blocked = side > steps.width / 2 - 0.26 || along > run + steps.landing - 0.26
  const step = Math.min(steps.count, Math.max(0, Math.floor(along / steps.tread) + 1))
  return {
    blocked,
    along,
    height: step * steps.rise,
    eyeRise: Math.min(steps.count, Math.max(0, along / steps.tread + 0.5)) * steps.rise,
  }
}
export const courtDestinations = [
  { name: 'Food Court · Huts', arrival: [-293.9, -8.9], yaw: -0.39 },
  {
    name: 'Food Court · Steps',
    arrival: stairPoint(-1.95),
    yaw: steps.yaw,
    tags: 'outside stairs staircase',
  },
  ...outlets.map((site) => ({
    ...site,
    // Frame the vendor even on narrow touch screens. Keep the physical
    // counter orientation unchanged for ordering, queueing and collisions.
    yaw: Math.atan2(site.arrival[0] - site.vendor[0], site.arrival[1] - site.vendor[1]),
    name: site.number && site.number < 4 ? 'Food Court ' + site.number + ' · ' + site.name : site.name,
    tags: [
      'canteen',
      'food court',
      'cafeteria',
      ...site.menu,
      site.kind === 'coffee' ? 'kk cafe koffee++ koffee plus food court 6' : '',
    ].join(' '),
  })),
]
export const hutSeats = huts.flatMap(([x, z]) =>
  Array.from({ length: 6 }, (_, i) => {
    const yaw = (i * Math.PI) / 3
    return {
      x: x + Math.sin(yaw) * 1.03,
      z: z + Math.cos(yaw) * 1.03,
      y: 0.033,
      yaw,
      occupied: i === 1 || i === 3,
    }
  }),
)
export const courtPosts = [
  ...huts.flatMap(([x, z]) =>
    Array.from({ length: 6 }, (_, i) => [
      x + Math.sin((i * Math.PI) / 3) * 2.97,
      z + Math.cos((i * Math.PI) / 3) * 2.97,
    ]),
  ),
  ...shade.flatMap((cover) =>
    [-1, 1].flatMap((i) =>
      [-1, 1].map((j) => at(cover, i * (cover.w / 2 - 0.2), j * (cover.d / 2 - 0.2))),
    ),
  ),
]
