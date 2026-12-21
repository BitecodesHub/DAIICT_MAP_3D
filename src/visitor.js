import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sign } from './campus.js'
import { playerModel } from './humans.js'

export function visitor(profile) {
  const { year } = profile
  const root = new T.Group()
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }
  const fabric = new Map()
  function piece(parent, color, x, y, z, w, h, d, geometry) {
    if (!fabric.has(color)) fabric.set(color, new T.MeshStandardMaterial({ color, roughness: 0.75 }))
    const obj = new T.Mesh(
      geometry ?? new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.32),
      fabric.get(color),
    )
    if (geometry) obj.scale.set(w, h, d)
    obj.position.set(x, y, z)
    obj.castShadow = obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  const ellipse = (...args) => piece(...args, new T.SphereGeometry(0.5, 18, 12))
  const ink = '#22262b'
  const actor = playerModel(profile)
  root.add(actor.wrapper)
  const head = actor.rig.getObjectByName('mixamorigHead')
  const chest = actor.rig.getObjectByName('mixamorigSpine2')
  // Biped local X is vertical and Y faces forward.
  const attachment = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0), new T.Vector3(0, -1, 0)),
  )
  const helmet = group(head, 0.159, 0.003, 0)
  helmet.quaternion.copy(attachment)
  ellipse(helmet, '#273b4f', 0, 0.016, 0.005, 0.316, 0.275, 0.338)
  ellipse(helmet, ink, 0, -0.054, 0.007, 0.302, 0.089, 0.329)
  ellipse(helmet, '#424851', 0, -0.021, -0.116, 0.268, 0.148, 0.133)
  const bag = group(chest, 0, -0.179, 0)
  bag.quaternion.copy(attachment)
  piece(bag, '#263340', 0, 0, 0, 0.329, 0.475, 0.173)
  piece(bag, '#34485a', 0, 0.055, 0.058, 0.312, 0.324, 0.116)
  piece(bag, ink, 0, -0.112, 0.092, 0.305, 0.167, 0.074)
  piece(bag, '#a88153', 0, -0.052, 0.132, 0.264, 0.009, 0.005)
  const badge = sign('CLASS OF', 0.185, 0.116, '#283137', '#ebe4d6', year)
  badge.position.set(0, 0.082, 0.119)
  bag.add(badge)
  for (const side of [-1, 1]) {
    piece(bag, ink, 0.133 * side, 0.18, -0.129, 0.052, 0.07, 0.275).rotation.x = 0.27
    piece(bag, ink, 0.142 * side, -0.022, -0.29, 0.047, 0.419, 0.039).rotation.z = side * 0.139
  }
  const spokes = [],
    pedals = []
  function tube(parent, color, a, b, r) {
    const vec = new T.Vector3(...b).sub(new T.Vector3(...a))
    const pos = vec
      .clone()
      .multiplyScalar(0.5)
      .add(new T.Vector3(...a))
    const part = piece(
      parent,
      color,
      ...pos.toArray(),
      1,
      1,
      1,
      new T.CylinderGeometry(r, r, vec.length(), 10),
    )
    part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vec.normalize())
    return part
  }
  function vehicle(scooter) {
    const frame = group(root)
    const paint = scooter ? '#ad3926' : '#127970'
    const radius = scooter ? 0.255 : 0.337
    for (const side of [-1, 1]) {
      const hub = group(frame, 0, radius, side * 0.57)
      spokes.push([hub, radius])
      const thick = scooter ? 0.065 : 0.029
      for (const [r, w, color] of [
        [radius - thick, thick, '#212122'],
        [radius - 2 * thick, 0.013, '#9d9c9a'],
      ]) {
        piece(hub, color, 0, 0, 0, 1, 1, 1, new T.TorusGeometry(r, w, 10, 40)).rotation.y = Math.PI / 2
      }
      for (let j = 0; j < 10; j++)
        tube(
          hub,
          '#b2b1ae',
          [0, -radius + 0.04, 0],
          [0, radius - 0.04, 0],
          scooter ? 0.012 : 0.003,
        ).rotation.x = (j * Math.PI) / 10
      tube(frame, ink, [-0.08, radius, 0.57 * side], [0.08, radius, 0.57 * side], 0.04)
      tube(frame, paint, [0.065 * side, radius, -0.57], [0.065 * side, 0.77, -0.45], 0.022)
      if (scooter) {
        tube(frame, ink, [0.25 * side, 1.09, -0.43], [0.343 * side, 1.33, -0.47], 0.009)
        ellipse(frame, ink, 0.34 * side, 1.345, -0.47, 0.14, 0.086, 0.04)
        ellipse(frame, '#adbfca', 0.34 * side, 1.345, -0.452, 0.119, 0.067, 0.012)
        ellipse(frame, '#f6a640', 0.151 * side, 0.64, 0.676, 0.068, 0.057, 0.036)
      } else {
        tube(frame, paint, [0, 0.77, 0], [0.072 * side, radius, 0.57], 0.016)
        tube(frame, paint, [0, 0.34, -0.112], [0.072 * side, radius, 0.57], 0.016)
        pedals.push(piece(frame, ink, side * 0.119, 0.37, 0, 0.12, 0.035, 0.092))
      }
    }
    if (scooter) {
      piece(frame, paint, 0, 0.56, 0.23, 0.468, 0.438, 0.894)
      piece(frame, ink, 0, 0.775, 0.13, 0.41, 0.15, 0.848)
      piece(frame, ink, 0, 0.319, -0.114, 0.439, 0.06, 0.65)
      piece(frame, paint, 0, 0.646, -0.471, 0.419, 0.664, 0.186).rotation.x = 0.15
      piece(frame, paint, 0, 1.084, -0.47, 0.42, 0.173, 0.219)
      ellipse(frame, '#faf3ce', 0, 1.1, -0.578, 0.212, 0.134, 0.087)
      piece(frame, '#ef3228', 0, 0.63, 0.679, 0.252, 0.093, 0.027)
      piece(frame, '#ddcfba', 0, 0.478, 0.687, 0.222, 0.082, 0.021)
      tube(frame, '#535558', [0.175, 0.265, 0.16], [0.19, 0.307, 0.658], 0.06)
    } else {
      tube(frame, paint, [0, 0.74, 0], [0, 0.334, -0.112], 0.03)
      tube(frame, paint, [0, 0.334, -0.112], [0, 0.69, -0.47], 0.031)
      tube(frame, paint, [0, 0.731, 0], [0, 0.747, -0.461], 0.022)
      tube(frame, ink, [0, 0.65, -0.01], [0, 0.843, 0.035], 0.022)
      piece(frame, ink, 0, 0.828, 0.007, 0.191, 0.061, 0.276)
    }
    tube(frame, ink, [0, 0.732, -0.468], [0, 1.106, -0.434], 0.02)
    tube(frame, ink, [-0.32, 1.106, -0.434], [0.32, 1.106, -0.434], 0.019)
    return frame
  }
  const cycle = vehicle(false),
    scooter = vehicle(true)
  let phase = 0
  function animate(dt, speed, ride, turn, seated = false, backwards = false) {
    bag.visible = !seated
    cycle.visible = ride === 'cycle'
    scooter.visible = helmet.visible = ride === 'scooter'
    if (ride) {
      const travel = dt * speed * (backwards ? -1 : 1)
      phase += travel * 1.21
      for (const [hub, r] of spokes) hub.rotation.x -= travel / r
      pedals.forEach((pedal, i) => {
        const t = phase + i * Math.PI
        pedal.position.set(i ? 0.119 : -0.119, 0.353 + 0.156 * Math.cos(t), -0.178 + 0.156 * Math.sin(t))
      })
    }
    root.rotation.z = T.MathUtils.damp(
      root.rotation.z,
      turn * (ride ? 0.16 : 0.045) * Math.min(speed / 1.4, 1),
      6,
      dt,
    )
    actor.advance(dt, speed, ride, phase, seated, backwards)
  }
  function dispose() {
    // Detach the character before disposing the visitor's own meshes.
    root.add(bag, helmet)
    actor.dispose()
    root.removeFromParent()
    root.traverse((o) => {
      if (o.isMesh) o.geometry.dispose()
      if (o.isMesh || o.isSprite) {
        o.material.map?.dispose()
        o.material.dispose()
      }
    })
  }
  return { root, animate, dispose }
}
