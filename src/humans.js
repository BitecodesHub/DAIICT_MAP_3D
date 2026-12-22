import { media } from './media.js'
import { atmosphere } from './materials.js'
import { fraction, portrait, faceMaterial } from './portraits.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { animator, decodeMotion, spoonTip } from './motion.js'

const students = [
  ['arjun', 'carlos', 'ethan', 'leo', 'andre', 'luca'],
  ['priya', 'mei', 'mia', 'hannah', 'olivia'],
]
const professors = [
  ['daniel', 'noah', 'arjun'],
  ['aisha', 'olivia', 'mia'],
]
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const assets = new Map()
const missing = new Set()
let motion, greeter
const colors = [
  0x6c879b, 0x536b59, 0xa56042, 0x55435a, 0xf1e4d4, 0x3a495f, 0x9e4654, 0x44838b, 0xc29159, 0x584b46,
  0x8f9bb5,
]
const shirts = [0xf9eee6, 0x9bbadb, 0x646c85, 0xc2cdd0, 0xe3ccd0]
const trousers = [0x363638, 0x393c4b, 0x3c4763, 0x544e45, 0x263852]
function choose(options, id, salt) {
  return options[Math.floor(fraction(id, salt) * options.length)]
}

async function load(name, retry = true) {
  try {
    const { scene } = await loader.loadAsync(media + '/people/' + name + '.glb')
    scene.traverse((m) => {
      if (!m.isMesh) return
      const mat = m.material
      if (m.name === 'Hair') {
        mat.alphaTest = 0.34
        mat.side = T.DoubleSide
        mat.roughness = 0.84
      }
      if (mat.normalMap) mat.normalScale.multiplyScalar(0.68)
      if (mat.map) mat.map.anisotropy = 4
    })
    assets.set(name, scene)
    missing.delete(name)
  } catch (err) {
    if (retry) {
      await new Promise((resolve) => setTimeout(resolve, 750))
      return load(name, false)
    }
    missing.add(name)
    console.warn('Could not load character ' + name, err)
  }
}
export async function preloadPeople() {
  async function fetchMotion(file, format, retry = true) {
    try {
      const response = await fetch(media + '/people/' + file)
      if (!response.ok) throw Error('Could not load ' + file)
      return await response[format]()
    } catch (error) {
      // Network changes can interrupt fetch or reading the response body.
      // Retry just that file. HTTP and decode errors keep the visible retry UI.
      if (!retry || !(error instanceof TypeError)) throw error
      await new Promise((resolve) => setTimeout(resolve, 750))
      return fetchMotion(file, format, false)
    }
  }
  const data = Promise.all([
    fetchMotion('motion.json', 'json'),
    fetchMotion('motion.bin', 'arrayBuffer'),
  ])
  // The player can walk as soon as their own rig and motion bank are ready.
  const first = load('carlos')
  const [manifest, bytes] = await data
  motion = decodeMotion(manifest, bytes)
  await first
  if (!assets.has('carlos')) throw Error('Missing visitor model')
  greeter = load('priya')
}
let streaming = false
export function streamPeople() {
  if (streaming) return
  streaming = true
  const rest = [...new Set(['arjun', 'aisha', ...students.flat(), ...professors.flat()])].filter(
    (n) => n !== 'priya' && !assets.has(n),
  )
  async function worker() {
    while (rest.length) await load(rest.shift())
  }
  // Space out GLB decodes on mobile. A worker waits for the already in-flight
  // greeter, including any retry, instead of scheduling a duplicate request.
  const constrained = navigator.hardwareConcurrency <= 4 || matchMedia('(pointer:coarse)').matches
  async function afterGreeting() {
    await greeter
    if (!assets.has('priya')) await load('priya')
    await worker()
  }
  const workers = [worker(), afterGreeting()]
  if (!constrained) workers.push(worker())
  void Promise.all(workers).finally(() => {
    streaming = false
  })
}

