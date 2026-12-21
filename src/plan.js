import { lawSchool } from './ground.js'
// Metres. Doors open at z=0, with rooms to the north and the corridor to the south.
export const layouts = {
  studio: [11, 11, 3.65],
  library: [22, 19, 3.8],
  reading: [16, 14, 3.6],
  lecture: [24, 24, 5.7],
  classroom: [13, 13, 3.8],
  lab: [16, 15, 3.6],
  electronics: [14, 13, 3.6],
  dining: [22, 18, 4.7],
  mealRoom: [13, 13, 3.9],
  coffee: [9, 9, 3.5],
  dorm: [14, 50, 3.15],
  lounge: [10, 10, 3.35],
  faculty: [13, 12, 3.45],
  admin: [15, 13, 3.55],
  home: [10, 9, 3.25],
  clinic: [10, 11, 3.35],
  sport: [34, 19, 6.7],
  gym: [12, 13, 4],
  plant: [5, 7, 3.4],
  annex: [5, 6, 3.1],
}
const titles = {
  studio: 'MMD studio',
  library: 'Circulation & stacks',
  reading: 'Reading room',
  lecture: 'Lecture theatre',
  classroom: 'Classroom',
  lab: 'Computer lab',
  electronics: 'Electronics lab',
  dining: 'Student canteen',
  mealRoom: 'Faculty canteen',
  coffee: 'Coffee shop',
  dorm: 'Hostel rooms',
  lounge: 'Common room',
  faculty: 'Offices',
  admin: 'Reception',
  home: 'Living quarters',
  clinic: 'Clinic',
  sport: 'Badminton hall',
  gym: 'Fitness room',
  plant: 'Equipment room',
  annex: 'Workroom',
}
function wings(name) {
  if (/Wing|L & M|Residence Women/.test(name)) return [['dorm', 'lounge'], ['dorm'], ['dorm']]
  if (name.startsWith('Lecture')) return [['lecture'], ['classroom']]
  if (name === lawSchool) return [['admin'], ['classroom']]
  if (name.startsWith('Student')) return [['sport'], ['gym']]
  if (name.startsWith('Faculty Residence')) return [['home'], ['lounge']]
  if (name.startsWith('Faculty')) return [['faculty'], ['classroom']]
  if (name.startsWith('Annex')) return [['annex'], ['annex']]
  return (
    {
      'Resource Centre': [['library'], ['reading', 'lab']],
      'CEP Block': [
        ['lecture', 'studio'],
        ['classroom', 'faculty'],
      ],
      'Lab Building': [['lab'], ['electronics', 'classroom'], ['lab', 'electronics']],
      'Cafeteria Building': [['dining'], ['mealRoom', 'coffee']],
      NesCafe: [['coffee'], ['lounge']],
      'DAU General Clinic': [['clinic'], ['faculty']],
      Admin: [['admin'], ['faculty', 'classroom']],
    }[name] || [['plant'], ['annex']]
  )
}
export const hallDepth = 4.6,
  lane = 2.25,
  landing = 2.35
export function floorPlan(name) {
  const floors = wings(name).map((kinds, level) =>
    kinds.map((kind, i) => {
      const [w, d, h] =
        name === 'CEP Block' && kind === 'lecture'
          ? [17, 18, 5.7]
          : kind === 'dorm' && name === 'Block L & M'
            ? [14, 52.8, 3.15]
            : layouts[kind]
      const x =
        i === 0
          ? 0
          : -((name === 'CEP Block' && kinds[0] === 'lecture' ? 17 : layouts[kinds[0]][0]) + w) / 2 -
            0.35
      const title =
        name === lawSchool
          ? level
            ? 'Law classroom'
            : 'Placement Cell'
          : kind === 'lab' && name === 'Resource Centre'
            ? 'Digital resources'
            : kind === 'annex' && level
              ? 'Staff office'
              : kind === 'lecture' && name === 'CEP Block'
                ? 'Seminar hall'
                : kind === 'classroom' && name.startsWith('Faculty')
                  ? 'Seminar room'
                  : titles[kind]
      return {
        x,
        w,
        d,
        h,
        kind,
        level,
        title,
        bays: kind === 'dorm' ? (name === 'Block L & M' ? 8 : 10) : undefined,
        number: (level + 1) * 100 + i + 1,
        drop: kind === 'lecture' ? 1.89 : 0,
      }
    }),
  )
  const rooms = floors.flat()
  const left = Math.min(...rooms.map((r) => r.x - r.w / 2)) - 0.2
  const core = Math.max(...rooms.map((r) => r.w / 2)) + 0.35
  const right = core + lane * 2
  const benches = floors.map(() => [])
  for (const row of benches) {
    for (const s of [-1, 1]) {
      const limit = s < 0 ? -left : core
      for (let x = 4.45; x < limit - 1.36; x += 5.4) row.push(s * x)
    }
  }
  const rise = Math.max(4.2, ...rooms.map((r) => r.h - r.drop + 0.35))
  const steps = Math.ceil(rise / 0.35)
  const run = steps * 0.3
  return { floors, rooms, benches, left, core, right, rise, run, steps }
}

// Each step queries the surface connected to the previous foot height. This
// keeps stacked flights separate and prevents crossing the central rail.
export function walker(plan) {
  const { floors, left, core, right, rise, run } = plan
  const top = floors.length - 1
  let y = 0
  function surface(x, z) {
    const level = Math.round(y / rise)
    if (x < left + 0.23 || x > right - 0.23 || z > hallDepth - 0.24) return
    const base = level * rise
    const rooms = floors[level]
    if (z >= 0) {
      if (x < left + 1.1 && Math.abs(z - hallDepth / 2) < 1.29) return
      if (z > hallDepth - 0.89 && plan.benches[level].some((a) => Math.abs(x - a) < 1.46)) return
      if (
        z < 0.21 &&
        !rooms.some((r) => Math.abs(x - r.x) < 0.88) &&
        !(
          x > core + 0.24 &&
          Math.abs(x - core - lane) > 0.24 &&
          (x < core + lane ? level < top : level > 0)
        )
      )
        return
      return { level, y: base, zone: 'Corridor' }
    }
    if (x < core) {
      const r = rooms.find((r) => Math.abs(x - r.x) < r.w / 2 - 0.24)
      if (!r || z < -r.d + 0.24 || (z > -0.28 && Math.abs(x - r.x) > 0.88)) return
      const local = z + r.d / 2
      if (r.contents?.occupied(x - r.x, local)) return
      const floorHeight = base - r.drop + (r.contents?.height(local) ?? r.drop)
      return { level, y: floorHeight, zone: r.title, room: r }
    }
    if (x < core + 0.24 || z < -run - landing + 0.24) return
    if (z < -run - 0.18) {
      const flight = Math.round(y / rise - 0.5)
      if (flight < 0 || flight >= top) return
      return { level: flight, y: (flight + 0.5) * rise, zone: 'Landing', flight }
    }
    if (Math.abs(x - core - lane) < 0.24) return
    const up = x < core + lane
    const t = Math.min(1, -z / run) * 0.5
    const portion = up ? t : 1 - t
    const flight = Math.round(y / rise - portion)
    if (flight < 0 || flight >= top) return
    return { level: flight + (up ? 0 : 1), y: (flight + portion) * rise, zone: 'Stairs', flight, up }
  }
  function tryMove(x, z) {
    const next = surface(x, z)
    if (!next || Math.abs(next.y - y) > 0.24) return false
    y = next.y
    return true
  }
  return {
    tryMove,
    surface,
    get height() {
      return y
    },
  }
}
