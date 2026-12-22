import { gateArrival, gateHeading, inThreshold } from './gate.js'
import { preloadPeople, streamPeople } from './humans.js'
import {
  createIcons,
  UsersRound,
  Mic,
  Copy,
  Map as MapIcon,
  MapPin,
  Volume2,
  VolumeX,
  CircleHelp,
  ArrowRight,
  UserRoundPen,
  Clock3,
  House,
  ScanEye,
  Keyboard,
  Settings2,
  Bike,
  Motorbike,
  Radio,
  DoorOpen,
  Utensils,
  X,
  LocateFixed,
} from 'lucide'
import { campusSound } from './sound.js'
import { cameraReach, qualityControl } from './view.js'
import { campusSun } from './sun.js'
import { skyDome, atmosphere, materialDetail, streamSurfaces } from './materials.js'
import * as T from 'three'
import { buildCampus } from './campus.js'
import { multiplayer } from './live.js'
import { benchSeat } from './seats.js'
import { visitor } from './visitor.js'
import { dining } from './dining.js'
import { conversations } from './conversation.js'
import {
  inCourt,
  counterAt,
  courtStair,
  steps as courtSteps,
  run as courtRun,
  terraceSeat,
} from './food.js'
import { pedestrians } from './pedestrians.js'
import { readSaved, save, visitorProfile } from './storage.js'
import { interior } from './interior.js'
import { landing, nearestDoor, dist, groundHeight, walkableStep } from './ground.js'
import { spatialIndex } from './routes.js'
import { guidance } from './guidance.js'
import { matchesPlace } from './search.js'
import { setupMap } from './navigation.js'

export const charactersReady = preloadPeople().then(streamSurfaces)
createIcons({
  icons: {
    UsersRound,
    Mic,
    Copy,
    Map: MapIcon,
    MapPin,
    Volume2,
    VolumeX,
    CircleHelp,
    ArrowRight,
    UserRoundPen,
    Clock3,
    House,
    ScanEye,
    Keyboard,
    Settings2,
    Bike,
    Motorbike,
    Radio,
    DoorOpen,
    Utensils,
    X,
    LocateFixed,
  },
})
const $ = (s) => document.querySelector(s)
const canvas = $('#world'),
  modal = $('#modal')
const profile = visitorProfile(readSaved('campus-profile', {}))
$('#name').value = profile.name || ''
for (let y = 2040; y >= 2004; y--) $('#year').add(new Option(y, y, false, y == profile.year))
function choices(target, key, options) {
  for (const [label, value] of Object.entries(options)) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.setAttribute('aria-label', label + ' ' + key)
    if (key === 'wing') btn.textContent = label
    else btn.style.setProperty('--color', value)
    btn.setAttribute('aria-pressed', profile[key] === value)
    btn.onclick = () => {
      target.querySelectorAll('button').forEach((el) => el.setAttribute('aria-pressed', false))
      profile[key] = key === 'wing' && profile[key] === value ? '' : value
      btn.setAttribute('aria-pressed', !!profile[key])
    }
    target.append(btn)
  }
}
for (const [key, options] of Object.entries({
  pants: { navy: '#1f2a38', grey: '#3c3c3c', khaki: '#6b5a45', denim: '#2c3e66' },
  skin: { light: '#e0b48f', medium: '#c99b77', tan: '#a8754f', dark: '#6e4630' },
  shirt: {
    blue: '#2f6fa8',
    red: '#c23b32',
    white: '#e8e0cf',
    green: '#3d7a5a',
    mustard: '#d8a33a',
    black: '#24323c',
  },
})) {
  const row = document.createElement('div')
  row.innerHTML = '<span>' + key + '</span>'
  choices(row, key, options)
  $('#look').prepend(row)
}
choices(
  $('#wings'),
  'wing',
  Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'L&M', 'HoR W'].map((w) => [w, w])),
)
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  logarithmicDepthBuffer: true,
  powerPreference: 'high-performance',
})
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  cancelAnimationFrame(frameId)
  clear()
  live.leave()
  ambience?.pause()
  if (radio) $('#radio').click()
  velocity.set(0, 0)
})
canvas.addEventListener('webglcontextrestored', () => {
  renderer.shadowMap.enabled = $('#shadows').checked
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  if (playing) {
    if (!document.hidden) ambience?.resume()
    frameId = requestAnimationFrame(frame)
  }
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(53, 1, 0.12, 1100)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  const level = atmosphere.quality.value
  const budget = [900000, 1600000, 3200000][level]
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      [1, 1.25, 1.65][level],
      Math.sqrt(budget / Math.max(1, innerWidth * innerHeight)),
    ),
  )
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
window.addEventListener('resize', resize)
const hemi = new T.HemisphereLight(0xfff7ea, 0xb2a89c, 1.7)
const sun = new T.DirectionalLight(0xfff1d6, 2.05)
sun.castShadow = true
sun.shadow.camera.layers.enable(1)
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.11
sun.shadow.bias = -0.00025
scene.add(hemi, sun, sun.target)
scene.background = new T.Color()
scene.fog = new T.Fog(0xffffff, 125, 505)
const { illuminate, gate, update, trunks, posts, benches } = buildCampus(scene)
const occupied = spatialIndex(trunks, posts)
const guide = guidance(scene, trunks, posts)
const walkPaths = pedestrians(scene, (x, z) => occupied(x, z) || !gate.allows(x, z, ''), trunks, posts)
const sky = skyDome(scene, charactersReady)
const limitedDevice =
  navigator.connection?.saveData || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4
