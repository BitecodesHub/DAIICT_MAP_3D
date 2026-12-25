import { wallOcclusion } from './occlusion.js'
import { travellers, serviceLines } from './life.js'
import { footZ, nearWicket } from './gate.js'
import { buildings, paths, groundHeight, dist } from './ground.js'
import { identity, population } from './people.js'
import { cycleLength } from './motion.js'
import { at, tableFrame, gardenSeats, gardenTables, outlets, terrace } from './food.js'
// Leave a clear doorstep at the canteen.
export function walkingRoute(pts) {
  const [x, z] = pts.at(-1)
  return Math.hypot(x + 290.81, z - 8.63) < 0.1 && pts[0][1] > 24 ? pts.slice(0, -1) : pts
}

export function traffic(occupied) {
  const people = [],
    walkers = []
  // Walkers move sequentially. Rebuild strips from the current population
  // (including stationary visitors), then register crossings immediately.
  const strips = new Map()
  function register(p) {
    if (p.absent || p.x === undefined) return
    const key = Math.floor(p.x / 2)
    if (!strips.has(key)) strips.set(key, [])
    strips.get(key).push(p)
  }
  function clearOfPeople(p, x, z) {
    const last = Math.floor((x + 0.77) / 2)
    for (let key = Math.floor((x - 0.77) / 2); key <= last; key++) {
      const strip = strips.get(key)
      if (!strip) continue
      for (const q of strip) {
        if (p !== q && !q.absent && (q.x - x) ** 2 + (q.z - z) ** 2 < 0.77 ** 2) return false
      }
    }
    return true
  }
  function route(pts, number, throughGate = false) {
    const distances = [0]
    for (let i = 1; i < pts.length; i++) distances.push(distances[i - 1] + dist(pts[i - 1], pts[i]))
    const length = distances.at(-1)
    if (length < 9) return
    const count = number || Math.min(5, Math.max(1, Math.floor(length / 28)))
    for (let i = 0; i < count; i++) {
      const id = people.length
      const p = {
        ...identity(id, 'walk', id % 7 === 2),
        stride: 0,
        travel: (length * (i + 0.28)) / count,
        dir: i % 2 ? -1 : 1,
        wait: 0,
      }
      people.push(p)
      let segment = 1,
        side = 0.38 * p.dir
      // Use the tangent bisector around a corner so lane offsets don't
      // teleport across the joint between consecutive line segments.
      const point = (travel, offset) => {
        while (segment < pts.length - 1 && distances[segment] < travel) segment++
        while (segment > 1 && distances[segment - 1] > travel) segment--
        const j = segment
        const [a, b] = pts[j - 1],
          u = pts[j][0] - a,
          v = pts[j][1] - b
        const length = distances[j] - distances[j - 1] || 1
        const t = (travel - distances[j - 1]) / length
        const tx = u / length,
          tz = v / length
        const tangent = (k) => {
          const prev = Math.max(0, k - 1),
            next = Math.min(pts.length - 1, k + 1)
          const x = pts[next][0] - pts[prev][0],
            z = pts[next][1] - pts[prev][1],
            d = Math.hypot(x, z) || 1
          return [x / d, z / d]
        }
        const [ax, az] = tangent(j - 1),
          [bx, bz] = tangent(j)
        const start = Math.max(0, 1 - t * length),
          end = Math.max(0, 1 - (1 - t) * length)
        // Merge to single file before the wicket.
        if (throughGate) offset *= Math.min(1, Math.max(0, (Math.abs(a + u * t) - 1.45) / 2.35))
        return [
          a + u * t + offset * (tz + (az - tz) * start + (bz - tz) * end),
          b + v * t - offset * (tx + (ax - tx) * start + (bx - tx) * end),
          tx,
          tz,
        ]
      }
      const clear = ([x, z]) => !occupied(x, z) && clearOfPeople(p, x, z)
      walkers.push((dt, player) => {
        const strip = Math.floor(p.x / 2)
        if (p.x === undefined) {
          // Do not spawn a walker inside a tree, a building or a diner.
          let found = false
          for (let k = 0; k < 16 && !found; k++) {
            const start = k === 0 ? p.travel : 0.6 + ((length - 1.2) * ((k * 7) % 16)) / 16
            const pt = point(start, side)
            if (clear(pt)) {
              p.travel = start
              ;[p.x, p.z] = pt
              found = true
            }
          }
          p.absent = !found
          if (!found) return
        }
        const pace = 1.08 + 0.083 * (id % 5)
        const distance = Math.hypot(p.x - player[0], p.z - player[1])
        // Back out of the narrow approach if a visitor needs the opening.
        if (
          throughGate &&
          Math.abs(p.x) < 5 &&
          distance < 3.2 &&
          !p.talking &&
          (player[0] - p.x) * p.dir < 0
        ) {
          p.dir *= -1
          p.wait = 0
        }
        const yielding = throughGate && Math.abs(p.x) < 10 && distance < 3.2
        const close = !yielding && distance < (p.moving ? 1.38 : 1.65)
        p.wait = Math.max(0, p.wait - dt)
        const desired =
          p.wait || p.talking || close ? 0 : pace * (0.94 + 0.06 * Math.sin(p.phase + p.travel * 0.45))
        p.speed = (p.speed ?? pace) + (desired - (p.speed ?? pace)) * (1 - Math.exp(-dt * 12))
        p.moving = p.speed > 0.05
        if (p.talking) {
          p.moving = false
          p.speed = 0
        }
        const next = Math.max(
          0.48,
          Math.min(length - 0.48, p.travel + (p.moving ? dt * p.speed * p.dir : 0)),
        )
        let [cx, cz, u, v] = point(p.travel, 0)
        // Make space on the far side of the path before stopping to greet a visitor.
        // In the wicket the offset tapers to zero and the walker backs out instead.
        const across = (player[0] - cx) * v - (player[1] - cz) * u
        const giveSpace = !p.talking && !yielding && distance < 2.3
        const lane = yielding
          ? p.x < 0
            ? -0.77
            : 0.77
          : giveSpace
            ? across > 0
              ? -0.77
              : 0.77
            : 0.42 * p.dir
        const change =
          Math.min(dt * (giveSpace ? 1.2 : 0.85), Math.abs(lane - side)) * Math.sign(lane - side)
        let passed = false
        for (const off of p.moving
          ? [side + change, side, side + p.dir * dt * 0.94, side - p.dir * dt * 0.94]
          : giveSpace
            ? [side + change, side]
            : [side]) {
          if (Math.abs(off) > 0.78) continue
          const pt = point(next, off)
          if (!clear(pt) || Math.hypot(pt[0] - player[0], pt[1] - player[1]) < Math.min(distance, 0.86))
            continue
          const step = Math.hypot(pt[0] - p.x, pt[1] - p.z)
          p.moving = step > 0.001
          p.stride += step / (cycleLength(p.female) * p.size)
          p.travel = next
          side = off
          ;[p.x, p.z, u, v] = pt
          passed = true
          break
        }
        if (!passed) {
          p.speed = 0
          p.moving = false
          p.stalled = (p.stalled || 0) + dt
        } else p.stalled = 0
        if (
          p.stalled > 1.2 + (id % 3) * 0.27 ||
          (p.dir < 0 && p.travel <= 0.48) ||
          (p.dir > 0 && p.travel >= length - 0.48)
        ) {
          p.speed = 0
          p.moving = false
          p.dir *= -1
          p.stalled = 0
          p.wait = 0.75 + (id % 4) * 0.29
        }
        if (Math.floor(p.x / 2) !== strip) register(p)
        p.y = groundHeight([p.x, p.z])
        const angle =
          close || p.talking
            ? Math.atan2(p.x - player[0], p.z - player[1])
            : Math.atan2(-p.dir * u, -p.dir * v)
        if (p.yaw == null) p.yaw = angle
        p.yaw += Math.atan2(Math.sin(angle - p.yaw), Math.cos(angle - p.yaw)) * (1 - Math.exp(-6 * dt))
      })
    }
  }
  route(
    [
      [23, 6.5],
      [8, 6.2],
      [3.8, footZ],
      [-1.65, footZ],
      [-5, 3.97],
      [-19, 4.35],
      [-51, 4.4],
    ],
    4,
    true,
  )
  route(
    [
      [-45, -4.12],
      [-6, -4.12],
    ],
    3,
  )
  for (const path of paths) {
    if (path.road || path.link) continue
    route(walkingRoute(path.pts))
  }
  route(
    [
      [-95, -12.7],
      [-101, -17.1],
      [-106, -22.3],
      [-109.62, -28.72],
      [-109, -39],
    ],
    2,
  )
  for (const table of terrace) {
    if (gardenTables.includes(table)) continue
    const frame = tableFrame(table)
    for (const [i, s] of [-1, 1].entries()) {
      const id = people.length
      const [x, z] = at(frame, -s * 0.42, s * 0.823)
      people.push({
        ...identity(id, 'meal'),
        x,
        z,
        y: 0.033,
        yaw: frame.yaw + (i ? 0 : Math.PI),
        seated: true,
      })
    }
  }
  for (const seat of gardenSeats) {
    if (seat.occupied) people.push({ ...identity(people.length, 'meal'), ...seat, seated: true })
  }
  // Diners across a table take turns speaking and listening.
  const diners = people.filter((p) => p.activity === 'meal')
  const pairs = []
  for (let i = 0; i < diners.length - 1; i += 2) pairs.push([diners[i], diners[i + 1]])
  let lunchTime = 0
  const serve = serviceLines(people, occupied)
  // The uniformed attendant beside the shutter in the entrance photograph.
  people.push({
    ...identity(320, 'guard', false, false),
    name: 'Gate attendant',
    first: 'the guard',
    x: 0.97,
    z: 5.92,
    y: 0.027,
    yaw: -1.48,
    size: 1,
  })
  people.push({
    ...identity(319, 'walk', false, true),
    welcome: true,
    x: 20.74,
    z: 3.06,
    y: 0.032,
    yaw: -2.12,
  })
  return {
    people,
    step(dt, pos, hour = 12) {
      for (const strip of strips.values()) strip.length = 0
      for (const p of people) register(p)
      for (const walk of walkers) walk(dt, pos)
      serve(dt, pos, hour)
      lunchTime += dt
      for (const [a, b] of pairs) {
        const phase = (lunchTime + a.phase) % 21
        const free = !a.talking && !b.talking
        a.chatting = free && phase < 3.7
        b.chatting = free && phase > 4.5 && phase < 7.3
        a.companion = b.chatting || a.chatting ? b : null
        b.companion = a.companion ? a : null
      }
    },
  }
}

