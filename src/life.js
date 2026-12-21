import { places, groundHeight, dist } from './ground.js'
import { at, outlets } from './food.js'
import { identity } from './people.js'
import { destination } from './routes.js'
import { cycleLength } from './motion.js'

// Fictional routines, seeded from campus time. A member of the travelling
// group occupies one location at a time, including during an indoor visit.
export function period(hour) {
  if (hour >= 7 && hour < 11.5) return 'morning'
  if (hour >= 11.5 && hour < 14.5) return 'lunch'
  if (hour >= 14.5 && hour < 18) return 'afternoon'
  return 'evening'
}
const routines = [
  ['A Wing', 'Lecture Theatre 1', 'Honey Harvest', 'Lab Building', 'Resource Centre'],
  ['C Wing', 'Lecture Theatre 2', 'Padma Kamal', 'Resource Centre', 'OAT'],
  ['H Wing', 'Lab Building', 'Tea', 'Lecture Theatre 3', 'Ground'],
  ['House of Residence Women', 'Lecture Theatre 3', 'KK Café', 'Resource Centre', 'Lotus Pond'],
  ['B Wing', 'Resource Centre', 'Juice', 'Lecture Theatre 2', 'OAT'],
  ['D Wing', 'Lecture Theatre 1', 'Amul', 'Lab Building', 'Student Activity Center 1'],
  ['Faculty Residence 1', 'Faculty Block 1', 'KK Café', 'Lecture Theatre 1', 'Resource Centre'],
  ['Faculty Residence 2', 'Lecture Theatre 2', 'Tea', 'Faculty Block 2', 'Lotus Pond'],
]
export function timetable(hour, i) {
  const [home, morning, meal, afternoon, evening] = routines[i]
  return {
    morning: [home, morning, 'Resource Centre', meal],
    lunch: [morning, meal, 'OAT', afternoon],
    afternoon: [meal, afternoon, 'Resource Centre', evening],
    evening: ['Resource Centre', meal, evening, home],
  }[period(hour)].filter((s, k, a) => s !== a[k - 1])
}
const locate = (name) => outlets.find((s) => s.name === name) || places.find((p) => p.name === name)
const target = (s) => (s.menu ? at(s, -0.9, 2.29) : destination(s))
const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
export function travellers(people, occupied, trunks, posts) {
  const group = routines.map((_, i) => ({
    ...identity(500 + i, 'walk', i >= 6, i === 3 || i === 4 || i === 7),
    absent: true,
    stride: 0,
    leg: 0,
    wait: 0,
    initial: true,
  }))
  people.push(...group)
  let worker
  function plan(p, i, hour) {
    if (!worker) {
      worker = new Worker(new URL('./directions.worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        const q = group[data.id]
        q.request = false
        q.path = data.path
        if (!q.path.length) {
          q.wait = 10
          return
        }
        // Spread the initial commuters along the active leg.
        q.index = q.initial ? Math.floor(q.path.length * (0.1 + ((data.id * 0.37) % 0.69))) : 0
        q.initial = false
      }
      worker.onerror = () => {
        worker.terminate()
        worker = null
        for (const person of group) {
          person.request = false
          person.wait = 30
          person.moving = false
        }
      }
      worker.postMessage({ trunks, posts })
    }
    const stops = timetable(hour, i)
    const start = p.current || locate(stops[p.leg % stops.length])
    do {
      p.next = locate(stops[++p.leg % stops.length])
    } while (p.next === start)
    p.request = true
    worker.postMessage({ id: i, from: p.current ? [p.x, p.z] : target(start), to: target(p.next) })
  }
  function step(dt, pos, hour) {
    if (dt <= 0) return
    group.forEach((p, i) => {
      if (p.talking) {
        p.moving = false
        return
      }
      p.wait = Math.max(0, p.wait - dt)
      if (p.wait || p.request) return
      if (!p.path?.length) return plan(p, i, hour)
      const clear = (x, z) =>
        !occupied(x, z) &&
        Math.hypot(x - pos[0], z - pos[1]) > 1.04 &&
        !people.some(
          (q) =>
            p !== q &&
            !q.absent &&
            Math.abs(x - q.x) < 0.8 &&
            (x - q.x) ** 2 + (z - q.z) ** 2 < 0.8 ** 2,
        )
      if (p.absent) {
        const [x, z] = p.path[p.index]
        if (!clear(x, z)) return
        Object.assign(p, { x, z, y: groundHeight([x, z]), absent: false, yaw: 0 })
      }
      const [x, z] = p.path[p.index],
        dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz)
      if (d < 0.04) {
        if (++p.index === p.path.length) {
          p.current = p.next
          p.path = null
          p.moving = false
          p.speed = 0
          p.wait = p.current.menu ? 12 : 32 + i * 4
          p.absent = !!p.current.door
          p.yaw = p.current.yaw ?? p.yaw
          p.activity = p.current.menu ? 'queue' : 'walk'
        }
        return
      }
      p.activity = 'walk'
      const heading = Math.atan2(-dx, -dz)
      const turn = angle(heading, p.yaw)
      p.yaw += turn * (1 - Math.exp(-9 * dt))
      const stride = Math.min(d, dt * (1.16 + i * 0.035) * Math.max(0.16, Math.cos(turn)))
      const u = p.x + (stride * dx) / d,
        v = p.z + (stride * dz) / d
      if (!clear(u, v)) {
        p.moving = false
        p.stuck = (p.stuck || 0) + dt
        if (p.stuck > 3) {
          // Yield and rejoin a later waypoint around another pedestrian.
          const ahead = p.path[Math.min(p.path.length - 1, p.index + 2)]
          for (const side of [1, -1]) {
            const detour = [p.x + (side * 0.9 * dz) / d, p.z - (side * 0.9 * dx) / d]
            const safe = (a, b) =>
              Array.from({ length: 12 }, (_, k) => k / 12).every(
                (t) => !occupied(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t),
              )
            if (clear(...detour) && safe([p.x, p.z], detour) && safe(detour, ahead)) {
              p.path.splice(p.index, Math.min(2, p.path.length - p.index - 1), detour)
              break
            }
          }
          p.stuck = 0
        }
        return
      }
      p.stuck = 0
      p.moving = true
      p.x = u
      p.z = v
      p.y = groundHeight([u, v])
      p.stride += stride / (cycleLength(p.female) * p.size)
    })
  }
  return { step, inside: (name) => group.filter((p) => p.absent && p.current?.name === name) }
}