function build(p, source, bank, modelName) {
  const { id, prof, seated } = p
  const rig = clone(source)
  const wrapper = new T.Group()
  wrapper.add(rig)
  const body = rig.getObjectByName('Body')
  const skeleton = body.skeleton
  if (!p.profile) portrait(rig, p)
  const original =
    !['hannah', 'mei', 'olivia', 'priya', 'mia'].includes(modelName) &&
    !prof &&
    !p.profile &&
    !p.welcome &&
    p.activity !== 'guard' &&
    p.activity !== 'vendor' &&
    choose([true, true, false, false, false], id, 89)
  const remove = [],
    localMaterials = []
  const tint = choose(prof ? shirts : colors, id, 442)
  rig.traverse((m) => {
    if (!m.isSkinnedMesh) return
    const name = m.name
    if (name !== 'Body' && name !== 'Hair' && original !== name.endsWith('_original')) {
      remove.push(m)
      return
    }
    // glTF-Transform may give each primitive a separate inverse bind matrix.
    // Keep the loader's skin binding, but only render the chosen outfit.
    // The actor is culled as a whole. Sorting still asks for a local sphere
    // and otherwise skins every vertex on the CPU on first appearance.
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    m.boundingSphere = m.geometry.boundingSphere.clone()
    m.frustumCulled = false
    m.receiveShadow = true
    if (p.profile) {
      m.castShadow = true
      if (name === 'Body' || name.startsWith('Skin_')) {
        const material = (m.material = m.material.clone())
        localMaterials.push(material)
        const tint = new T.Color(p.profile.skin)
        material.color.multiply(tint).multiplyScalar(1.83)
      }
    }
    if (!p.profile && (name === 'Body' || name.startsWith('Skin_'))) {
      // Calibrate against each base texture. Apply the same correction to
      // neck, face, arms and hands, including alternate sleeves.
      m.material = m.material.clone()
      localMaterials.push(m.material)
      if (name === 'Body') faceMaterial(m.material, p)
      const deep = ['andre', 'aisha'].includes(modelName)
      const medium = ['priya', 'arjun', 'leo', 'mei'].includes(modelName)
      const warm = choose(
        deep
          ? [0xfff5eb, 0xffe9dd, 0xfffcf8]
          : medium
            ? [0xebddcc, 0xd3b5a2, 0xc4a18d, 0xe6caba, 0xf3dac4]
            : [0xceb7a2, 0xa7856c, 0xc5a082, 0xd1ad93, 0xb68c79, 0xe2c5ae],
        id,
        35,
      )
      m.material.color.multiply(new T.Color(warm)).multiplyScalar(0.94 + 0.13 * fraction(id, 96))
    }
    if (name === 'Hair' && !p.profile) {
      const mat = (m.material = m.material.clone())
      localMaterials.push(mat)
      mat.color.multiply(
        new T.Color(
          choose(prof ? [0x736966, 0xb4aeab, 0x675c56] : [0x51403b, 0x75615a, 0x493c3c, 0x827068], id, 30),
        ),
      )
    }
    if (name.startsWith('Top_') || name === 'Trousers' || name === 'Outfit_original') {
      const mat = (m.material = m.material.clone())
      localMaterials.push(mat)
      if (p.profile) mat.color.set(name === 'Trousers' ? p.profile.pants : p.profile.shirt)
      else if (p.activity === 'vendor') mat.color.setHex(name === 'Trousers' ? 0x343438 : 0xf8f2e5)
      else if (p.activity === 'guard') mat.color.setHex(name === 'Trousers' ? 0x293953 : 0xabcffa)
      else if (name === 'Trousers') mat.color.setHex(choose(trousers, id, 377))
      else if (name === 'Outfit_original') mat.color.lerp(new T.Color(tint), 0.28)
      else mat.color.setHex(tint)
    }
  })
  for (const m of remove) m.removeFromParent()
  const skeletons = new Set([skeleton])
  rig.traverse((m) => {
    if (m.isSkinnedMesh) skeletons.add(m.skeleton)
  })
  const tool = handProp(p.activity)
  if (tool) rig.getObjectByName('mixamorigRightHand').add(tool)
  const pose = animator(rig, p, bank)
  const scale = seated ? 1 : p.size
  wrapper.scale.set(scale, scale, scale)
  wrapper.name = p.name
  let poseDirty = true
  if (!p.profile) {
    // Cast members keep a sampled pose between animation ticks. Reuse the
    // palette only while the entire world transform and pose remain identical.
    let version = 0
    const parentWorld = new T.Matrix4()
    const local = new T.Matrix4()
    const propagate = wrapper.updateMatrixWorld
    wrapper.updateMatrixWorld = function (force) {
      this.updateMatrix()
      if (
        !poseDirty &&
        this.parent &&
        parentWorld.equals(this.parent.matrixWorld) &&
        local.equals(this.matrix)
      )
        return
      poseDirty = false
      version++
      local.copy(this.matrix)
      if (this.parent) parentWorld.copy(this.parent.matrixWorld)
      propagate.call(this, force)
    }
    for (const skin of skeletons) {
      let uploaded = -1
      const update = skin.update
      skin.update = function () {
        if (uploaded === version && !poseDirty) return
        update.call(this)
        uploaded = version
      }
    }
  }
  return {
    wrapper,
    rig,
    pose(time, dt, d, player) {
      // Limb targets use the model's local axes even while a vehicle is turning.
      poseDirty = true
      rig.matrixWorldAutoUpdate = false
      rig.matrixWorld.identity()
      pose(time, dt, d, player)
      rig.matrixWorldAutoUpdate = true
      rig.matrixWorldNeedsUpdate = true
    },
    dispose() {
      wrapper.removeFromParent()
      for (const s of skeletons) s.dispose()
      for (const m of localMaterials) m.dispose()
    },
  }
}

