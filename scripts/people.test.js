import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import * as T from 'three'
import { animator, decodeMotion, spoonTip } from '../src/motion.js'
import { paths, edges } from '../src/ground.js'
import { terraceBlocked } from '../src/food.js'
import { walkingRoute } from '../src/pedestrians.js'

const directory = new URL('../public/people/', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('motion.json', directory)))
const bank = decodeMotion(manifest, readFileSync(new URL('motion.bin', directory)).buffer)
const files = readdirSync(directory).filter((f) => f.endsWith('.glb'))
// Read glTF skeletons without a renderer. Textures and compressed geometry
// are exercised in the browser walkthrough.
function skeleton(file) {
  const bytes = readFileSync(new URL(file, directory))
  const { nodes, meshes } = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  const rig = new T.Group()
  const joints = nodes.map((n) => {
    const bone = new T.Bone()
    bone.name = n.name
    if (n.translation) bone.position.fromArray(n.translation)
    if (n.rotation) bone.quaternion.fromArray(n.rotation)
    if (n.name === 'Body') {
      const names = meshes[n.mesh].extras.targetNames
      bone.morphTargetDictionary = Object.fromEntries(names.map((key, i) => [key, i]))
      bone.morphTargetInfluences = names.map(() => 0)
    }
    return bone
  })
  nodes.forEach(({ children = [] }, i) => children.forEach((j) => joints[i].add(joints[j])))
  rig.add(joints.find((n) => n.name === 'Rig'))
  return rig
}

test('All character rigs support the shared joint and face tracks', () => {
  assert.equal(files.length, 14)
  for (const file of files) {
    const rig = skeleton(file)
    for (const name of bank.bones) assert.ok(rig.getObjectByName('mixamorig:' + name), file + ' ' + name)
    const face = rig.getObjectByName('Body').morphTargetDictionary
    for (const key of [
      'eyeBlinkLeft',
      'eyeBlinkRight',
      'mouthSmileLeft',
      'mouthSmileRight',
      'jawOpen',
      'browInnerUp',
    ])
      assert.ok(Number.isInteger(face[key]), file + ' ' + key)
  }
})

test('Standing and seated motion stays anchored and the eating hand lifts', () => {
  for (const female of [false, true]) {
    const rig = skeleton(female ? 'priya.glb' : 'carlos.glb')
    for (const activity of ['walk', 'meal', 'office', 'notes', 'lab', 'teach']) {
      const seated = !['walk', 'teach'].includes(activity)
      const person = {
        id: 4,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        seated,
        female,
        phase: 0,
        activity,
        room: { kind: 'lecture' },
        moving: activity === 'walk',
      }
      const pose = animator(rig, person, bank)
      const wrist = [],
        v = new T.Vector3()
      for (let i = 0; i < 110; i++) {
        person.stride = i / 18
        pose(i / 15, 1 / 15, 4, [0, -4, 1.6])
        rig.updateMatrixWorld()
        const hips = rig.getObjectByName('mixamorig:Hips').position
        assert.ok(Math.abs(hips.z) < 0.11 && Math.abs(hips.x) < 0.11, activity)
        assert.ok(seated ? hips.y > 0.53 && hips.y < 0.65 : hips.y > 0.81 && hips.y < 1, activity)
        const y = rig.getObjectByName('mixamorig:RightHand').getWorldPosition(v).y
        assert.ok(Number.isFinite(y), activity)
        wrist.push(y)
      }
      if (activity === 'meal') assert.ok(Math.max(...wrist) - Math.min(...wrist) > 0.18)
    }
  }
})

test('Pedestrians clear both bench rows even at the edge of their lane', () => {
  for (const path of paths) {
    if (path.link || path.road) continue
    edges(walkingRoute(path.pts), ([x, z], [a, b], length, yaw) => {
      for (let d = 0; d < length; d += 0.1) {
        for (const offset of [-0.29, 0, 0.29]) {
          const u = x + ((a - x) * d) / length + Math.sin(yaw) * offset
          const v = z + ((b - z) * d) / length + Math.cos(yaw) * offset
          assert.ok(!terraceBlocked(u, v), 'Blocked at ' + [u, v])
        }
      }
    })
  }
})