const initialQuality = limitedDevice ? 0 : matchMedia('(pointer:coarse)').matches ? 1 : 2
const quality = qualityControl((level) => {
  atmosphere.quality.value = level
  resize()
  materialDetail(level > 0)
  const size = level === 0 ? 1024 : 2048
  if (size !== sun.shadow.mapSize.x) {
    sun.shadow.mapSize.set(size, size)
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    renderer.shadowMap.needsUpdate = true
  }
}, initialQuality)
const graphics = $('#quality')
graphics.value = readSaved('graphics', 'auto')
if (!graphics.value) graphics.value = 'auto'
graphics.onchange = () => {
  save('graphics', JSON.stringify(graphics.value))
  quality.select(graphics.value)
}
const calm = $('#calm')
calm.checked = readSaved('calm', matchMedia('(prefers-reduced-motion: reduce)').matches)
calm.onchange = () => save('calm', JSON.stringify(calm.checked))
let lastShadow = -1

let seated,
  stairPitch = 0,
  frameId,
  indoors,
  steering = 0
let firstPerson = false,
  velocity = new T.Vector2(),
  travel = 0,
  armLength = 8.6
let night = 0,
  playing = false,
  avatar,
  ride = '',
  yaw = Math.PI / 2,
  pitch = 0.24,
  distance = 8.6,
  speed = 0
let position = [...gateArrival],
  flight = 0,
  overviewPitch = 0.505
