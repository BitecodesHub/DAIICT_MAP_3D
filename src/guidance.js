import * as T from 'three'
import { dist, groundHeight } from './ground.js'
import { destination } from './routes.js'

export function guidance(scene, trunks, posts) {
  const panel = document.querySelector('#directions')
  const arrow = panel.querySelector('svg'),
    name = panel.querySelector('b'),
    hint = panel.querySelector('small')
  const trail = new T.InstancedMesh(
    new T.RingGeometry(0.058, 0.108, 16).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x008dea, polygonOffset: true, polygonOffsetFactor: -2 }),
    50,
  )
  trail.frustumCulled = false
  trail.count = 0
  scene.add(trail)
  const matrix = new T.Matrix4()
  let worker,
    id = 0,
    goal,
    path = [],
    pending = false,
    index = 0,
    arrived = 0,
    lastRequest = 0
  function stop() {
    clearTimeout(deadline)
    if (pending) {
      worker?.terminate()
      worker = null
    }
    id++
    panel.hidden = true
    goal = null
    path = []
    pending = false
    trail.count = 0
    arrived = 0
  }
  panel.querySelector('button').onclick = stop
  let deadline
  function ask(pos, retry = true) {
    pending = true
    path = []
    arrow.style.display = 'none'
    trail.count = 0
    lastRequest = performance.now()
    hint.textContent = 'Finding a walking route…'
    const token = ++id
    clearTimeout(deadline)
    function fail() {
      if (id !== token || !pending) return
      clearTimeout(deadline)
      worker?.terminate()
      worker = null
      if (retry) {
        deadline = setTimeout(() => {
          if (id === token) ask(pos, false)
        }, 500)
      } else {
        pending = false
        hint.textContent = 'Directions unavailable'
      }
    }
    try {
      const fresh = !worker
      worker ??= new Worker(new URL('./directions.worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        if (id !== data.id || token !== id) return
        clearTimeout(deadline)
        pending = false
        path = data.path
        index = 0
        if (!path.length) hint.textContent = 'No clear route from here'
      }
      worker.onerror = (event) => {
        event.preventDefault()
        fail()
      }
      deadline = setTimeout(fail, 20000)
      if (fresh) worker.postMessage({ trunks, posts })
      worker.postMessage({ id: token, from: pos, to: destination(goal) })
    } catch {
      fail()
    }
  }
  function start(place, pos, insideName) {
    stop()
    goal = place
    name.textContent = place.name
    panel.hidden = false
    arrow.style.transform = ''
    if (insideName === goal.name) {
      arrow.style.display = 'none'
      hint.textContent = 'You’re already here'
      arrived = performance.now() + 3500
      return
    }
    ask(pos)
  }
  function update(pos, yaw, indoors, ride) {
    if (!goal) return
    if (arrived) {
      if (performance.now() > arrived) stop()
      return
    }
    arrow.style.display = indoors || pending || !path.length ? 'none' : ''
    if (indoors) {
      const loc = indoors.here(pos)
      hint.textContent = loc.room
        ? 'Exit to the corridor'
        : loc.level || loc.flight !== undefined
          ? 'Take the stairs down'
          : 'Follow the ground floor exit'
      return
    }
    if (!path.length || pending) {
      hint.textContent = pending
        ? 'Finding a walking route…'
        : worker
          ? 'No clear route from here'
          : 'Directions unavailable'
      return
    }
    let best = Infinity
    for (let i = Math.max(0, index - 10); i < path.length; i++) {
      const d = dist(path[i], pos)
      if (d < best) {
        index = i
        best = d
      }
    }
    if (best > 3) {
      arrow.style.display = 'none'
      hint.textContent = 'Finding a walking route…'
      trail.count = 0
      if (performance.now() - lastRequest > 1250) ask(pos)
      return
    }
    let remaining = dist(pos, path[index])
    for (let i = index + 1; i < path.length; i++) remaining += dist(path[i], path[i - 1])
    if (remaining < 1.65 && !(goal.name === 'Main Gate · DA-IICT' && pos[0] < 0.8)) {
      arrow.style.display = 'none'
      hint.textContent = 'You’ve arrived'
      trail.count = 0
      arrived = performance.now() + 3500
      return
    }
    const [x, z] = path[Math.min(index + 5, path.length - 1)]
    const a = yaw - Math.atan2(pos[0] - x, pos[1] - z)
    arrow.style.transform = 'rotate(' + a + 'rad)'
    const turn = Math.atan2(Math.sin(a), Math.cos(a))
    const action =
      Math.abs(turn) > 2.52
        ? 'Turn around'
        : Math.abs(turn) < 0.52
          ? 'Straight ahead'
          : turn > 0
            ? 'Bear right'
            : 'Bear left'
    hint.textContent = (ride ? 'Dismount to walk' : action) + ' · ' + Math.ceil(remaining) + ' m'
    trail.count = 0
    for (let i = index + 2; i < path.length && trail.count < 50; i += 2) {
      const p = path[i]
      trail.setMatrixAt(trail.count++, matrix.makeTranslation(p[0], groundHeight(p) + 0.067, p[1]))
    }
    trail.instanceMatrix.needsUpdate = true
  }
  function draw(c, project) {
    if (!path.length || arrived) return
    c.save()
    c.lineJoin = c.lineCap = 'round'
    c.beginPath()
    for (let i = index; i < path.length; i++) c.lineTo(...project(path[i]))
    c.strokeStyle = 'white'
    c.lineWidth = 10
    c.stroke()
    c.strokeStyle = '#0082dc'
    c.lineWidth = 6
    c.stroke()
    c.beginPath()
    c.arc(...project(path.at(-1)), 10, 0, 2 * Math.PI)
    c.fillStyle = '#00589e'
    c.fill()
    c.strokeStyle = 'white'
    c.lineWidth = 3
    c.stroke()
    c.restore()
  }
  return {
    start,
    update,
    stop,
    draw,
    get active() {
      return !!goal
    },
  }
}
