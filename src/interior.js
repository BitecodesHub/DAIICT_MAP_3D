import { occupants } from './pedestrians.js'
import * as T from 'three'
import { furnish } from './room.js'
import { floorPlan, walker, hallDepth, lane, landing } from './plan.js'
import { gallery } from './gallery.js'

import { windowView } from './materials.js'
export function interior(door, visitors) {
  const plan = floorPlan(door.name)
  const { left, right, core, run, rooms, floors, rise } = plan
  const feet = walker(plan)
  const scene = new T.Scene()
  scene.background = windowView()
  scene.backgroundRotation.y = door.yaw
  const slide = gallery(scene, plan, door.name)
  const sun = new T.DirectionalLight(0xfff2db, 1.13)
  sun.position.set(5, 28, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -32, right: 32, bottom: -31, top: 31, near: 0.1, far: 65 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.022
  sun.shadow.bias = -0.00028
  scene.add(new T.HemisphereLight(0xfff9f0, 0xe9e4de, 1.68), sun)
  const lights = []
  for (let i = 0; i < 4; i++) {
    const l = new T.PointLight(i % 2 ? 0xfff3df : 0xd8edff, 6, 9)
    scene.add(l)
    lights.push(l)
  }
  for (const r of rooms) {
    r.contents = furnish(door.name, r, r.x === 0 && floors[r.level].length > 1, run + landing)
    const group = r.contents.scene
    group.position.set(r.x, r.level * rise - r.drop, -r.d / 2)
    scene.add(group)
  }
  const people = occupants(scene, rooms, rise, door.name, visitors)
  const spawn = [0, 3.14]
  const atExit = (x, z) => feet.height < 0.1 && Math.abs(x) < 1 && z > hallDepth - 0.59
  const here = ([x, z]) => feet.surface(x, z)
  function nearbySeat(position, yaw) {
    const { room: r, level, zone } = here(position)
    const [x, z] = position
    if (zone === 'Corridor' && z > hallDepth - 1.86 && Math.cos(yaw) < -0.28) {
      const bench = plan.benches[level].find((a) => Math.abs(a - x) < 1.2)
      if (bench !== undefined)
        return {
          x: T.MathUtils.clamp(x, bench - 1, bench + 1),
          z: hallDepth - 0.41,
          y: level * rise,
          yaw: 0,
        }
    }
    if (!r) return
    let best = 1.42,
      result
    for (const seat of r.contents.seats) {
      if (seat.occupied) continue
      const dx = seat.x - x,
        dz = seat.z - z,
        distance = Math.hypot(dx, dz)
      if (distance >= best || -dx * Math.sin(yaw) - dz * Math.cos(yaw) < distance * 0.3) continue
      if (Math.abs(seat.y + r.level * rise - feet.height) > 0.32) continue
      // Avoid reaching through a desk or wall to a seat on the far side.
      if (distance > 0.68 && r.contents.occupied(x + dx * 0.28 - r.x, z + dz * 0.28 + r.d / 2)) continue
      result = { ...seat, y: seat.y + r.level * rise }
      best = distance
    }
    return result
  }
  function draw(canvas, pos, yaw, seat) {
    const current = here(pos),
      level = current.level
    const c = canvas.getContext('2d')
    c.save()
    c.shadowBlur = 0
    c.fillStyle = '#102e48'
    c.fillRect(0, 0, 480, 400)
    const north = -Math.max(...floors[level].map((r) => r.d), run + landing)
    const scale = Math.min(426 / (right - left), 304 / (hallDepth - north))
    c.translate(240 - ((left + right) * scale) / 2, 219 - ((north + hallDepth) * scale) / 2)
    c.scale(scale, scale)
    function rect(x, z, w, d, color) {
      c.fillStyle = color
      c.fillRect(x, z, w, d)
    }
    rect(left, 0, right - left, hallDepth, '#e6eced')
    rect(left, hallDepth / 2 - 1, 0.91, 2, '#9eb3c0')
    for (const x of plan.benches[level]) rect(x - 1.25, hallDepth - 0.65, 2.5, 0.54, '#9eb3c0')
    for (const r of floors[level]) {
      rect(r.x - r.w / 2, -r.d, r.w, r.d, r === current.room ? '#caecff' : '#f3f9ff')
      for (const [x, z, w, d] of r.contents.walls)
        rect(r.x + x - w / 2, z - r.d / 2 - d / 2, w, d, '#9eb3c0')
      rect(r.x - 1.12, -0.12, 2.24, 0.27, '#0483cf')
      c.fillStyle = '#123850'
      c.font = 'bold ' + 22 / scale + 'px DM'
      c.textAlign = 'center'
      c.fillText(r.number, r.x, 2.31)
    }
    if (!level) rect(-1.16, hallDepth - 0.31, 2.32, 0.42, '#138757')
    rect(core, -run - landing, lane * 2, landing, '#c2dcef')
    for (let i = 0; i < 2; i++) {
      if (i ? level === 0 : level === floors.length - 1) continue
      for (let j = 0; j < plan.steps; j++)
        rect(core + lane * i, -run + j * 0.3, lane - 0.1, 0.238, '#64c4fa')
    }
    const [x, z] = seat ? [seat.x, seat.z] : pos
    c.translate(x, z)
    c.rotate(-yaw)
    c.scale(1 / scale, 1 / scale)
    c.fillStyle = '#0078cd'
    c.strokeStyle = 'white'
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(0, -19)
    c.lineTo(13, 14)
    c.lineTo(0, 9)
    c.lineTo(-13, 14)
    c.closePath()
    c.fill()
    c.stroke()
    c.restore()
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.font = 'bold 28px DM'
    c.fillText(
      current.zone === 'Landing' ? 'Half landing' : level ? 'Level ' + level : 'Ground floor',
      240,
      37,
    )
  }
  function animate(dt, night, pos, camera) {
    const y = feet.height
    slide(dt, pos, y)
    const current = here(pos)
    const visible = current.flight === undefined ? current.level : current.flight + 0.5
    if (scene.userData.floor !== visible) {
      scene.userData.floor = visible
      sun.shadow.needsUpdate = true
    }
    scene.backgroundIntensity = 1.49 - night * 1.39
    sun.intensity = 1.21 - night * 0.47
    const minutes = (Date.now() / 60000 + 330) % 720
    for (const r of rooms) {
      // No view through floor slabs. Keep both flights visible at the landing.
      r.contents.scene.visible =
        current.flight !== undefined
          ? r.level === current.flight || r.level === current.flight + 1
          : r.level === current.level
      if (r.contents.scene.visible) r.contents.animate(dt, minutes)
    }
    people.update(dt, pos, camera)
    const r = current.room
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 1 : -1,
        z = i < 2 ? 1 : -1
      lights[i].position.set(
        r ? r.x + x * r.w * 0.28 : pos[0] + x * 2.9,
        r ? r.level * rise - r.drop + Math.min(3.8, r.h - 0.86) : y + 2.73,
        r ? -r.d / 2 + z * r.d * 0.3 : pos[1] + z * 2.4,
      )
      lights[i].intensity = !r ? 1.3 : r.kind === 'dorm' ? 3.5 : 6
    }
  }
  function dispose() {
    people.dispose()
    sun.shadow.dispose()
    const maps = new Set(),
      materials = new Set()
    scene.traverse((m) => {
      if (!m.isMesh) return
      if (m.isInstancedMesh) m.dispose()
      m.geometry.dispose()
      materials.add(m.material)
      if (m.material.map && !m.material.map.userData.shared) maps.add(m.material.map)
    })
    for (const m of materials) m.dispose()
    for (const map of maps) map.dispose()
  }
  return {
    people,
    scene,
    door,
    spawn,
    here,
    draw,
    atExit,
    tryMove: feet.tryMove,
    nearbySeat,
    animate,
    dispose,
  }
}
