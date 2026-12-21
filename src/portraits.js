import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Independent, repeatable channels. Changing the shirt collection doesn't
// change someone's face or give neighbouring seats the same set of traits.
export function fraction(id, channel) {
  let n = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(channel + 7, 0x85ebca6b)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function sculptFace(body, id) {
  for (const [i, feature] of [
    'Jaw',
    'Chin',
    'Malar',
    'Bridge',
    'Nostril',
    'Mouth',
    'Arch',
    'Midface',
  ].entries()) {
    const key = body.morphTargetDictionary[feature]
    if (key !== undefined)
      body.morphTargetInfluences[key] =
        (fraction(id, 200 + i) * 2 - 1) * (i === 0 || i === 1 || i === 5 ? 0.55 : 0.78)
  }
}

const frames = new Map()
function frame(shape, tone) {
  const key = shape * 3 + tone
  if (!frames.has(key)) {
    const pieces = [new T.BoxGeometry(0.003, 0.003, 0.018).toNonIndexed().translate(0.004, 0.063, 0)]
    for (const s of [-1, 1]) {
      const outline = []
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16
        const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), shape ? 0.61 : 1)
        outline.push(
          new T.Vector3(
            (shape ? 0.018 : 0.021) * curve(Math.sin(a)),
            0.062,
            0.035 * s + 0.026 * curve(Math.cos(a)),
          ),
        )
      }
      pieces.push(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(outline, true),
          32,
          shape ? 0.00185 : 0.00125,
          6,
          true,
        ).toNonIndexed(),
      )
      pieces.push(
        new T.BoxGeometry(0.004, 0.121, 0.003).toNonIndexed().translate(0.004, 0.002, 0.062 * s),
      )
    }
    const material = new T.MeshStandardMaterial({
      color: [0x30221e, 0x191e27, 0x685648][tone],
      roughness: 0.37,
      metalness: 0.42,
    })
    frames.set(key, new T.Mesh(mergeGeometries(pieces), material))
  }
  return frames.get(key).clone()
}

export function portrait(rig, p) {
  const { id, prof } = p
  sculptFace(rig.getObjectByName('Body'), id)
  if (fraction(id, 441) < (prof ? 0.6 : 0.29)) {
    // In the head joint's local axes X points up and Y points forward.
    const eye = rig.getObjectByName('mixamorigLeftEye')
    const glasses = frame(Number(fraction(id, 4421) > 0.4), Math.floor(fraction(id, 443) * 3))
    glasses.position.set(eye.position.x, eye.position.y - 0.015, 0)
    rig.getObjectByName('mixamorigHead').add(glasses)
  }
}

// Use rest-pose coordinates so pigmentation and facial hair stay attached
// through blinks, speech and expressions, regardless of skinning and scale.
export function faceMaterial(mat, p) {
  const growth = fraction(p.id, 691)
  const beard = p.female || growth < 0.36 ? 0 : 0.21 + (0.6 * (growth - 0.36)) / 0.64
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grooming = { value: new T.Vector3(beard, fraction(p.id, 721), fraction(p.id, 908)) }
    shader.vertexShader =
      'attribute vec4 _portrait; varying vec4 vRest;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=_portrait;')
    shader.fragmentShader =
      'uniform vec3 grooming; varying vec4 vRest;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    vec3 facePos=vec3(abs(vRest.x),vRest.yz);
    float u=facePos.x, v=facePos.y, w=facePos.z;
    if(vRest.w>.5){
       vec3 originalEye=diffuseColor.rgb/max(diffuse,vec3(.01));
       float brightness=dot(originalEye,vec3(.3,.59,.11));
       vec3 iris=vec3(.46,.265,.135)*brightness*(.68+grooming.y);
       diffuseColor.rgb=mix(iris,originalEye*.84,smoothstep(.19,.53,brightness));
    }else{
       float scalp=smoothstep(.130,.148,v+.021*smoothstep(.024,.068,u));
       scalp=max(scalp,(1.-smoothstep(-.071,-.033,w))*smoothstep(.046,.105,v));
       diffuseColor.rgb*=mix(vec3(1.),vec3(.137,.154,.19),scalp);
       if(grooming.x>0.){
         float grain=fract(sin(dot(floor(vRest.xyz*1170.),vec3(17.1,13.7,7.31)))*437.51);
         float edge=-.021+.35*u+.026*smoothstep(.03,.065,u)+grooming.z*.015;
         float jaw=(1.-smoothstep(edge-.006,edge+.008,v))*smoothstep(-.064,-.036,w);
         float lip=length(vec2(u*.47,v-.001));
         float moustache=(1.-smoothstep(.012,.021,abs(v-.018+.25*u)))*(1.-smoothstep(.019,.033,u));
         float stubble=max(jaw,moustache)*smoothstep(.009,.016,lip)*smoothstep(-.075,-.05,v);
         diffuseColor.rgb*=1.-stubble*grooming.x*(.77+.27*grain);
       }
    }`,
      )
  }
}
