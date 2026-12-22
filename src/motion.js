import * as T from 'three'

// The two rigs share a bone order. Each frame contains one hip translation,
// then local xyzw rotations in signed 16-bit units. Walk cycles are in place.
export function decodeMotion({ bones, clips, encoding }, bytes) {
  if (encoding && encoding !== 'delta2') throw Error('Unknown motion format')
  const data = new Int16Array(bytes)
  const packed = encoding && new Uint8Array(bytes)
  const width = 3 + 4 * bones.length
  let offset = 0
  const motions = {}
  for (const [name, [frames, fps]] of Object.entries(clips)) {
    const length = frames * width
    const values = new Float32Array(length)
    if (packed) {
      for (let c = 0; c < width; c++) {
        let last = 0,
          delta = 0
        for (let f = 0; f < frames; f++) {
          const i = offset + c * frames + f
          const code = packed[i] | (packed[i + data.length] << 8)
          const diff = (code >>> 1) ^ -(code & 1)
          const value = ((last + delta + diff) << 16) >> 16
          values[f * width + c] = value / 28000
          delta = f === 0 ? 0 : value - last
          last = value
        }
      }
    } else {
      for (let i = 0; i < length; i++) values[i] = data[offset + i] / 28000
    }
    motions[name] = { frames, fps, values }
    offset += length
  }
  if (data.length !== offset) throw Error('Incomplete campus motion data')
  return { bones, width, motions }
}
export const cycleLength = (female) => (female ? 1.454 : 1.213)

const q = new T.Quaternion(),
  upper = new T.Quaternion(),
  lower = new T.Quaternion()
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3(),
  elbow = new T.Vector3(),
  axis = new T.Vector3(),
  pole = new T.Vector3(),
  delta = new T.Vector3()
const clamp = T.MathUtils.clamp
// Solve the elbow by intersecting the two arm-length spheres. Apply the
// shortest rotation to each segment, preserving the capture's forearm twist.
function reach(arm, forearm, hand, target, side, leg = false) {
  arm.updateWorldMatrix(true, false)
  forearm.updateWorldMatrix(false, false)
  hand.updateWorldMatrix(false, false)
  a.setFromMatrixPosition(arm.matrixWorld)
  b.setFromMatrixPosition(forearm.matrixWorld)
  c.setFromMatrixPosition(hand.matrixWorld)
  const u = a.distanceTo(b),
    v = b.distanceTo(c)
  axis.subVectors(target, a)
  const length = clamp(axis.length(), Math.abs(u - v) + 0.003, u + v - 0.003)
  axis.normalize()
  const along = (length * length + u * u - v * v) / (2 * length)
  if (leg) pole.set(0.112 * side, 0.12, 1)
  else pole.set(0.52 * side, -1, -0.28)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  elbow
    .copy(a)
    .addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, u * u - along * along)))
  upper.setFromRotationMatrix(arm.parent.matrixWorld).invert()
  q.setFromUnitVectors(b.sub(a).normalize(), delta.subVectors(elbow, a).normalize())
  arm.quaternion.premultiply(upper.multiply(q).multiply(lower.setFromRotationMatrix(arm.parent.matrixWorld)))
  arm.updateWorldMatrix(false, false)
  forearm.updateWorldMatrix(false, false)
  hand.updateWorldMatrix(false, false)
  b.setFromMatrixPosition(forearm.matrixWorld)
  c.setFromMatrixPosition(hand.matrixWorld)
  upper.setFromRotationMatrix(arm.matrixWorld).invert()
  q.setFromUnitVectors(c.sub(b).normalize(), delta.copy(a).addScaledVector(axis, length).sub(b).normalize())
  forearm.quaternion.premultiply(upper.multiply(q).multiply(lower.setFromRotationMatrix(arm.matrixWorld)))
  forearm.updateWorldMatrix(false, false)
}

const palm = new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(0, -1, 0), new T.Vector3(1, 0, 0)),
)
const handTurn = new T.Vector3(0, 1, 0)
const headRest = new T.Quaternion(0.5, 0.5, 0.5, 0.5)
const headGoal = new T.Quaternion()
const wristRotation = new T.Quaternion(),
  mouth = new T.Vector3()