export function pedestrians(scene, occupied, trunks, posts) {
  const { people, step } = traffic(occupied)
  // Vendors stand behind the counter, outside the pedestrian collision layer.
  const vendors = new Map(
    outlets.map((outlet, i) => {
      const [x, z] = outlet.vendor
      return [
        outlet,
        { ...identity(330 + i, 'vendor'), x, z, y: 0.106, yaw: outlet.yaw + Math.PI, outlet },
      ]
    }),
  )
  const trips = travellers(people, occupied, trunks, posts)
  const group = population(scene, [...people, ...vendors.values()], wallOcclusion())
  let time = 0
  return {
    near: group.near,
    vendors,
    inside: trips.inside,
    people,
    blocks: (x, z, [u, v] = [Infinity, Infinity]) =>
      people.some(
        (p) =>
          !p.absent &&
          !p.seated &&
          Math.abs(p.x - x) < 0.7 &&
          (p.x - x) ** 2 + (p.z - z) ** 2 < Math.min(0.49, (p.x - u) ** 2 + (p.z - v) ** 2),
      ),
    atGate: () => people.some((p) => !p.absent && p.stride !== undefined && nearWicket(p.x, p.z)),
    update(dt, pos, camera, hour) {
      time += dt
      step(dt, pos, hour)
      trips.step(dt, pos, hour)
      group.update(time, pos, camera)
    },
  }
}

