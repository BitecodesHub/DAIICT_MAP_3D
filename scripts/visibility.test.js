import test from 'node:test'
import assert from 'node:assert/strict'
import { boundary, inside } from '../src/ground.js'
import { outlets } from '../src/food.js'
import { wallOcclusion } from '../src/occlusion.js'
import { staticBatches } from '../src/visibility.js'
import * as T from 'three'

test('Indexed boundary preserves parity at vertices, band seams and grid points', () => {
  const copy = boundary.map((p) => [...p])
  const check = (x, z) => assert.equal(inside([x, z], boundary), inside([x, z], copy))
  for (const [x, z] of boundary) for (const offset of [-1e-7, 0, 1e-7]) check(x, z + offset)
  for (let x = -400; x <= 50; x += 4) for (let z = -320; z <= 370; z += 4) check(x, z)
})
test('Opaque wall culling preserves queues, elevated views and passage sightlines', () => {
  const walls = wallOcclusion()
  for (const shop of outlets) {
    const [x, z] = shop.arrival
    walls.prepare({ x, z, y: 1.64 }, 75)
    assert.equal(walls.hidden({ ...shop, y: 0.1 }, 1.26), false)
  }
  const diner = { x: -292, y: 0.03, z: 16 }
  walls.prepare({ x: -264.51, y: 2.5, z: -2.21 }, 60)
  assert.ok(walls.hidden(diner, 1.26))
  assert.ok(!walls.hidden({ ...diner, y: 7 }, 1.26))
  walls.prepare({ x: -264.51, y: 8, z: -2.21 }, 60)
  assert.ok(!walls.hidden(diner, 1.26))
  walls.prepare({ x: -109.75, y: 1.64, z: -50 }, 75)
  assert.ok(!walls.hidden({ x: -109.75, y: 0.03, z: -28 }, 1.26))
})

test('Cached frustum rejection matches direct tests while panning and reflecting', () => {
  const scene = new T.Scene()
  const batches = staticBatches(scene)
  const geom = new T.BoxGeometry()
  geom.computeBoundingBox()
  const mesh = new T.InstancedMesh(geom, new T.MeshBasicMaterial(), 120)
  const boxes = []
  for (let i = 0; i < mesh.count; i++) {
    const m = new T.Matrix4().makeTranslation(
      (i % 12) * 3 - 16,
      (i % 5) * 3 - 2,
      Math.floor(i / 12) * 3 - 14,
    )
    mesh.setMatrixAt(i, m)
    boxes.push(geom.boundingBox.clone().applyMatrix4(m).expandByScalar(0.001))
  }
  batches.register(mesh, 2)
  const cam = new T.PerspectiveCamera(53, 0.54, 0.12, 100)
  cam.position.set(0, 2, 1)
  for (let i = 0; i < 95; i++) {
    cam.rotation.set(-0.3, i * 0.113, 0, 'YXZ')
    cam.updateMatrixWorld()
    const clip = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)
    const eye = new T.Frustum().setFromProjectionMatrix(clip)
    const mirror = new T.Frustum().setFromProjectionMatrix(
      clip.multiply(new T.Matrix4().makeScale(1, -1, 1)),
    )
    batches.update(cam, i % 2 ? 0 : undefined)
    assert.equal(
      mesh.count,
      boxes.filter((b) => eye.intersectsBox(b) || (i % 2 && mirror.intersectsBox(b))).length,
    )
  }
})