// The serving lane stays to the side of the visitor's ordering point.
export function serviceLines(people, occupied) {
  const lines = []
  for (const [i, outlet] of outlets.entries()) {
    const count = outlet.kind === 'south' ? 2 : [1, 3, 4, 6, 7, 8].includes(i) ? 3 : 1
    const queue = []
    for (let j = 0; j < count; j++) {
      const [x, z] = at(outlet, 1, 1.94 + j * 1.01)
      if (occupied(x, z) || people.some((p) => Math.hypot(x - p.x, z - p.z) < 0.8)) break
      const p = {
        ...identity(600 + i * 4 + j, 'queue'),
        outlet,
        x,
        z,
        y: 0.027,
        yaw: outlet.yaw,
        stride: 0,
      }
      queue.push(p)
      people.push(p)
    }
    if (queue.length > 1) lines.push({ queue, outlet, t: 3 + i * 0.87 })
    else if (queue.length) delete queue[0].stride
  }
  return (dt, pos, hour) => {
    for (const line of lines) {
      const { queue, outlet } = line
      line.t -= dt
      if (line.t <= 0 && !line.leaving && !queue[0].talking) {
        line.leaving = queue.shift()
        const end = outlet.kind === 'south' ? 3.39 : outlet.kind === 'biscuits' ? 4.34 : 4.72
        line.leaving.route = [
          [1.94, 1.98],
          [1.94, end],
          [1, end],
        ]
        line.leaving.wait = 0
      }
      const leaving = line.leaving
      for (const [j, p] of [...queue, ...(leaving ? [leaving] : [])].entries()) {
        p.moving = false
        if (p.talking) continue
        if (p.wait > 0) {
          p.wait -= dt
          continue
        }
        const point = p === leaving ? p.route[0] : [1, 1.94 + j * 1.01]
        const [x, z] = at(outlet, ...point)
        const dx = x - p.x,
          dz = z - p.z,
          d = Math.hypot(dx, dz)
        const yaw = d < 0.02 ? outlet.yaw : Math.atan2(-dx, -dz)
        p.yaw += angle(yaw, p.yaw) * (1 - Math.exp(-7 * dt))
        if (d < 0.02) {
          if (p === leaving) {
            p.route.shift()
            if (p.route.length === 1) p.wait = period(hour) === 'lunch' ? 3 : 7
          }
          if (p === leaving && !p.route.length) {
            queue.push(p)
            line.leaving = null
            line.t = period(hour) === 'lunch' ? 5 : 8
          }
          continue
        }
        const step = Math.min(d, dt * 0.86)
        const a = p.x + (dx * step) / d,
          b = p.z + (dz * step) / d
        if (
          occupied(a, b) ||
          dist([a, b], pos) < 0.84 ||
          people.some((q) => p !== q && !q.absent && (q.x - a) ** 2 + (q.z - b) ** 2 < 0.78 ** 2)
        )
          continue
        p.x = a
        p.z = b
        p.moving = true
        p.stride += step / (cycleLength(p.female) * p.size)
      }
    }
  }
}
