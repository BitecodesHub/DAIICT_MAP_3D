import previews from './first-frame.json' with { type: 'json' }
import { media } from './media.js'
import { terrace, huts, courtPosts, at, outlets } from './food.js'
import * as T from 'three'

// Retry transient image errors without replacing the texture object already
// bound to materials. A persistent failure stays recoverable during a visit.
const images = new T.ImageLoader()
const missing = new Map()
function showFailures() {
  const notice = document.querySelector('#assetNotice')
  if (!notice) return
  notice.hidden = missing.size === 0
  notice.onclick = () => {
    notice.hidden = true
    for (const retry of [...missing.values()]) retry()
  }
}
// The first frame uses embedded mips while the playable rig is in flight.
// Start network textures in order of visibility at the gate. Limit simultaneous
// decodes so mobile GPUs are not hit by a burst of large uploads in one frame.
const queue = []
let active = 0,
  started = false
const priority = [
  'gate-reference.webp',
  'asphalt_02.webp',
  'grass_ground.webp',
  'ash.png',
  'oak.png',
  'rectangular_paving.webp',
]
function pump() {
  while (started && active < 3 && queue.length) {
    active++
    queue.shift().attempt()
  }
}
function complete() {
  active--
  pump()
}
export function streamSurfaces() {
  started = true
  queue.sort((a, b) => a.rank - b.rank)
  pump()
}
// Decode from compressed bytes asynchronously. An HTMLImageElement can
// still synchronously decode inside texSubImage2D even after its load event.
// ImageBitmap ignores WebGL flipY, so apply orientation at decode time.
async function decodeSurface(url) {
  if (typeof createImageBitmap !== 'function') return images.loadAsync(url)
  const response = await fetch(url)
  if (!response.ok) throw Error('Could not load ' + url)
  const blob = await response.blob()
  try {
    return await createImageBitmap(blob, {
      imageOrientation: 'flipY',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    })
  } catch {
    // Retain the same bytes for browsers missing a bitmap format or option.
    const local = URL.createObjectURL(blob)
    try {
      return await images.loadAsync(local)
    } finally {
      URL.revokeObjectURL(local)
    }
  }
}
export function surfaceImage(url) {
  const map = new T.Texture()
  const key = url.split('/').pop()
  if (previews[key]) {
    images.load(previews[key], (image) => {
      if (map.image) return
      map.image = image
      map.needsUpdate = true
    })
  }
  function enqueue(retry = true) {
    const rank = priority.indexOf(key)
    queue.push({ rank: rank < 0 ? priority.length : rank, attempt: () => attempt(retry) })
    pump()
  }
  async function attempt(retry) {
    try {
      const image = await decodeSurface(url)
      if (map.image) map.dispose()
      map.image = image
      map.needsUpdate = true
      if (missing.delete(map)) showFailures()
    } catch {
      if (retry) setTimeout(() => enqueue(false), 650)
      else {
        missing.set(map, enqueue)
        showFailures()
      }
    } finally {
      complete()
    }
  }
  enqueue()
  return map
}
let landscape
export function windowView() {
  if (!landscape) {
    landscape = surfaceImage(media + '/surfaces/garden.webp')
    landscape.colorSpace = T.SRGBColorSpace
    landscape.mapping = T.EquirectangularReflectionMapping
  }
  return landscape
}
const textures = new Map()
export function texture(key) {
  if (!textures.has(key)) {
    const map = surfaceImage(media + '/surfaces/' + key + '.webp')
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    map.userData.shared = true
    textures.set(key, map)
  }
  return textures.get(key)
}
const relief = {
  grey_plaster_02: 0.44,
  rectangular_paving: 0.83,
  brick_wall_001: 0.92,
  asphalt_02: 0.62,
  grass_ground: 0.64,
  bark_brown_02: 0.85,
}
// Keep the shader variant stable while Auto raises detail. Toggling
// USE_NORMALMAP on every campus material used to block a frame on compilation.
const neutral = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1)
neutral.needsUpdate = true
const textured = []
export function addRelief(mat, name) {
  if (relief[name]) {
    mat.normalMap = neutral
    mat.normalScale.setScalar(0)
    textured.push({ mat, name })
  }
  return mat
}
export function materialDetail(enabled) {
  for (const { mat, name } of textured) {
    mat.normalScale.setScalar(enabled ? relief[name] : 0)
    mat.normalMap = enabled ? texture(name + '_nor_gl') : neutral
  }
}
export function contactShadows(trunks, buildings, lamps) {
  // Bake local occlusion into a small world-space mask shared by every ground finish.
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 2048
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.scale(3, 3)
  ctx.translate(400, 330)
  function fade(x, z, r, a) {
    const fill = ctx.createRadialGradient(x, z, 0, x, z, r)
    fill.addColorStop(0, 'rgba(0,0,0,' + a + ')')
    fill.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = fill
    ctx.fillRect(x - r, z - r, r * 2, r * 2)
  }
  for (const [x, z, size] of trunks) {
    fade(x, z, 5 * size, 0.41)
    fade(x, z, 1.5 * size, 0.64)
  }
  // Ground contact beneath the frames, concrete post bases and serving ledge.
  for (const [x, z, yaw = 0] of [...terrace, ...huts]) {
    fade(x, z, 1.86, 0.43)
    for (const side of [-1, 1]) fade(...at({ x, z, yaw }, side * 0.9, 0), 0.82, 0.35)
  }
  for (const [x, z] of courtPosts) fade(x, z, 0.62, 0.56)
  for (const site of outlets)
    for (let u = -site.width / 2; u < site.width / 2; u += 0.55) fade(...at(site, u, 1.26), 0.97, 0.29)
  for (const [x, z] of lamps) fade(x, z, 0.86, 0.64)
  for (const { pts } of buildings) {
    ctx.beginPath()
    for (const [x, z] of pts) ctx.lineTo(x, z)
    for (const w of [1, 3, 5, 9]) {
      ctx.strokeStyle = 'rgba(0,0,0,.16)'
      ctx.lineWidth = w
      ctx.stroke()
    }
  }
  for (const s of [1, -1]) {
    for (let j = 0; j < 5; j++) fade(2.7, s * (7 + j * 1.8), 0.65, 0.66)
    for (let z = 6; z <= 19; z++) fade(1.3, z * s, 2.3, 0.31)
    for (let j = 0; j < 9; j++) fade(3.7 + j * 3.1, s * 13.1, 1.4, 0.53)
  }
  atmosphere.mask.value = new T.CanvasTexture(c)
  atmosphere.mask.value.flipY = false
}

