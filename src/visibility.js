import * as T from 'three'

// These batches never move relative to the scene root. Flat groups of plants
// and buildings have a lot of empty space inside Three's default sphere.
export function fixedBatch(mesh, wind = 0) {
  mesh.computeBoundingBox()
  const box = mesh.boundingBox.expandByScalar(wind)
  mesh.boundingSphere = box.getBoundingSphere(new T.Sphere())
  mesh.matrixAutoUpdate = false
  mesh.intersectsFrustum = (frustum) => frustum.intersectsBox(box)
  return mesh
}

// Partition the original grid by index only. Tiles share the full-resolution
// positions, normals, UVs and tints, including vertices on their seams.
export function terrainTiles(grid, material, y) {
  const { widthSegments: nx, heightSegments: nz } = grid.parameters
  const tiles = []
  const size = 26
  const src = grid.index.array
  for (let z = 0; z < nz; z += size) {
    for (let x = 0; x < nx; x += size) {
      const width = Math.min(size, nx - x)
      const height = Math.min(size, nz - z)
      const indices = new src.constructor(width * height * 6)
      for (let row = 0; row < height; row++) {
        const start = ((z + row) * nx + x) * 6
        indices.set(src.subarray(start, start + width * 6), row * width * 6)
      }
      const geo = new T.BufferGeometry()
      for (const [name, data] of Object.entries(grid.attributes)) geo.setAttribute(name, data)
      geo.setIndex(new T.BufferAttribute(indices, 1))
      const position = grid.attributes.position
      const box = new T.Box3().setFromPoints([
        new T.Vector3().fromBufferAttribute(position, z * (nx + 1) + x),
        new T.Vector3().fromBufferAttribute(position, (z + height) * (nx + 1) + x + width),
      ])
      geo.boundingSphere = box.getBoundingSphere(new T.Sphere())
      const tile = new T.Mesh(geo, material)
      tile.position.y = y
      tile.updateMatrix()
      tile.matrixAutoUpdate = false
      tile.receiveShadow = true
      box.translate(tile.position).expandByScalar(0.001)
      tile.intersectsFrustum = (frustum) => frustum.intersectsBox(box)
      tiles.push(tile)
    }
  }
  return tiles
}

// Pack visible cells into one draw per material. Shadow and eye selections
// use separate buffers because off-screen objects can still cast shadows.
export function staticBatches(scene) {
  const views = []
  const clip = new T.Matrix4()
  const frustum = new T.Frustum()
  const reflected = new T.Frustum()
  const mirror = new T.Matrix4().makeScale(1, -1, 1)
  const local = new T.Matrix4()
  const extent = new T.Box3()

  function register(source, spacing, wind = 0) {
    if (source.count < 100 || source.material.transparent) {
      scene.add(fixedBatch(source, wind))
      return
    }
    const buckets = new Map()
    const { geometry, material, count } = source
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const base = geometry.boundingBox
    for (let i = 0; i < count; i++) {
      source.getMatrixAt(i, local)
      const e = local.elements
      const key = Math.floor(e[12] / spacing) * 2048 + Math.floor(e[14] / spacing)
      if (!buckets.has(key)) buckets.set(key, { box: new T.Box3(), ids: [] })
      const bucket = buckets.get(key)
      bucket.box.union(extent.copy(base).applyMatrix4(local))
      bucket.ids.push(i)
    }
    const cells = []
    const matrices = new Float32Array(count * 16)
    const colors = source.instanceColor && new Float32Array(count * 3)
    let start = 0
    for (const { box, ids } of buckets.values()) {
      const end = start + ids.length
      let i = start
      for (const id of ids) {
        matrices.set(source.instanceMatrix.array.subarray(id * 16, id * 16 + 16), i * 16)
        if (colors) colors.set(source.instanceColor.array.subarray(id * 3, id * 3 + 3), i * 3)
        i++
      }
      cells.push({ box: box.expandByScalar(wind + 0.001), start, end })
      start = end
    }
    function selection(mesh) {
      mesh.matrixAutoUpdate = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if (mesh.instanceColor) mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      const flags = new Uint8Array(cells.length)
      mesh.count = 0
      return (view, reflection) => {
        let changed = false
        for (let i = 0; i < cells.length; i++) {
          const b = cells[i].box
          const visible = view.intersectsBox(b) || reflection?.intersectsBox(b) ? 1 : 0
          if (flags[i] !== visible) {
            flags[i] = visible
            changed = true
          }
        }
        if (!changed) return mesh.count > 0
        let dst = 0
        for (let i = 0; i < cells.length; i++) {
          if (!flags[i]) continue
          const { start, end } = cells[i]
          mesh.instanceMatrix.array.set(matrices.subarray(16 * start, 16 * end), 16 * dst)
          if (mesh.instanceColor) mesh.instanceColor.array.set(colors.subarray(3 * start, 3 * end), 3 * dst)
          dst += end - start
        }
        mesh.count = dst
        if (dst) {
          for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
            if (!attribute) continue
            attribute.clearUpdateRanges()
            attribute.addUpdateRange(0, dst * attribute.itemSize)
            attribute.needsUpdate = true
          }
        }
        return dst > 0
      }
    }
    if (source.castShadow) {
      const shadow = new T.InstancedMesh(geometry, material, count)
      shadow.castShadow = true
      shadow.layers.set(1)
      shadow.intersectsFrustum = selection(shadow)
      scene.add(shadow)
      source.castShadow = false
    }
    source.frustumCulled = false
    scene.add(source)
    views.push({ source, select: selection(source) })
  }
  function update(camera, waterHeight) {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip)
    if (waterHeight !== undefined) {
      // The reflection has the same side planes mirrored across the pond.
      mirror.elements[13] = 2 * waterHeight
      reflected.setFromProjectionMatrix(clip.multiply(mirror))
    }
    for (const { source, select } of views)
      source.visible = select(frustum, waterHeight === undefined ? null : reflected)
  }
  return { register, update }
}
