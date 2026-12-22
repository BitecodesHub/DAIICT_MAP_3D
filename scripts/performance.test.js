import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { nearRoad, paths } from '../src/ground.js'
import { staticBatches, terrainTiles } from '../src/visibility.js'
import { packMotion } from './media.mjs'
import { decodeMotion } from '../src/motion.js'

test('Road index preserves exact segment distances including cell edges and wide margins', () => {
  function fullScan(x, z, margin) {
    for (const { pts, road } of paths) {
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = pts[i - 1],
          [c, d] = pts[i]
        const u = c - a,
          v = d - b
        const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
        if ((a + t * u - x) ** 2 + (b + t * v - z) ** 2 < ((road ? 3.4 : 1.2) + margin) ** 2) return true
      }
    }
    return false
  }
  for (let x = -384; x <= 32; x += 16)
    for (let z = -320; z <= 320; z += 16)
      for (const margin of [0.08, 1, 3]) assert.equal(nearRoad([x, z], margin), fullScan(x, z, margin))
})

test('Terrain tile seams share original vertices and every triangle appears once', () => {
  const grid = new T.PlaneGeometry(600, 450, 61, 35).rotateX(-Math.PI / 2)
  const tiles = terrainTiles(grid, new T.MeshBasicMaterial(), -0.09)
  const originals = new Set()
  for (let i = 0; i < grid.index.count; i += 3) originals.add(grid.index.array.slice(i, i + 3).join())
  for (const tile of tiles) {
    assert.equal(tile.geometry.attributes.position, grid.attributes.position)
    const data = tile.geometry.index.array
    for (let i = 0; i < data.length; i += 3) assert.ok(originals.delete(data.slice(i, i + 3).join()))
  }
  assert.equal(originals.size, 0)
})

test('Camera, pond reflection and sunlight keep independent visibility and instance colors', () => {
  const scene = new T.Scene()
  const batches = staticBatches(scene)
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 120)
  mesh.castShadow = true
  for (let i = 0; i < 120; i++) {
    mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(i < 60 ? -1 : 1, i < 60 ? 10 : -10, -20))
    mesh.setColorAt(i, new T.Color(i < 60 ? 'red' : 'blue'))
  }
  batches.register(mesh, 10)
  const camera = new T.OrthographicCamera(-3, 3, 3, -3, 1, 60)
  camera.position.y = 10
  camera.updateMatrixWorld()
  batches.update(camera)
  assert.equal(mesh.count, 60)
  camera.position.x = 50
  camera.updateMatrixWorld()
  batches.update(camera)
  assert.equal(mesh.visible, false)
  const shadow = scene.children.find((m) => m.castShadow)
  assert.ok(!shadow.layers.test(camera.layers))
  const lightView = new T.Frustum().setFromProjectionMatrix(
    camera.projectionMatrix.clone().multiply(new T.Matrix4().makeTranslation(0, 10, 0)),
  )
  assert.ok(shadow.intersectsFrustum(lightView))
  assert.equal(shadow.count, 60)
  assert.equal(shadow.instanceMatrix.array[13], -10)
  camera.position.set(0, 10, 0)
  camera.updateMatrixWorld()
  batches.update(camera, 0)
  assert.equal(mesh.visible, true)
  assert.equal(mesh.count, 120)
  assert.equal(mesh.instanceColor.getX(0), 1)
  assert.equal(mesh.instanceColor.getZ(119), 1)
})

test('Animation compression round-trips signed extremes and resets at clip boundaries', () => {
  const manifest = { bones: ['Hips'], clips: { mWalk: [3, 15], mRun: [4, 30] } }
  const raw = Buffer.alloc(7 * 7 * 2)
  for (let i = 0; i < 49; i++) raw.writeInt16LE([32767, -32768, -1, 0, 999][i % 5], 2 * i)
  const packed = packMotion(manifest, raw)
  assert.deepEqual(
    decodeMotion({ ...manifest, encoding: 'delta2' }, packed.buffer),
    decodeMotion(manifest, raw.buffer),
  )
  assert.throws(() => decodeMotion({ ...manifest, encoding: 'delta2' }, packed.buffer.slice(2)), /Incomplete/)
})