export const atmosphere = {
  player: { value: new T.Vector2(1e4, 1e4) },
  mask: { value: null },
  dark: { value: 0 },
  sun: { value: new T.Vector3() },
  clock: { value: 0 },
  quality: { value: 2 },
  panorama: { value: null },
  ready: { value: 0 },
}
export function skyDome(scene, ready) {
  const uniforms = { ...atmosphere, horizon: { value: scene.fog.color } }
  function loadSky(retry = true) {
    decodeSurface(media + '/surfaces/sky.webp').then(
      (image) => {
        const texture = new T.Texture(image)
        texture.needsUpdate = true
        texture.wrapS = T.RepeatWrapping
        texture.magFilter = T.LinearFilter
        atmosphere.panorama.value = texture
        atmosphere.ready.value = 1
        if (missing.delete(loadSky)) showFailures()
      },
      () => {
        if (retry) return setTimeout(() => loadSky(false), 650)
        missing.set(loadSky, loadSky)
        showFailures()
      },
    )
  }
  // Give the playable avatar and motion data priority over the large HDR.
  // The procedural sky remains available until the environment map loads.
  ready.then(
    () => loadSky(),
    () => {},
  )
  const dome = new T.Mesh(
    new T.SphereGeometry(950, 42, 28),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
      varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      #include <common>
      varying vec3 dir;
      uniform vec3 horizon,sun;
      uniform sampler2D panorama;
      uniform float dark,ready,clock;
      void main(){
        vec3 v=normalize(dir);
        vec2 uv=equirectUv(v);
        // Wrap the longitude derivatives too. Otherwise a single column
        // samples the coarsest mip at the equirectangular seam.
        vec2 dx=dFdx(uv), dy=dFdy(uv);
        dx.x-=round(dx.x);
        dy.x-=round(dy.x);
        vec3 cloud=textureGrad(panorama,uv+vec2(clock*.00019,0.),dx,dy).rgb;
        vec3 blue=mix(vec3(.26,.51,.81),cloud,ready);
        float glare=max(dot(v,sun),0.);
        blue+=vec3(1.,.76,.45)*(pow(glare,20.)*.16+pow(glare,380.)*.5+pow(glare,3800.)*4.);
        vec2 cell=uv*vec2(2000.,1000.);
        float seed=fract(sin(dot(floor(cell),vec2(12.9898,78.233)))*43758.545);
        float stars=step(.9986,seed)*(1.-smoothstep(.02,.37,length(fract(cell)-.5)));
        vec3 night=vec3(.004,.009,.029)+stars*.65+blue*.028;
        vec3 color=mix(blue,night,dark);
        gl_FragColor=vec4(mix(horizon,color,smoothstep(-.035,.23,v.y)),1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  // Draw the sky before geometry so the horizon never competes for scene depth.
  dome.renderOrder = -100
  scene.add(dome)
  return dome
}

// Project the finish in metres, so a long wall and a small gatepost have the same grain.
export function surface(name, meters, gain, vertexColors = false) {
  const map = name.isTexture ? name : texture(name)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 6
  const mat = relief[name]
    ? addRelief(new T.MeshPhongMaterial({ map, vertexColors, shininess: 12, specular: 0x101010 }), name)
    : new T.MeshLambertMaterial({ map, vertexColors })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.player = atmosphere.player
    shader.uniforms.occlusion = atmosphere.mask
    shader.uniforms.plaster = { value: name === 'grey_plaster_02' ? 0.43 : 0 }
    shader.uniforms.repeatMetres = { value: meters }
    shader.uniforms.gain = { value: new T.Vector3(...gain) }
    shader.vertexShader =
      'uniform float repeatMetres; varying vec3 campusPos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 localP=vec4(transformed,1.);
      vec3 localN=normal;
      #ifdef USE_INSTANCING
        localP=instanceMatrix*localP;
        localN=normalize(mat3(instanceMatrix)*normal);
      #endif
      campusPos=(modelMatrix*localP).xyz;
      vec3 axis=abs(localN);
      vMapUv=(axis.y>.6?campusPos.xz:vec2(dot(campusPos.xz,vec2(localN.z,-localN.x)),campusPos.y))/repeatMetres;
      #ifdef USE_NORMALMAP
        vNormalMapUv=vMapUv;
      #endif
      #include <project_vertex>`,
      )
    shader.fragmentShader =
      'uniform vec2 player; uniform sampler2D occlusion; uniform float plaster; uniform vec3 gain; varying vec3 campusPos;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 grain=texture2D(map,vMapUv).rgb;
      vec3 broad=texture2D(map,mat2(.18,-.13,.13,.18)*vMapUv).rgb;
      float variation=dot(broad,vec3(.21,.72,.07));
      vec3 albedo=mix(gain*(grain*.87+broad*.13),vec3(.96),plaster);
      float patina=(1.-smoothstep(.14,1.8,campusPos.y)) * smoothstep(.07,.22,campusPos.y);
      diffuseColor.rgb*=albedo*mix(vec3(1.),vec3(.81,.76,.69),patina*(1.-variation));
      float ground=1.-smoothstep(.06,.18,campusPos.y);
      float shade=texture2D(occlusion,(campusPos.xz+vec2(400.,330.))*vec2(3./1536.,3./2048.)).r;
      float radius=length(campusPos.xz-player);
      shade*=.47+.53*smoothstep(.0,.67,radius);
      diffuseColor.rgb*=mix(mix(.65,1.,smoothstep(0.,1.15,campusPos.y)),shade,ground);
    `,
      )
  }
  return mat
}

export function glazing() {
  const mat = new T.MeshPhongMaterial({ shininess: 60, specular: 0x666666 })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosphere, { garden: { value: windowView() } })
    shader.fragmentShader =
      'uniform float dark; uniform sampler2D panorama,garden;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec3 sky=texture2D(panorama,equirectUv(reflected)).rgb;
      vec3 reflection=mix(texture2D(garden,equirectUv(reflected)).rgb,(.68*sky)/(vec3(1.)-.32*sky),smoothstep(.1,.44,reflected.y));
      float fresnel=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
      outgoingLight+=reflection*(1.-dark)*(.36+.48*fresnel);
      #include <opaque_fragment>`,
      )
  }
  return mat
}

export function pools(scene, locations) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const radial = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.35, 0.58],
    [0.65, 0.15],
    [1, 0],
  ])
    radial.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = radial
  ctx.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(c)
  const glows = []
  for (const [height, size] of [
    [0.065, 12],
    [6.64, 2.25],
  ]) {
    const mat = new T.MeshBasicMaterial({
      map,
      color: 0xffbe73,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(size, size), mat, locations.length)
    const obj = new T.Object3D()
    locations.forEach(([x, z, lampHeight = height], i) => {
      obj.position.set(x, height < 1 ? height : lampHeight, z)
      obj.rotation.x = height < 1 ? -Math.PI / 2 : 0
      obj.updateMatrix()
      mesh.setMatrixAt(i, obj.matrix)
    })
    if (height > 1)
      mat.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace(
          '#include <project_vertex>',
          `
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        mvPosition.xy+=position.xy;
        gl_Position=projectionMatrix*mvPosition;`,
        )
      }
    scene.add(mesh)
    glows.push(mesh)
  }
  return (dark) =>
    glows.forEach((mesh, i) => {
      mesh.visible = dark > 0
      mesh.material.opacity = dark * (i ? 0.82 : 0.27)
    })
}