export function usesSeat(building, kind, i) {
  if (
    ![
      'dorm',
      'studio',
      'library',
      'reading',
      'faculty',
      'admin',
      'lounge',
      'mealRoom',
      'dining',
      'coffee',
      'lecture',
      'classroom',
      'lab',
      'electronics',
    ].includes(kind)
  )
    return false
  const seed = Array.from(building).reduce((a, c) => a + c.charCodeAt(0), 0)
  const chance = (Math.imul((i + 3) * (i + 5) + seed, 2654435761) >>> 0) / 4294967296
  const density = kind === 'dorm' ? 0.19 : kind === 'lecture' ? 0.27 : kind === 'dining' ? 0.46 : 0.53
  return chance <= density || (kind === 'library' && i === 0)
}

export function residents(rooms, rise, building) {
  const people = []
  // Give every building its own range. Anagrams and adjacent wings
  // previously reused almost their entire casts.
  const seed = (2 + buildings.findIndex((b) => b.name === building)) * 100000
  for (const room of rooms) {
    const { x, d, kind, level, contents } = room
    const base = level * rise
    const add = (activity, prof, coords) => {
      const id = seed + people.length * 32
      const female = kind === 'dorm' ? building.includes('Women') : undefined
      const p = { ...identity(id, activity, prof, female), room, ...coords }
      if (!p.seated) contents.walls.push([p.x - room.x, p.z + d / 2, 0.39, 0.39])
      people.push(p)
    }
    const classRoom = ['lecture', 'classroom', 'electronics', 'lab'].includes(kind)
    const canteen = ['mealRoom', 'dining', 'coffee'].includes(kind)
    const activity = canteen
      ? 'meal'
      : kind === 'studio' || kind === 'lab' || kind === 'faculty' || kind === 'admin'
        ? 'lab'
        : kind === 'lecture' || kind === 'classroom'
          ? 'notes'
          : 'study'
    if (classRoom && building !== 'Resource Centre') {
      add('teach', true, {
        x: x + (kind === 'lecture' ? -2.2 : -1.45),
        z: -d + 1.58,
        y: base - room.drop,
        yaw: Math.PI + 0.23,
      })
    }
    if (kind === 'library') add('browse', false, { x: x - 1.9, z: -d + 6.7, y: base, yaw: Math.PI / 2 })
    if (kind === 'dining') {
      for (const u of [-7, -4, 3.05, 6.1, 8.6])
        add('queue', false, { x: x + u, z: -d + 2.62, y: base, yaw: u * 0.02 })
    }
    for (const [i, seat] of contents.seats.entries()) {
      if (!seat.occupied) continue
      const prof =
        kind === 'mealRoom' ||
        kind === 'faculty' ||
        kind === 'admin' ||
        (kind === 'reading' && i % 8 === 0)
      const job =
        kind === 'dorm' ? 'revision' : prof && !canteen && kind !== 'reading' ? 'office' : activity
      add(job, prof, { ...seat, y: seat.y + base, seated: true })
    }
  }
  return people
}

export function occupants(scene, rooms, rise, building, visitors = []) {
  const people = residents(rooms, rise, building)
  const used = new Set()
  for (const visitor of visitors) {
    const host = people.find(
      (p) => !used.has(p) && p.prof === visitor.prof && (p.seated || p.activity === 'teach'),
    )
    if (!host) continue
    used.add(host)
    Object.assign(host, identity(visitor.id, host.activity, host.prof, visitor.female))
  }
  const batch = population(scene, people)
  let time = 0
  return {
    near: batch.near,
    dispose: batch.dispose,
    update(dt, pos, camera) {
      batch.update((time += dt), pos, camera)
    },
  }
}