const live = multiplayer(
  profile,
  () => ({
    x: seated?.x ?? position[0],
    z: seated?.z ?? position[1],
    y: seated?.y ?? indoors?.here(position).y ?? groundHeight(position),
    area: indoors?.door.name || '',
    yaw: seated?.yaw ?? (indoors ? yaw : avatar.root.rotation.y),
    ride,
    seated: !!seated,
    speed: modal.open || seated ? 0 : speed,
  }),
  (guests) => {
    // Stagger simultaneous arrivals on the open apron. Keep the original
    // heading so the walking lane is still directly ahead.
    if (indoors || ride || dist(position, gateArrival) > 0.01) return
    for (let i = 0; i < 6; i++) {
      const x = gateArrival[0] + i * 1.38
      if (!guests.some((s) => !s.area && Math.hypot(x - s.x, gateArrival[1] - s.z) < 1.1)) {
        position[0] = x
        break
      }
    }
  },
  standUp,
)
$('#friends').onclick = () => openPanel('multiplayer', 'Explore together')
function shadows() {
  const [x, z] = playing ? position : [-156, 12]
  const size = playing ? 67 : 337
  Object.assign(sun.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    near: 1,
    far: 1400,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.target.position.set(x, 0, z)
  sun.position.copy(atmosphere.sun.value).multiplyScalar(675).add(sun.target.position)
  renderer.shadowMap.needsUpdate = true
}
function lighting() {
  const now = new Date(Date.now() + 19800000)
  const hour = now.getUTCHours() + now.getUTCMinutes() / 60
  document.querySelectorAll('time').forEach((el) => (el.textContent = now.toISOString().slice(11, 16)))
  const setting = $('#lighting').value
  const h = setting === 'auto' ? hour : setting === 'night' ? 23 : setting === 'sunset' ? 17.72 : 14.2
  const key = now.toISOString().slice(0, 10) + '/' + setting + '/' + h
  if (scene.userData.lightKey === key) return
  scene.userData.lightKey = key
  const { up: elevation, east, south } = campusSun(now, h, setting === 'sunset')
  const dark = 1 - T.MathUtils.smoothstep(elevation, -0.09, 0.1)
  const gold = (1 - T.MathUtils.smoothstep(elevation, 0.02, 0.45)) * (1 - dark)
  scene.userData.lit = h
  night = atmosphere.dark.value = dark
  atmosphere.sun.value.set(east, Math.max(0.1, elevation), south).normalize()
  if (dark === 1) atmosphere.sun.value.set(-0.5, 0.7, -0.4).normalize()
  hemi.intensity = 1.62 - dark * 0.81 - gold * 0.25
  hemi.color.set(0xe3edff).lerp(new T.Color(0x8d9ddc), dark)
  hemi.groundColor.set(0x999287).lerp(new T.Color(0x463c42), dark)
  sun.intensity = 2.4 - dark * 1.99 - gold * 0.48
  sun.color.set(0xfff2dd).lerp(new T.Color(0xffae65), gold).lerp(new T.Color(0x93b0ff), dark)
  scene.fog.color.set(0xd4e1e9).lerp(new T.Color(0xffd4aa), gold).lerp(new T.Color(0x152137), dark)
  scene.fog.near = 80
  scene.fog.far = 555 - 210 * dark
  shadows()
  illuminate(dark)
}
const lightMode = $('#lighting')
lightMode.value = readSaved('lighting', 'auto')
if (!lightMode.value) lightMode.value = 'auto'
lightMode.onchange = () => {
  save('lighting', JSON.stringify(lightMode.value))
  lighting()
}
for (const id of ['shadows', 'names']) {
  const control = $('#' + id)
  control.checked = readSaved(id, true)
  control.onchange = () => {
    save(id, JSON.stringify(control.checked))
    if (id === 'shadows') {
      sun.castShadow = renderer.shadowMap.enabled = control.checked
      shadows()
    }
  }
}
sun.castShadow = renderer.shadowMap.enabled = $('#shadows').checked
lighting()
setInterval(lighting, 1000)
const keys = new Set(),
  touches = new Map()
let stickX = 0,
  stickY = 0
function clear() {
  steering = 0
  keys.clear()
  touches.clear()
  stickX = stickY = 0
  $('#stick div').style.transform = ''
}
window.addEventListener('blur', clear)
function teleport(p, heading = Math.PI / 2, walking = false, keepRoute = false) {
  if (!keepRoute) guide.stop()
  leaveInterior()
  if (!walking) clear()
  if (dist(p, gateArrival) < 0.01) heading = gateHeading(ride)
  position = landing(p, (candidate) => {
    const [x, z] = candidate
    return occupied(x, z) || inThreshold(x, z) || walkPaths.blocks(x, z)
  })
  if (ride && (courtStair(...position) || groundHeight(position) > 0.1)) transport('')
  lastUpdate = -500
  speed = 0
  velocity.set(0, 0)
  flight = 1
  yaw = heading
  avatar.root.rotation.y = yaw
  avatar.root.position.set(position[0], groundHeight(position), position[1])
  pitch = counterAt(position, heading) ? 0.165 : heading === 0 && p[1] < -30 ? 0.23 : 0.12
  shadows()
  modal.close()
}
function leaveInterior() {
  live.detach()
  indoors?.dispose()
  indoors = null
  seated = null
  stairPitch = 0
  document.body.classList.remove('indoors')
  $('#door').hidden = true
  $('#hud').append($('#door'))
  $('.dock').append($('#radio'))
}
function enter(door, walking = false) {
  if (!walking) clear()
  modal.close()
  transport('')
  leaveInterior()
  guide.stop()
  indoors = interior(door, walkPaths.inside(door.name))
  position = [...indoors.spawn]
  speed = yaw = 0
  pitch = 0.04
  flight = 1
  document.body.classList.add('indoors')
  $('#label').hidden = true
  $('.tools').prepend($('#radio'))
  $('.dock').append($('#door'))
  renderer.shadowMap.needsUpdate = true
  map.draw(door.arrival, door.yaw, door)
  $('#place').textContent = door.name
  lastUpdate = -500
  canvas.focus()
}
function exitBuilding(walking = false) {
  const { arrival, yaw: heading } = indoors.door
  teleport(arrival, heading + Math.PI, walking, true)
  pitch = 0.23
  armLength = 1
}
function byExit() {
  return indoors.atExit(position[0], position[1] + 0.8)
}
function standUp() {
  seated = null
  pitch = indoors ? 0.045 : 0.17
  lastUpdate = -500
}
function availableChair() {
  if (ride) return
  const chair = indoors ? indoors.nearbySeat(position, yaw) : terraceSeat(position, yaw)
  if (chair) return live.taken(chair, indoors?.door.name || '') ? undefined : chair
  if (!indoors) return benchSeat(benches, position, yaw, (seat) => live.taken(seat, ''))
}
function indoorAction() {
  if (seated) return 'Stand up'
  if (byExit()) return 'Exit'
  if (availableChair()) return 'Sit down'
}
// Preserve the text node under a pressed pointer across HUD refreshes.
// WebKit can discard the click when that node is replaced before release.
function setLabel(node, text) {
  if (node.textContent !== text) node.textContent = text
}
function showAction(action) {
  const button = $('#door')
  if (button.hidden !== !action) button.hidden = !action
  if (!action || button.getAttribute('aria-label') === action) return
  button.classList.toggle('menu-action', action === 'View menu' || action === 'Collect order')
  button.setAttribute('aria-label', action)
  setLabel(button.querySelector('span'), action)
}
function outdoorAction() {
  if (seated) return 'Stand up'
  const counter = !ride && counterAt(position, yaw)
  if (counter)
    return orders.meal.state() === 'ready' && orders.meal.current.shop === counter
      ? 'Collect order'
      : 'View menu'
  if (availableChair()) return 'Sit down'
}
$('#door').onclick = () => {
  const shop = !seated && !indoors && !ride && counterAt(position, yaw)
  if (shop) return talk(walkPaths.vendors.get(shop))
  if (seated) standUp()
  else if (indoors && byExit()) exitBuilding()
  else {
    const chair = availableChair()
    if (chair) {
      seated = chair
      yaw = chair.yaw
      pitch = indoors ? 0.1 : chair.bench ? 0.18 : orders.meal.current?.collected ? 0.61 : 0.375
      velocity.set(0, 0)
      speed = 0
    } else if (!indoors) {
      const door = nearestDoor(position, yaw)
      if (door) enter(door)
    }
  }
  lastUpdate = -500
}
function walkTo(place) {
  if (!inThreshold(...position)) transport('')
  if (seated) standUp()
  modal.close()
  guide.start(place, indoors?.door.arrival || position, indoors?.door.name)
  canvas.focus()
}
const map = setupMap(teleport, enter, guide, walkTo, live)
function openPanel(id, title) {
  if (modal.open) {
    modal.close()
    return
  }
  clear()
  velocity.set(0, 0)
  speed = 0
  for (const el of modal.querySelectorAll('section')) el.hidden = el.id !== id
  $('h2').textContent = title
  if (id === 'atlas') {
    $('#search').value = ''
    filterPlaces('')
    map.open(indoors?.door.arrival || position)
  }
  ambience?.update(0, 0, '', position, night, !!indoors)
  modal.showModal()
  modal.scrollTop = 0
  if (id === 'atlas' && matchMedia('(pointer:fine)').matches) $('#search').focus({ preventScroll: true })
}
$('#custom').onclick = () => openPanel('appearance', 'Your profile')
$('#guide').onclick = () => openPanel('controls', 'Controls')
$('#audio').onclick = () => $('#ambience').click()
$('#search').oninput = (e) => filterPlaces(e.target.value)
function filterPlaces(query) {
  let count = 0
  for (const row of $('#places').children) {
    row.hidden = !matchesPlace(row.firstChild.textContent, row.dataset.tags, query)
    if (!row.hidden) count++
  }
  $('#places').scrollTop = 0
  $('#emptyPlaces').hidden = map.filterReferences(query, matchesPlace) || count > 0
}
const orders = dining(scene, modal, walkTo)
const talk = conversations(openPanel, modal, orders)
function nearbyPerson() {
  if (!playing || ride) return
  if (indoors) {
    const room = indoors.here(position).room
    if (!room) return
    return indoors.people.near(seated ? [seated.x, seated.z] : position, yaw, room)
  }
  if (!seated && counterAt(position, yaw)) return
  return walkPaths.near(seated ? [seated.x, seated.z] : position, yaw)
}
$('#talk').onclick = () => talk(nearbyPerson())
$('#close').onclick = () => modal.close()
modal.onclick = (e) => {
  if (e.target !== modal) return
  const rect = modal.getBoundingClientRect()
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    modal.close()
}
$('#reset').onclick = () => {
  teleport(gateArrival)
}
$('#mini').onclick = () => openPanel('atlas', 'Campus map')
$('#help').onclick = () => openPanel('controls', 'Controls')
$('#settings').onclick = () => openPanel('options', 'Settings')
function transport(next) {
  if (
    next &&
    (indoors || courtStair(...position) || inThreshold(...position) || groundHeight(position) > 0.1)
  )
    return
  if (seated) standUp()
  const facingGate =
    position[0] >= 23 &&
    position[0] < 32 &&
    Math.abs(position[1] - gateArrival[1]) < 0.05 &&
    Math.abs(yaw - gateHeading(ride, position[0])) < 0.01
  ride = ride === next ? '' : next
  if (facingGate) yaw = gateHeading(ride, position[0])
  velocity.set(0, 0)
  for (const key of ['cycle', 'scooter']) $('#' + key).setAttribute('aria-pressed', key === ride)
}
$('#perspective').onclick = () => {
  if (indoors) return
  if (seated) standUp()
  pitch = T.MathUtils.clamp(pitch, -0.07, 0.86)
  firstPerson = !firstPerson
  $('#perspective').setAttribute('aria-pressed', firstPerson)
  $('#perspective span').textContent = firstPerson ? '3rd person' : '1st person'
  $('#perspective').setAttribute('aria-label', 'Switch to ' + $('#perspective span').textContent)
}
$('#cycle').onclick = () => transport('cycle')
$('#scooter').onclick = () => transport('scooter')
let ambience
$('#ambience').checked = readSaved('ambience', true)
$('#audio').setAttribute('aria-pressed', $('#ambience').checked)
function soundscape() {
  $('#audio').setAttribute('aria-pressed', $('#ambience').checked)
  ambience?.close()
  ambience = playing && $('#ambience').checked && window.AudioContext ? campusSound() : null
}
$('#ambience').onchange = () => {
  save('ambience', JSON.stringify($('#ambience').checked))
  soundscape()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clear()
    velocity.set(0, 0)
    speed = 0
    ambience?.pause()
    radio?.suspend()
  } else {
    ambience?.resume()
    radio?.resume()
  }
})
if (!window.AudioContext) {
  for (const id of ['radio', 'ambience', 'audio']) {
    const control = $('#' + id)
    control.disabled = true
    control.title = 'Audio unavailable in this browser'
  }
  $('#ambience').checked = false
  $('#audio').setAttribute('aria-pressed', false)
}
let radio, timer
$('#radio').onclick = () => {
  if (radio) {
    clearInterval(timer)
    radio.close()
    radio = null
  } else {
    if (!window.AudioContext) return
    radio = new AudioContext()
    let beat = 0
    const notes = [220, 330, 440, 494, 523, 494, 330, 294, 196, 294, 392, 440, 494, 392, 330, 294]
    function play() {
      if (document.hidden) return
      const osc = radio.createOscillator(),
        amp = radio.createGain(),
        t = radio.currentTime
      osc.frequency.value = notes[beat++ % notes.length]
      amp.gain.setValueAtTime(0, t)
      amp.gain.linearRampToValueAtTime(0.04, t + 0.035)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)
      osc.connect(amp).connect(radio.destination)
      osc.start()
      osc.stop(t + 1.5)
    }
    play()
    timer = setInterval(play, 365)
  }
  $('#radio').setAttribute('aria-pressed', !!radio)
}
$('#entry').onsubmit = (e) => {
  e.preventDefault()
  if (playing || $('.enter').disabled) return
  modal.close()
  profile.name = $('#name').value.trim()
  profile.year = $('#year').value
  save('campus-profile', JSON.stringify(profile))
  $('#who').textContent = profile.name || 'Fresher'
  $('#batch').textContent = 'Class of ' + profile.year + (profile.wing ? ' · ' + profile.wing : '')
  avatar = visitor(profile)
  avatar.root.rotation.y = yaw
  scene.add(avatar.root)
  $('#welcome').hidden = true
  canvas.hidden = false
  lastActive = previous = performance.now()
  if (calm.checked) flight = 1
  $('#hud').hidden = false
  playing = true
  streamPeople()
  quality.select(graphics.value)
  frameId = requestAnimationFrame(frame)
  lastUpdate = -500
  soundscape()
  canvas.focus()
  shadows()
}
$('#home').onclick = () => {
  clear()
  leaveInterior()
  playing = false
  guide.stop()
  cancelAnimationFrame(frameId)
  soundscape()
  atmosphere.player.value.set(1e4, 1e4)
  canvas.hidden = true
  $('#welcome').hidden = false
  $('.enter').focus({ preventScroll: true })
  $('#hud').hidden = true
  orders.clear()
  live.leave()
  avatar.dispose()
  if (radio) $('#radio').click()
  transport('')
  position = [...gateArrival]
  velocity.set(0, 0)
  flight = speed = 0
  yaw = Math.PI / 2
  pitch = 0.24
  distance = armLength = 8.6
  shadows()
}
window.addEventListener('keydown', (e) => {
  if (!playing || e.ctrlKey || e.metaKey || e.altKey) return
  const key = e.key.toLowerCase()
  if (modal.open) {
    if (
      !e.repeat &&
      ((key === 'm' && !$('#atlas').hidden) || (key === 'p' && !$('#multiplayer').hidden)) &&
      !e.target.matches('input,textarea,select')
    )
      modal.close()
    return
  }
  if (['+', '=', '-', '_'].includes(key)) {
    e.preventDefault()
    zoom(key === '+' || key === '=' ? -0.8 : 0.8)
    return
  }
  if (key.startsWith('arrow')) e.preventDefault()
  if (e.repeat || e.isComposing) return
  keys.add(key)
  const action = {
    t: 'talk',
    e: 'door',
    f: 'perspective',
    c: 'cycle',
    v: 'scooter',
    r: 'radio',
    m: 'mini',
    p: 'friends',
    '?': 'help',
  }[key]
  if (typeof action === 'string') {
    e.preventDefault()
    $('#' + action).click()
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
function zoom(delta) {
  if (indoors || firstPerson || seated) return
  if (playing) distance = T.MathUtils.clamp(distance + delta, 2.7, 18)
}
canvas.onwheel = (e) => {
  e.preventDefault()
  zoom(e.deltaY * (e.deltaMode === 1 ? 0.18 : e.deltaMode === 2 ? 1 : 0.009))
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  touches.set(e.pointerId, [e.clientX, e.clientY])
}
canvas.onpointermove = (e) => {
  const prev = touches.get(e.pointerId)
  if (!prev) return
  const p = [e.clientX, e.clientY]
  if (touches.size === 2) {
    const other = [...touches.values()].find((v) => v !== prev)
    zoom((dist(prev, other) - dist(p, other)) * 0.04)
  } else if (playing) {
    yaw -= (p[0] - prev[0]) * 0.005
    pitch = T.MathUtils.clamp(
      pitch + (p[1] - prev[1]) * 0.004,
      indoors ? -1.22 : firstPerson ? -0.95 : -0.07,
      1.22,
    )
  }
  touches.set(e.pointerId, p)
}
canvas.onlostpointercapture = (e) => {
  touches.delete(e.pointerId)
}
const stick = $('#stick')
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId)
  stick.onpointermove(e)
}
stick.onpointermove = (e) => {
  if (!stick.hasPointerCapture(e.pointerId)) return
  const b = stick.getBoundingClientRect(),
    x = e.clientX - b.left - b.width / 2,
    y = e.clientY - b.top - b.height / 2
  const l = Math.max(36, Math.hypot(x, y))
  stickX = x / l
  stickY = -y / l
  $('#stick div').style.transform = 'translate(' + stickX * 33 + 'px,' + -stickY * 33 + 'px)'
}
stick.onlostpointercapture = () => {
  stickX = stickY = 0
  $('#stick div').style.transform = ''
}

const obstruction = (x, z) => occupied(x, z, true) || (Math.abs(x) < 0.26 && !gate.allows(x, z, ride))
const outdoorsClear = (x, z) =>
  !(ride && (courtStair(x, z) || groundHeight([x, z]) > 0.1)) &&
  !occupied(x, z) &&
  walkableStep(position, x, z) &&
  gate.allows(x, z, ride) &&
  !walkPaths.blocks(x, z, position)
const origin = new T.Vector2(),
  desired = new T.Vector2()
function updateGate(dt) {
  const guests = live.atGate()
  if (gate.update(...position, dt, ride, guests.foot || walkPaths.atGate(), guests.road))
    renderer.shadowMap.needsUpdate = true
}
function move(dt) {
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  const f = held('w', 'arrowup') - held('s', 'arrowdown') + stickY
  const steer = held('d', 'arrowright') - held('a', 'arrowleft') + stickX
  const r = held('x') - held('z')
  const rate = indoors ? 1.55 : ride ? 1.6 : 1.94
  steering = T.MathUtils.damp(steering, steer * rate, steer ? 10 : 18, dt)
  const rotation = -steering * dt
  yaw += rotation
  velocity.rotateAround(origin, -rotation)
  const tilt = held('k') - held('i')
  if (tilt)
    pitch = T.MathUtils.clamp(pitch + tilt * dt, indoors ? -1.22 : firstPerson ? -0.95 : -0.07, 1.22)
  if (keys.has('j')) pitch = indoors ? 0.04 : 0.21
  const length = Math.hypot(f, r)
  if (seated && length) standUp()
  const pace = ride === 'scooter' ? 12 : ride === 'cycle' ? 6.5 : keys.has('shift') ? 4.7 : 1.74
  desired.set(Math.cos(yaw) * r - Math.sin(yaw) * f, -Math.cos(yaw) * f - Math.sin(yaw) * r)
  desired.multiplyScalar(pace / Math.max(1, length))
  const accel = ride === 'scooter' ? 4.1 : ride ? 3.2 : 10
  const brake = ride ? 8.6 : 14
  desired.sub(velocity).clampLength(0, dt * (velocity.dot(desired) < 0 || !length ? brake : accel))
  velocity.add(desired)
  const [x, z] = position
  if (!indoors) updateGate(dt)
  const canMove = indoors?.tryMove || outdoorsClear
  const steps = Math.max(1, Math.ceil((velocity.length() * dt) / 0.22))
  for (let i = 0; i < steps; i++) {
    const nx = position[0] + (velocity.x * dt) / steps,
      nz = position[1] + (velocity.y * dt) / steps
    if (canMove(nx, position[1])) position[0] = nx
    else velocity.x = 0
    if (canMove(position[0], nz)) position[1] = nz
    else velocity.y = 0
  }
  if (f > 0 && !ride) {
    if (indoors) {
      if (indoors.atExit(...position) && Math.cos(yaw) < -0.65) {
        exitBuilding(true)
        return
      }
    } else {
      const d = nearestDoor(position, yaw)
      if (d && Math.cos(yaw - d.yaw) > 0.68 && dist(position, [d.x, d.z]) < 1.04) {
        enter(d, true)
        return
      }
    }
  }
  speed = dist([x, z], position) / dt
  travel += speed * dt
  const current = indoors?.here(position)
  ambience?.update(dt, speed, ride, position, night, current?.room?.kind || current?.zone)
  setLabel($('#speed'), String(Math.round(speed * 3.6)))
  setLabel(
    $('#mode'),
    ride === 'cycle'
      ? 'Cycling'
      : ride
        ? 'Scooter'
        : speed < 0.1
          ? 'Still'
          : speed > 3
            ? 'Running'
            : 'Walking',
  )
  if (indoors) return
  atmosphere.player.value.set(...position)
  const { root } = avatar
  root.position.set(position[0], groundHeight(position), position[1])
  const fwd = -velocity.x * Math.sin(yaw) - velocity.y * Math.cos(yaw)
  const side = velocity.x * Math.cos(yaw) - velocity.y * Math.sin(yaw)
  const backwards = fwd < -0.12
  const angle = yaw + (ride || speed < 0.1 ? 0 : Math.atan2(backwards ? side : -side, Math.abs(fwd)))
  const turn = Math.atan2(Math.sin(angle - root.rotation.y), Math.cos(angle - root.rotation.y))
  root.rotation.y += turn * (1 - Math.exp(-dt * (ride ? 6 : 12)))
  avatar.animate(dt, speed, ride, T.MathUtils.clamp(turn, -1, 1), false, backwards)
  root.visible = !firstPerson && !seated
  if (Math.abs(x - sun.target.position.x) > 40 || Math.abs(z - sun.target.position.z) > 40) shadows()
  if (
    atmosphere.clock.value - lastShadow >= [0.13, 0.066, 0.033][atmosphere.quality.value] &&
    (speed ||
      length ||
      Math.abs(turn) > 0.01 ||
      flight < 1 ||
      atmosphere.clock.value - lastShadow > 0.25)
  ) {
    renderer.shadowMap.needsUpdate = true
    lastShadow = atmosphere.clock.value
  }
}
const target = new T.Vector3(),
  eye = new T.Vector3(),
  focus = new T.Vector3()
function frameCamera(dt) {
  const a = 2.06,
    r = 222
  target.set(-111, 0, 9)
  eye
    .set(
      Math.sin(a) * Math.cos(overviewPitch),
      Math.sin(overviewPitch),
      Math.cos(a) * Math.cos(overviewPitch),
    )
    .multiplyScalar(r)
    .add(target)
  let closeView = 0
  if (playing) {
    flight = Math.min(1, flight + dt / 1.55)
    const t = 1 - (1 - flight) ** 3
    const [x, z] = position
    const stair = courtStair(x, z)
    const lift = stair ? stair.eyeRise - stair.height : 0
    const slope = stair && stair.along < courtRun ? Math.cos(yaw - courtSteps.yaw) : 0
    stairPitch = T.MathUtils.damp(stairPitch, -slope * (slope > 0 ? 0.31 : 0.52), 7, dt)
    let radius = stair ? Math.min(3.2, distance) : inCourt(x, z) ? Math.min(distance, 4.65) : distance
    if (!firstPerson && !seated) {
      radius = cameraReach(x, z, yaw, pitch, radius, obstruction)
      armLength = Math.min(radius, T.MathUtils.damp(armLength, radius, 4.4, dt))
      radius = armLength
      closeView = 1 - T.MathUtils.smoothstep(radius, 0.85, 2.15)
      avatar.root.visible = radius > 1.12
    }
    const bob = ride || calm.checked ? 0 : Math.min(1, speed / 1.5) * Math.sin(travel * 8.27) * 0.021
    focus.set(x, 1.32 + bob + avatar.root.position.y + lift, z)
    target.lerp(focus, t)
    focus.x += Math.sin(yaw) * radius * Math.cos(pitch)
    focus.z += Math.cos(yaw) * radius * Math.cos(pitch)
    focus.y += Math.sin(stair ? Math.max(pitch, 0.31 + Math.max(0, -slope) * 0.25) : pitch) * radius
    focus.y = Math.max(groundHeight([focus.x, focus.z]) + 0.45, focus.y, 2.15 - radius * 0.12)
    if (
      inCourt(x, z) ||
      (Math.abs(x + 291) < 9 && z > 9 && z < 23) ||
      (Math.abs(x + 109.75) < 5.75 && Math.abs(z + 39) < 11) ||
      (Math.abs(x + 183.8) < 2.5 && Math.abs(z + 53) < 9) ||
      (Math.abs(z - 15.2) < 2.4 && x > -217 && x < -155) ||
      (Math.abs(z - 172) < 2.4 && x > -201 && x < -143)
    )
      focus.y = Math.min(2.84, focus.y)
    if (closeView > 0) {
      // Keep a level sightline when a bench, trunk or wall shortens the boom.
      const y = avatar.root.position.y + lift + 1.62 + bob
      focus.y = T.MathUtils.lerp(focus.y, y, closeView)
      target.set(
        x - Math.sin(yaw) * closeView * 3,
        T.MathUtils.lerp(target.y, y - 3 * Math.sin(pitch - 0.19), closeView),
        z - Math.cos(yaw) * closeView * 3,
      )
    }
    if (firstPerson || seated) {
      const height = (ride ? 1.56 : 1.64) + bob + avatar.root.position.y + lift
      if (seated) focus.set(seated.x, seated.y + 1.18, seated.z)
      else focus.set(x, height, z)
      const theta = T.MathUtils.clamp(pitch - 0.19 + stairPitch, -1.43, 1.43)
      target
        .set(-Math.sin(yaw) * Math.cos(theta), -Math.sin(theta), -Math.cos(yaw) * Math.cos(theta))
        .multiplyScalar(10)
        .add(focus)
    }
    eye.lerp(focus, t)
  }
  const fov = playing
    ? (firstPerson || seated ? 71 : 53 + closeView * 16) + (calm.checked ? 0 : Math.min(5, speed * 0.39))
    : 53
  camera.fov = T.MathUtils.damp(camera.fov, fov, 4, dt)
  camera.updateProjectionMatrix()
  camera.position.copy(eye)
  sky.position.copy(eye)
  camera.lookAt(target)
  camera.updateMatrixWorld()
}
let previous = performance.now(),
  lastUpdate = -500
// Save battery when the player is reading the scene. Input wakes the
// camera immediately. Never feed capped frame intervals to adaptive quality.
let lastActive = 0
for (const event of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'focus'])
  window.addEventListener(
    event,
    () => {
      lastActive = performance.now()
    },
    { passive: true },
  )