// Geometry is shared across rooms. The origin is the wrist of the right hand.
const penMaterial = new T.MeshStandardMaterial({ color: 0x174565 })
const steel = new T.MeshStandardMaterial({ color: 0xced6d7, metalness: 0.24, roughness: 0.36 })
const pen = new T.CylinderGeometry(0.0045, 0.003, 0.151, 8)
const handle = new T.CylinderGeometry(0.004, 0.006, 0.145, 8)
const spoon = new T.SphereGeometry(1, 10, 6)
function handProp(activity) {
  if (['study', 'notes', 'revision'].includes(activity)) {
    const m = new T.Mesh(pen, penMaterial)
    m.position.set(0.118, -0.029, 0.025)
    m.rotation.z = 0.43
    return m
  }
  if (activity === 'meal') {
    const grip = new T.Mesh(handle, steel)
    grip.position.set(0.105, 0.011, 0.019)
    grip.rotation.z = -1.04
    const tip = new T.Mesh(spoon, steel)
    tip.position.y = spoonTip.distanceTo(grip.position)
    tip.scale.set(0.016, 0.026, 0.005)
    tip.rotation.y = 1.57
    grip.add(tip)
    return grip
  }
}
export function playerModel(profile) {
  const state = {
    profile,
    id: 12,
    name: 'Visitor',
    size: 1,
    phase: 0,
    activity: 'walk',
    x: 0,
    z: 0,
    yaw: 0,
    stride: 0,
  }
  const actor = build(state, assets.get('carlos'), motion)
  actor.wrapper.rotation.y = Math.PI
  let time = 0
  const eye = [0, 0]
  return {
    ...actor,
    advance(dt, speed, ride, phase, seated, backwards) {
      state.seated = seated
      state.ride = ride
      state.pedal = phase
      state.moving = !ride && speed > 0.06
      state.run = ride ? 0 : T.MathUtils.smoothstep(speed, 2.15, 3.8)
      state.stride += ((backwards ? -1 : 1) * (dt * speed)) / T.MathUtils.lerp(1.213, 2.38, state.run)
      actor.pose((time += dt), dt, 99, eye)
    },
  }
}