export const spoonTip = new T.Vector3(0.105 + 0.089 * Math.sin(1.04), 0.011 + 0.089 * Math.cos(1.04), 0.019)
const target = new T.Vector3(),
  neckX = new T.Vector3(1, 0, 0),
  neckZ = new T.Vector3(0, 0, 1)
export function animator(rig, person, bank) {
  const { width, bones, motions } = bank
  const { activity, female, phase, id } = person
  const map = {}
  rig.traverse((n) => {
    if (n.isBone) map[n.name.replace(/^mixamorig:?/, '')] = n
  })
  const joints = bones.map((name) => map[name])
  const head = rig.getObjectByName('Body')
  const expressions = head.morphTargetInfluences,
    keys = head.morphTargetDictionary
  const clip = (name) => motions[(female ? 'f' : 'm') + name] ?? motions['m' + name]
  const lap = activity === 'office' || !!person.profile
  const idle = clip('Idle'),
    walk = clip('Walk'),
    talk = clip('Talk')
  const speed = 0.88 + (id % 11) * 0.023
  const state = new Float32Array(width),
    other = new Float32Array(width)
  const ankleRotation = new T.Quaternion()
  const feet = ['Left', 'Right'].map((name, i) => ({
    leg: map[name + 'UpLeg'],
    knee: map[name + 'Leg'],
    ankle: map[name + 'Foot'],
    toe: map[name + 'ToeBase'],
    side: i === 0 ? 1 : -1,
  }))
  const pace = phase % 1
  const meal = activity === 'meal',
    typing = activity === 'lab'
  let walking = 0,
    speaking = 0,
    look = 0,
    nod = 0,
    attention = 0
  function sample(track, t, out) {
    const { fps, frames, values } = track
    const index = T.MathUtils.euclideanModulo(t * fps, frames - 1)
    const i = Math.floor(index) * width,
      f = index % 1
    for (let k = 0; k < 3; k++) out[k] = T.MathUtils.lerp(values[i + k], values[i + width + k], f)
    for (let k = 3; k < width; k += 4) T.Quaternion.slerpFlat(out, k, values, i + k, values, i + width + k, f)
  }
  function mix(track, t, weight) {
    if (weight < 0.001) return
    sample(track, t, other)
    for (let k = 0; k < 3; k++) state[k] = T.MathUtils.lerp(state[k], other[k], weight)
    for (let k = 3; k < width; k += 4) T.Quaternion.slerpFlat(state, k, state, k, other, k, weight)
  }
  return (time, dt, distance, player) => {
    const t = time * speed + phase
    const talking = person.talking || person.chatting
    if (person.companion && !person.talking) {
      const other = person.companion
      player = [other.x, other.z, other.y + 1.26]
      distance = Math.hypot(other.x - person.x, other.z - person.z)
    }
    walking = T.MathUtils.damp(walking, person.moving ? 1 : 0, 11, dt)
    speaking = T.MathUtils.damp(speaking, talking ? 1 : 0, 7, dt)
    const seated = person.seated
    sample(seated ? clip(lap ? 'Chair' : 'Table') : idle, t, state)
    if (!seated) {
      mix(talk, t, activity === 'teach' ? 1 : speaking)
      mix(walk, (person.stride || 0) * 1.2 + pace * 1.2, walking)
      if (person.run) mix(clip('Run'), (person.stride * 22) / 30, person.run)
      if (person.ride) sample(clip('Table'), t, state)
    }
    map.Hips.position.fromArray(state)
    for (let i = 0; i < joints.length; i++) joints[i].quaternion.fromArray(state, 3 + 4 * i).normalize()
    if (person.ride) {
      const bike = person.ride === 'cycle'
      // Local +Z faces the handlebar. Anchor ankles above the moving pedals.
      map.Hips.position.set(0, bike ? 0.928 : 0.947, bike ? -0.066 : -0.105)
      map.Spine1.quaternion.multiply(q.setFromAxisAngle(neckZ, bike ? 0.28 : 0.138))
      map.Neck.quaternion.multiply(q.setFromAxisAngle(neckZ, bike ? -0.26 : -0.12))
      for (const side of [-1, 1]) {
        const name = side > 0 ? 'Left' : 'Right'
        const cycle = person.pedal + (side > 0 ? 0 : Math.PI)
        target.set(
          side * (bike ? 0.124 : 0.184),
          bike ? 0.461 + 0.156 * Math.cos(cycle) : 0.463,
          bike ? 0.106 - 0.156 * Math.sin(cycle) : 0.201,
        )
        const leg = map[name + 'UpLeg'],
          knee = map[name + 'Leg'],
          foot = map[name + 'Foot']
        foot.updateWorldMatrix(true, false)
        const rotation = ankleRotation.setFromRotationMatrix(foot.matrixWorld)
        reach(leg, knee, foot, target, side, true)
        foot.quaternion.copy(upper.setFromRotationMatrix(knee.matrixWorld).invert()).multiply(rotation)
        target.set(0.266 * side, 1.134, 0.37)
        reach(map[name + 'Arm'], map[name + 'ForeArm'], map[name + 'Hand'], target, side)
      }
    } else if (person.run) map.Hips.position.y -= person.run * 0.065
    // Preserve captured stride and ankle pitch. Correct only penetrating
    // contacts, independently on each side, without lifting a seated hip.
    if (!person.ride)
      for (const { leg, knee, ankle, toe, side } of feet) {
        toe.updateWorldMatrix(true, false)
        const lift = Math.max(0.008 - toe.matrixWorld.elements[13], 0.102 - ankle.matrixWorld.elements[13])
        if (lift <= 0) continue
        target.setFromMatrixPosition(ankle.matrixWorld)
        target.y += lift
        ankleRotation.setFromRotationMatrix(ankle.matrixWorld)
        reach(leg, knee, ankle, target, side, true)
        ankle.quaternion.setFromRotationMatrix(knee.matrixWorld).invert().multiply(ankleRotation)
      }
    const angle = Math.atan2(person.x - player[0], person.z - player[1]) - person.yaw
    const facing = Math.atan2(Math.sin(angle), Math.cos(angle))
    const attentive = (talking || distance < 2.3) && Math.abs(facing) < 1.86
    // Brief glances have separate holds and releases, avoiding a mechanical head sweep.
    const interest = Math.sin(t * 0.81 + phase) + 0.52 * Math.sin(1.93 * t)
    const glance = attentive
      ? clamp(facing, -1.03, 1.03)
      : (0.04 * Math.sin(t * 0.86) +
          0.24 * Math.sign(interest) * T.MathUtils.smoothstep(Math.abs(interest), 0.92, 1.36)) *
        (person.moving ? 0.5 : 1)
    look = T.MathUtils.damp(look, glance, 6, dt)
    const writing = seated && !meal && !lap && !typing
    const dip = attentive
      ? seated
        ? -0.19
        : 0
      : writing
        ? 0.34 + 0.11 * Math.sin(t)
        : meal
          ? 0.22
          : typing
            ? 0.1
            : 0
    nod = T.MathUtils.damp(nod, dip + speaking * 0.052 * Math.sin(t * 6), 6, dt)
    map.Neck.quaternion.multiply(q.setFromAxisAngle(neckX, 0.36 * look))
    map.Head.quaternion
      .multiply(q.setFromAxisAngle(neckX, 0.64 * look))
      .multiply(q.setFromAxisAngle(neckZ, nod))
    const bite = meal ? Math.pow(0.5 - 0.5 * Math.cos(t * 1.32), 3) * (1 - speaking) : 0
    if (seated && !lap) {
      // The motion capture was recorded for a deeper desk. Shift the ribcage
      // forward and guide wrists to the writing pad, keyboard or steel plate.
      map.Spine1.quaternion.multiply(
        q.setFromAxisAngle(neckZ, (female ? 0.245 : 0.053) + (writing ? 0.104 : 0) - speaking * 0.061),
      )
    }
    // Turn toward the visitor without adding the full captured head turn
    // a second time. Retain a little of the original tilt and breathing.
    attention = T.MathUtils.damp(attention, attentive ? 0.89 : 0, 7, dt)
    if (attention > 0.001) {
      map.Neck.updateWorldMatrix(true, false)
      const elevation = seated
        ? player.length > 2
          ? Math.atan2(player[2] - (person.y + 1.26), Math.max(0.5, distance))
          : 0.09
        : 0
      headGoal.setFromRotationMatrix(map.Neck.matrixWorld).invert()
      headGoal
        .multiply(q.setFromAxisAngle(handTurn, look))
        .multiply(
          q.setFromAxisAngle(neckX, clamp(-elevation, -0.32, 0.28) + speaking * 0.04 * Math.sin(5 * t)),
        )
        .multiply(headRest)
      map.Head.quaternion.slerp(headGoal, attention)
    }
    if (seated && !lap) {
      const h =
        activity === 'notes' && person.room.kind === 'lecture' ? 0.75 : meal && !person.room ? 0.83 : 0.78
      for (const side of [-1, 1]) {
        const left = side === 1,
          key = left ? 'Left' : 'Right'
        const scribble = writing && !left ? Math.sin(t * 6.5) * 0.036 : 0
        const eat = left ? 0 : bite
        const forward = typing
          ? 0.325
          : meal
            ? left
              ? 0.322
              : 0.395
            : writing
              ? person.room?.kind === 'library'
                ? 0.408
                : 0.312
              : 0.28
        target.set(
          side * (meal && left ? 0.225 : left ? 0.157 : 0.132) + scribble - 0.009 * eat,
          h +
            (meal && !left ? 0.079 : 0.034) +
            (typing ? 0.008 * Math.sin(t * 12 + side) : 0) +
            speaking * (left ? 0.031 : 0.073) * (0.5 + 0.5 * Math.sin(t * 4)),
          forward + 0.018 * Math.cos(t * 1.4 + side) - 0.114 * eat,
        )
        const forearm = map[key + 'ForeArm'],
          hand = map[key + 'Hand']
        wristRotation.copy(palm)
        wristRotation.multiply(q.setFromAxisAngle(neckZ, 0.035 - 0.72 * eat))
        wristRotation.multiply(q.setFromAxisAngle(handTurn, side * (left ? 0.19 : 0.46) - eat * 0.93))
        if (!left && (meal || writing))
          wristRotation.multiply(q.setFromAxisAngle(neckX, writing ? -0.35 : -0.23))
        if (eat > 0.0001) {
          map.Head.updateWorldMatrix(true, false)
          // Follow the captured head motion with the end of the spoon.
          mouth.set(0.04, female ? 0.137 : 0.145, 0).applyMatrix4(map.Head.matrixWorld)
          mouth.sub(delta.copy(spoonTip).applyQuaternion(wristRotation))
          target.lerp(mouth, eat)
          target.y += 0.095 * eat * (1 - eat)
        }
        reach(map[key + 'Arm'], forearm, hand, target, side)
        hand.quaternion.setFromRotationMatrix(forearm.matrixWorld).invert().multiply(wristRotation)
        if (!left && (meal || writing)) {
          for (const digit of ['Index', 'Middle', 'Ring', 'Pinky']) {
            map[key + 'Hand' + digit + '2'].quaternion.multiply(q.setFromAxisAngle(neckZ, 0.54))
            map[key + 'Hand' + digit + '3'].quaternion.multiply(q.setFromAxisAngle(neckZ, 0.31))
          }
        }
      }
    }
    if (expressions) {
      const blinkClock = t + 0.22 * Math.sin(0.88 * t + phase)
      const blink = Math.max(0, 1 - Math.abs((blinkClock % (3.1 + 0.12 * (id % 9))) - 0.157) / 0.094)
      expressions[keys.eyeBlinkLeft] = expressions[keys.eyeBlinkRight] = blink
      expressions[keys.mouthSmileLeft] = expressions[keys.mouthSmileRight] = 0.12 + speaking * 0.26
      expressions[keys.browInnerUp] = 0.055 + 0.115 * speaking
      const syllable = 0.57 + 0.43 * Math.sin(4.3 * t + 0.9 * Math.sin(6.2 * t))
      expressions[keys.jawOpen] =
        (0.09 + 0.072 * Math.sin(t * 17) + 0.044 * Math.sin(t * 8)) *
          (activity === 'teach' ? 1 : speaking) *
          syllable +
        bite * 0.1
    }
  }
}