function frame(now) {
  const dt = Math.max(0.001, Math.min(0.08, (now - previous) / 1000))
  // Menus leave the simulation visible. Cap background rendering while the
  // controls have focus, keeping voice, orders and room state responsive.
  if (keys.size || touches.size || stickX || stickY || speed > 0.05 || flight < 1) lastActive = now
  const idle = now - lastActive > 8000
  if (now - previous < (modal.open ? 65 : idle ? 32 : 0)) {
    frameId = requestAnimationFrame(frame)
    return
  }
  if (!idle && !modal.open && flight === 1) quality.sample(now - previous)
  previous = now
  if (!playing) return
  if (!modal.open) move(dt)
  else if (!indoors) updateGate(dt)
  if (now - lastUpdate > 65) {
    guide.update(position, yaw, indoors, ride)
    orders.update(seated, indoors)
    const person = nearbyPerson()
    $('#talk').hidden = !person
    if (person) setLabel($('#talk span'), 'Talk to ' + person.first)
  }
  atmosphere.clock.value += dt
  live.update(now, dt, indoors?.scene || scene)
  if (indoors) {
    camera.fov = camera.aspect < 0.7 ? 85 : 72
    const loc = indoors.here(position)
    const slope = loc.zone === 'Stairs' ? (loc.up ? -1 : 1) * Math.cos(yaw) : 0
    stairPitch = T.MathUtils.damp(stairPitch, slope * (slope > 0 ? 0.42 : 0.255), 6, dt)
    const bob = calm.checked ? 0 : 0.015 * Math.min(speed, 1) * Math.sin(travel * 8.27)
    camera.position.set(
      seated?.x ?? position[0],
      seated ? seated.y + 1.175 : 1.62 + loc.y + bob,
      seated?.z ?? position[1],
    )
    camera.rotation.set(-T.MathUtils.clamp(pitch + stairPitch, -1.4, 1.4), yaw, 0, 'YXZ')
    camera.updateProjectionMatrix()
    if (indoors.scene.userData.floor !== (loc.flight === undefined ? loc.level : loc.flight + 0.5))
      renderer.shadowMap.needsUpdate = true
    indoors.animate(modal.open && $('#conversation').hidden ? 0 : dt, night, position, camera)
    if (now - lastUpdate > 65) {
      indoors.draw($('#mini canvas'), position, yaw, seated)
      const floor = loc.level ? 'L' + loc.level : 'G'
      const hint =
        loc.zone === 'Corridor' && position[0] < 1 && Math.cos(yaw) > 0.6 ? '    ·    Stairs →' : ''
      setLabel(
        $('#location'),
        loc.zone === 'Landing' ? 'Half landing' : floor + '  ·  ' + loc.zone + hint,
      )
      showAction(indoorAction())
      lastUpdate = now
    }
    renderer.render(indoors.scene, camera)
    frameId = requestAnimationFrame(frame)
    return
  }
  frameCamera(dt)
  if (!indoors)
    walkPaths.update(
      modal.open && $('#conversation').hidden ? 0 : dt,
      seated ? [seated.x, seated.z] : position,
      camera,
      scene.userData.lit,
    )
  update(camera, renderer)
  if (now - lastUpdate > 90) {
    const door = nearestDoor(position, yaw)
    const nearest = map.draw(position, yaw, door)
    const action = outdoorAction()
    showAction(action || (door && 'Enter ' + door.name))
    const byGate = Math.abs(position[0]) < 7 && Math.abs(position[1]) < 6
    setLabel(
      $('#place'),
      byGate
        ? ride
          ? 'Vehicle gate'
          : 'Walk by the cabin'
        : door && !action
          ? door.name
          : nearest.name,
    )
    const badge = $('#label')
    focus.set(nearest.point[0], nearest.pts ? 12 : 9.5, nearest.point[1]).project(camera)
    badge.hidden =
      guide.active ||
      door ||
      !$('#names').checked ||
      focus.z > 1 ||
      Math.abs(focus.x) > 0.9 ||
      Math.abs(focus.y) > 0.85 ||
      dist(position, nearest.point) > 75
    badge.style.left = (focus.x + 1) * 50 + '%'
    badge.style.top = (1 - focus.y) * 50 + '%'
    setLabel(badge, nearest.name)
    lastUpdate = now
  }
  renderer.render(scene, camera)
  frameId = requestAnimationFrame(frame)
}
