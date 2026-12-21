import { underRoof } from './food.js'
import { nearRoad, nearestDoor } from './ground.js'
import canopy from './canopy.json'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { atmosphere, addRelief, surfaceImage } from './materials.js'

// Each card is a transparent spray of small leaves. Tilted layers keep the crown
// full from above as well as below, with additional fine branches near the camera.
export function grove(scene) {
  let seed = 825
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const types = [[], [], [], []],
    bushes = [],
    trunks = [],
    stems = [],
    palms = [],
    flowers = []
  // The survey records 909 neem and 560 Indian laburnum, followed by
  // smaller groups including gulmohar, karanj and palms. Assign botanical
  // forms by observed proportions, never infer a species from the height raster.
  const month = new Date(Date.now() + 19800000).getUTCMonth() + 1
  for (const [x, z, h, w] of canopy) {
    if (Math.abs(x + 334) < 12 && Math.abs(z + 114) < 7) continue
    if ((Math.abs(x + 291) < 8.65 && z > 9 && z < 22) || nearRoad([x, z], 0.08) || nearestDoor([x, z]))
      continue
    const roll = rand(),
      rotation = rand() * Math.PI * 2
    if (roll < 0.012 && h > 6) {
      palms.push([x, z, 1, h / 9, rotation, rand()])
    } else {
      const type =
        roll < 0.22 ? 0 : roll < 0.38 ? 1 : roll < 0.51 ? 2 : roll < 0.7 ? 3 : Math.floor(rand() * 4)
      const diameter = [8.9, 6.4, 9.4, 8.7][type]
      const height = [9.2, 11, 8.45, 9.6][type]
      // Broader, interlocking crowns behind the gate in the front elevation.
      const entrance = x > -20 && x < -4 && Math.abs(z) < 18
      // Keep the surveyed position and top. Raise the crown base beside
      // the shade roofs and extend only the main stem to the ground.
      const lift = h >= 6 && underRoof(x, z, w * 0.34) ? 4.32 : 0
      if (lift) stems.push([x, z, w / diameter, lift + 0.25, rotation])
      types[type].push([
        x,
        z,
        (w / diameter) * (entrance ? 1.37 : 1),
        ((h - lift) / height) * (entrance ? 1.19 : 1),
        rotation,
        rand(),
        lift - 0.13,
      ])
      // Peak flowering months for laburnum, gulmohar, senna and orchid tree.
      const color =
        roll > 0.22 && roll < 0.325 && month >= 3 && month <= 6
          ? 0xffd33f
          : roll > 0.38 && roll < 0.43 && month >= 4 && month <= 7
            ? 0xf35327
            : roll > 0.51 && roll < 0.59 && month >= 9
              ? 0xf4cc43
              : roll > 0.7 && roll < 0.722 && (month >= 9 || month <= 2)
                ? 0xd97ac4
                : null
      if (color) flowers.push({ x, z, w, h: h - lift, lift, rotation, color })
    }
    trunks.push([x, z, Math.min(1.52, 0.58 + w * 0.062)])
  }
  function bush(x, y, z, size) {
    if (Math.abs(x + 291) < 8.9 && z > 8 && z < 22.5) return
    bushes.push([x, z, size, size, rand() * 6.28, rand(), y])
  }
  const bark = surfaceImage('/surfaces/bark_brown_02.webp')
  bark.colorSpace = T.SRGBColorSpace
  bark.wrapS = bark.wrapT = T.RepeatWrapping
  const wood = addRelief(new T.MeshPhongMaterial({ map: bark, specular: 0x0b0b0b }), 'bark_brown_02')
  function leaves(species) {
    const map = surfaceImage('/surfaces/' + species + '.png')
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 2
    const mat = new T.MeshLambertMaterial({
      map,
      alphaTest: 0.35,
      side: T.DoubleSide,
      vertexColors: true,
    })
    mat.onBeforeCompile = (s) => {
      s.uniforms.windTime = atmosphere.clock
      s.vertexShader =
        'uniform float windTime;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float wind=windTime*1.5+instanceMatrix[3].x*.7+instanceMatrix[3].z*.36;
        transformed.xz+=uv.y*uv.y*vec2(sin(wind+position.y),cos(wind*1.7+position.z))*.062;
      `,
        )
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `
        #include <normal_fragment_begin>
        normal*=faceDirection;
      `,
      )
    }
    return mat
  }
  const ash = leaves('ash'),
    oak = leaves('oak')
  const v = (...xyz) => new T.Vector3(...xyz)
  function branch(start, end, width) {
    const delta = end.clone().sub(start)
    const g = new T.CylinderGeometry(width * 0.54, width, delta.length(), 6, 1, true)
    const m = start.clone().lerp(end, 0.5)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), delta.normalize()))
    g.translate(m.x, m.y, m.z)
    return g
  }
  function crown(type, shrub, detail) {
    const slim = type === 1,
      spreading = type === 2
    const parts = []
    const count = shrub ? 19 : detail ? 60 : 19
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996
      const y = rand() * 2 - 1
      let r = Math.sqrt(1 - y * y) * (0.58 + 0.42 * rand())
      const w = shrub ? 0.86 : detail ? 1.75 : 4.12
      const card = new T.PlaneGeometry(w, w)
      const h = shrub ? 0 : slim ? 6.15 : spreading ? 5.31 : 5.55
      r *= shrub ? 0.38 : slim ? 1.48 : spreading ? 3.34 : 2.7
      const normal = v(Math.cos(a) * 0.62, 0.85 + y * 0.46, Math.sin(a) * 0.62).normalize()
      card.rotateX((rand() - 0.65) * 1.95)
      card.rotateY(-a + rand() * 1.9)
      card.translate(
        Math.cos(a) * r,
        h + y * (shrub ? 0.27 : slim ? 3 : spreading ? 1.1 : 1.65),
        Math.sin(a) * r,
      )
      const colors = []
      for (let j = 0; j < 4; j++) {
        card.attributes.normal.setXYZ(j, ...normal.toArray())
        const light = (0.88 + 0.4 * y + rand() * 0.34) * (j > 1 ? 0.8 : 1.18)
        colors.push(light, light, light)
      }
      card.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      parts.push(card)
    }
    return mergeGeometries(parts)
  }
  function fill(mesh, items, foliage) {
    const o = new T.Object3D()
    const tint = new T.Color()
    items.forEach(([x, z, w, h, a, n, y], i) => {
      o.position.set(x, y ?? -0.13, z)
      o.scale.set(w, h, w)
      o.rotation.y = a
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      if (foliage) mesh.setColorAt(i, tint.setRGB(0.65 + n * 0.84, 0.83 + n * 0.48, 0.77 + n * 0.27))
    })
    mesh.count = items.length
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.boundingSphere = null
  }
  function palmCrown() {
    const parts = []
    for (let i = 0; i < 15; i++) {
      const theta = 2.4 * i
      for (let j = -4; j <= 4; j++) {
        const g = new T.PlaneGeometry(0.27, 2.15, 1, 4)
        g.translate(0, 1.06, 0)
        for (let k = 0; k < g.attributes.position.count; k++) {
          const t = g.attributes.position.getY(k) / 2.15
          g.attributes.position.setX(k, g.attributes.position.getX(k) * Math.sin(t * 2.7))
          g.attributes.position.setZ(k, -0.95 * t * t)
        }
        g.rotateZ(j * 0.139)
        g.rotateX(0.91 + (1.37 * i) / 15)
        g.rotateY(theta)
        g.translate(0, 7.74, 0)
        g.computeVertexNormals()
        parts.push(g)
      }
    }
    return mergeGeometries(parts)
  }
  function plant(geometry, mat, items) {
    const mesh = new T.InstancedMesh(geometry, mat, items.length)
    mesh.castShadow = mesh.receiveShadow = true
    fill(mesh, items, mat !== wood)
    scene.add(mesh)
    return mesh
  }
  function stand(geometry, mat, items) {
    // Keep distant sectors out of a walking camera's draw list.
    const sectors = new Map()
    for (const item of items) {
      const key = Math.floor(item[0] / 112) * 20 + Math.floor(item[1] / 112)
      if (!sectors.has(key)) sectors.set(key, [])
      sectors.get(key).push(item)
    }
    for (const sector of sectors.values()) plant(geometry, mat, sector)
  }
  function finish() {
    stand(branch(v(0, 0, 0), v(0, 7.82, 0), 0.205), wood, palms)
    stand(palmCrown(), new T.MeshLambertMaterial({ color: 0x738d54, side: T.DoubleSide }), palms)
    let petals, blossoms
    if (flowers.length) {
      petals = new T.InstancedMesh(
        new T.IcosahedronGeometry(1, 0),
        new T.MeshLambertMaterial(),
        flowers.length * 27,
      )
      const obj = new T.Object3D()
      let index = 0
      for (const { x, z, w, h, lift, rotation, color } of flowers) {
        for (let j = 0; j < 27; j++) {
          const a = rotation + j * 2.4,
            e = rand() * 1.63 - 0.48,
            r = w * (0.28 + 0.11 * rand()) * Math.cos(e)
          obj.position.set(
            x + r * Math.cos(a),
            lift + h * (0.631 + 0.26 * Math.sin(e)),
            z + r * Math.sin(a),
          )
          const size = 0.067 + 0.108 * rand()
          obj.scale.set(size, size * 1.57, size)
          obj.rotation.set(a, e, rotation)
          obj.updateMatrix()
          petals.setMatrixAt(index, obj.matrix)
          petals.setColorAt(index++, new T.Color(color).multiplyScalar(0.78 + rand() * 0.34))
        }
      }
      blossoms = {
        matrices: petals.instanceMatrix.array.slice(),
        colors: petals.instanceColor.array.slice(),
      }
      petals.frustumCulled = false
      scene.add(petals)
    }
    stand(new T.CylinderGeometry(0.253, 0.32, 1, 9, 1, true).translate(0, 0.5, 0), wood, stems)
    const detailMeshes = []
    for (const [i, items] of types.entries()) {
      const trunk = [branch(v(0, 0, 0), v(0.14 + i * 0.04, 3.6, -0.09), 0.255)]
      for (let b = 0; b < 6; b++) {
        const a = b * 2.4,
          w = i === 1 ? 1.35 : i === 2 ? 2.85 : 2.23
        trunk.push(
          branch(
            v(0.11, 2.35 + 0.22 * b, -0.07),
            v(Math.cos(a) * w, 4.6 + 0.34 * b, Math.sin(a) * w),
            0.124,
          ),
        )
      }
      stand(mergeGeometries(trunk), wood, items)
      const leaf = i === 0 || i === 2 ? ash : oak
      stand(crown(i, false, false), leaf, items)
      const detail = plant(crown(i, false, true), leaf, items)
      detail.castShadow = false
      detailMeshes.push(detail)
    }
    plant(crown(false, true, false), ash, bushes)
    let last = v(0, 1e3, 0),
      quality
    return (camera) => {
      if (quality === atmosphere.quality.value && last.distanceToSquared(camera.position) < 25) return
      quality = atmosphere.quality.value
      last.copy(camera.position)
      if (petals) {
        let offset = 0
        const r = [60, 96, 146][quality]
        for (const [i, { x, z }] of flowers.entries()) {
          if ((last.x - x) ** 2 + (last.z - z) ** 2 > r * r) continue
          for (const [buffer, source, n] of [
            [petals.instanceMatrix, blossoms.matrices, 16],
            [petals.instanceColor, blossoms.colors, 3],
          ]) {
            buffer.array.set(source.subarray(i * 27 * n, (i + 1) * 27 * n), offset * n)
          }
          offset += 27
        }
        petals.count = offset
        petals.instanceMatrix.needsUpdate = petals.instanceColor.needsUpdate = true
      }
      types.forEach((items, i) =>
        fill(
          detailMeshes[i],
          items.filter(
            ([x, z]) => (x - last.x) ** 2 + (z - last.z) ** 2 + last.y ** 2 < [480, 1200, 2400][quality],
          ),
          true,
        ),
      )
    }
  }
  return { bush, finish, trunks }
}
