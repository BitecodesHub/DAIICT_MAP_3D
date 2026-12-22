import * as T from 'three'
import { Water } from 'three/addons/objects/Water.js'
import { atmosphere } from './materials.js'
import { center } from './ground.js'

export function pondSurface(scene, pond) {
  const [x, z] = center(pond.pts)
  const shape = new T.Shape(pond.pts.map(([a, b]) => new T.Vector2(a - x, z - b)))
  const water = new Water(new T.ShapeGeometry(shape), {
    textureWidth: 512,
    textureHeight: 512,
    distortionScale: 0.85,
    waterColor: 0x286454,
    sunColor: 0x89826a,
    fog: true,
  })
  water.position.set(x, 0.009, z)
  water.rotation.x = -Math.PI / 2
  scene.add(water)
  const mat = water.material
  mat.fragmentShader = mat.fragmentShader
    .replace(
      'vec4 noise = getNoise( worldPosition.xz * size );',
      `
      vec2 p=worldPosition.xz;
      float a=sin(dot(p,vec2(8.,5.))+time*1.7)+.55*cos(dot(p,vec2(-23.,7.))+time*2.1);
      float b=sin(dot(p,vec2(6.,-18.))-time*2.2+.85*a)+cos(p.x*34.+time*3.);
      vec4 noise=vec4(.024*a,.029*b,1.,1.);`,
    )
    .replace('float rf0 = 0.02;', 'float rf0 = 0.18;')
  // The reflection normally renders the entire campus a second time per frame.
  const reflect = water.onBeforeRender
  let last = -Infinity
  const eye = new T.Vector3(),
    direction = new T.Quaternion()
  water.onBeforeRender = function (renderer, scene, camera, ...args) {
    const now = atmosphere.clock.value
    if (
      now - last < [0.12, 0.065, 0.033][atmosphere.quality.value] &&
      camera.position.distanceToSquared(eye) < 0.04 &&
      camera.quaternion.angleTo(direction) < 0.05
    )
      return
    last = now
    eye.copy(camera.position)
    direction.copy(camera.quaternion)
    reflect.call(this, renderer, scene, camera, ...args)
  }
  mat.uniforms.time = atmosphere.clock
  mat.uniforms.sunDirection = atmosphere.sun
  return (camera) => {
    water.visible = camera.position.distanceToSquared(water.position) < 65 ** 2
    const light = 1 - 0.88 * atmosphere.dark.value
    mat.uniforms.sunColor.value.set(0x89826a).multiplyScalar(light)
    mat.uniforms.waterColor.value.set(0x266350).multiplyScalar(light)
    if (water.visible) return water.position.y
  }
}