test('Spoon follows the mouth during a bite, including while the diner looks up', () => {
  for (const female of [true, false]) {
    const rig = skeleton(female ? 'priya.glb' : 'carlos.glb')
    const p = { id: 4, x: 0, y: 0, z: 0, yaw: 0, seated: true, female, phase: 0, activity: 'meal' }
    const pose = animator(rig, p, bank)
    const moment = Math.PI / (1.32 * (0.88 + 4 * 0.023))
    pose(moment, 1, 1.6, [0.12, -1.6, 1.27])
    rig.updateMatrixWorld()
    const spoon = spoonTip.clone().applyMatrix4(rig.getObjectByName('mixamorig:RightHand').matrixWorld)
    const lip = new T.Vector3(0.04, female ? 0.137 : 0.145, 0).applyMatrix4(
      rig.getObjectByName('mixamorig:Head').matrixWorld,
    )
    assert.ok(spoon.distanceTo(lip) < 0.035, 'Utensil gap in metres ' + spoon.distanceTo(lip))
  }
})

import { traffic } from '../src/pedestrians.js'
import { blocked } from '../src/ground.js'
import { assignModels } from '../src/humans.js'
import { identity } from '../src/people.js'
import { sculptFace } from '../src/portraits.js'

test('Every packed rig has rest coordinates and independent portrait controls', () => {
  for (const file of files) {
    const data = readFileSync(new URL(file, directory))
    const { nodes, meshes } = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)))
    const mesh = meshes[nodes.find((n) => n.name === 'Body').mesh]
    assert.ok(Number.isInteger(mesh.primitives[0].attributes._PORTRAIT))
    const body = skeleton(file).getObjectByName('Body')
    const faces = new Set()
    for (let i = 0; i < 128; i++) {
      sculptFace(body, i * 32 + 200000)
      const weights = body.morphTargetInfluences.slice(6)
      assert.equal(weights.length, 8)
      assert.ok(weights.every((x) => Number.isFinite(x) && Math.abs(x) <= 1))
      faces.add(weights.join())
    }
    assert.equal(faces.size, 128)
  }
  const row = Array.from({ length: 25 }, (_, i) => ({
    ...identity(600000 + i * 32, 'notes', false, true),
    x: i * 0.8,
    z: 0,
  }))
  const models = assignModels(row)
  assert.deepEqual(models, assignModels(row))
  for (let j = 1; j < row.length; j++) assert.notEqual(models.get(row[j]), models.get(row[j - 1]))
})

test('Feet clear the floor through seated, walking, running and lecture cycles', () => {
  for (const female of [false, true]) {
    const rig = skeleton(female ? 'priya.glb' : 'carlos.glb')
    for (const activity of ['walk', 'notes', 'office', 'teach', 'idle', 'run', 'meal']) {
      const p = {
        ...identity(5, activity, false, female),
        seated: ['notes', 'office', 'meal'].includes(activity),
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        moving: activity === 'walk',
        run: activity === 'run' ? 1 : 0,
        room: { kind: 'lecture' },
      }
      const pose = animator(rig, p, bank)
      for (let i = 0; i < 140; i++) {
        p.stride = i / 18
        pose(i / 30, 0.1, 5, [0, 0, 0])
        rig.updateMatrixWorld()
        for (const side of ['Left', 'Right'])
          for (const [joint, y] of [
            ['Foot', 0.102],
            ['ToeBase', 0.008],
          ]) {
            const height = rig.getObjectByName('mixamorig:' + side + joint).matrixWorld.elements[13]
            assert.ok(height >= y - 1e-5, [female, activity, side, joint, height].join(' '))
          }
      }
    }
  }
})

test('Campus walkers yield at crossings and clear tables and mapped solids', () => {
  const occupied = (x, z) => blocked([x, z]) || terraceBlocked(x, z)
  const { people, step } = traffic(occupied)
  for (let frame = 0; frame < 800; frame++) {
    step(0.08, [20, 0])
    for (let i = 0; i < people.length; i++) {
      const p = people[i]
      assert.ok(!p.absent)
      if (!p.seated) assert.ok(!occupied(p.x, p.z))
      for (let j = 0; j < i; j++) {
        const q = people[j]
        if (Math.abs(q.x - p.x) < 0.77) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) >= 0.77)
      }
    }
  }
  assert.ok(people.every((p) => p.stride === undefined || p.stride > 1))
})