// Select once per population, independently of camera visibility and load
// order. Spread shared base rigs out across lecture rows and nearby tables.
export function assignModels(people) {
  const assigned = new Map()
  for (const [index, p] of people.entries()) {
    const pool = (p.prof ? professors : students)[Number(p.female)]
    const preferred = choose(pool, p.id, 235)
    let best = Infinity,
      choice = preferred
    for (const candidate of pool) {
      let cost = candidate === preferred ? 0 : 0.025 + 0.04 * fraction(p.id, 300 + pool.indexOf(candidate))
      for (let j = index - 1; j >= 0; j--) {
        const q = people[j]
        if (p.room !== q.room || assigned.get(q) !== candidate) continue
        const d = p.x === undefined || q.x === undefined ? index - j : Math.hypot(p.x - q.x, p.z - q.z)
        if (d < 4) cost += (4 - d) ** 2
      }
      if (cost < best) {
        best = cost
        choice = candidate
      }
    }
    assigned.set(p, p.welcome ? 'priya' : p.activity === 'guard' ? 'arjun' : choice)
  }
  return assigned
}
export function cast(scene, people, walls) {
  const models = assignModels(people)
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4(),
    bounds = new T.Sphere()
  const actors = new Map()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d'),
    gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(0,0,0,.56)')
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
    people.length,
  )
  shadows.frustumCulled = false
  shadows.count = 0
  scene.add(shadows)
  let previous = 0
  function update(time, player, camera) {
    if (!motion) return
    const dt = Math.max(0, time - previous)
    previous = time
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const range = atmosphere.quality.value === 0 ? 43 : 74
    walls?.prepare(camera.position, range + 10)
    shadows.count = 0
    for (const p of people) {
      let actor = actors.get(p)
      // No invisible collision or conversation target on a slow connection.
      // Avoid adding the greeter on top of a player who already walked up.
      if (p.welcome && !actor) {
        const waiting = !assets.has('priya') && !missing.has('priya')
        p.absent = waiting || (p.absent && Math.hypot(player[0] - p.x, player[1] - p.z) < 0.9)
      }
      if (p.absent) {
        if (actor) actor.wrapper.removeFromParent()
        continue
      }
      const d = Math.hypot(player[0] - p.x, player[1] - p.z)
      bounds.center.set(p.x, p.y + (p.seated ? 0.73 : 0.94), p.z)
      bounds.radius = p.seated ? 0.95 : 1.26
      const eyeInside =
        Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < 0.34 &&
        Math.abs(camera.position.y - bounds.center.y) < bounds.radius
      if (
        eyeInside ||
        (p.room && !p.room.contents.scene.visible) ||
        d > range ||
        !frustum.intersectsSphere(bounds) ||
        walls?.hidden(p, bounds.radius)
      ) {
        if (actor) {
          actor.wrapper.removeFromParent()
          if (actor.modelName !== models.get(p) && assets.has(models.get(p))) {
            actor.dispose()
            actors.delete(p)
          }
        }
        continue
      }
      if (!actor) {
        // A missing optional rig must not turn a solid pedestrian into an invisible obstacle.
        let name = models.get(p)
        if (missing.has(name) || (!assets.has(name) && d < 5))
          name = students[Number(p.female)].find((n) => assets.has(n)) || 'carlos'
        const model = assets.get(name)
        if (!model) continue
        actor = build(p, model, motion, name)
        actor.modelName = name
        actors.set(p, actor)
      }
      const { wrapper } = actor
      if (!wrapper.parent) {
        scene.add(wrapper)
        wrapper.visible = false
      }
      if (
        !wrapper.visible ||
        actor.last === undefined ||
        time - actor.last >= (d < 9 ? 0 : d < 21 ? 0.05 : 0.11)
      ) {
        actor.pose(time, actor.last === undefined ? 1 : Math.min(1, time - actor.last), d, [
          player[0],
          player[1],
          camera.position.y,
        ])
        actor.last = time
      }
      wrapper.visible = true
      if (!p.seated && (p.room || p.welcome || p.activity === 'guard')) {
        actor.restYaw ??= p.yaw
        const difference = (p.talking ? Math.atan2(p.x - player[0], p.z - player[1]) : actor.restYaw) - p.yaw
        p.yaw += Math.atan2(Math.sin(difference), Math.cos(difference)) * (1 - Math.exp(-dt * 6))
      }
      wrapper.rotation.y = p.yaw + Math.PI
      wrapper.position.set(p.x, p.y, p.z)
      const reach = p.seated ? 0.31 : 0
      matrix.makeRotationX(-Math.PI / 2).scale(bounds.center.set(0.87, p.moving ? 1.23 : 0.8, 1))
      matrix.setPosition(p.x - reach * Math.sin(p.yaw), p.y + 0.019, p.z - reach * Math.cos(p.yaw))
      shadows.setMatrixAt(shadows.count++, matrix)
    }
    shadows.instanceMatrix.needsUpdate = true
  }
  return {
    update,
    dispose() {
      for (const a of actors.values()) a.dispose()
      actors.clear()
    },
  }
}
