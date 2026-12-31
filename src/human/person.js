import {
  Bone,
  Box3,
  Color,
  DoubleSide,
  Euler,
  FrontSide,
  Group,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  ShaderChunk,
  SkinnedMesh,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { addBreath, loadModel, loadTexture } from './load'
import { TurnSkeleton } from './skin'
import { makeRest, turnAround } from './solver'
import { makeProbes } from './floor'
import { waysOf } from './ways'
import { FOLDS, bendsOf, gathers } from './folds'
import { MUSCLES, bindMuscles, hardens, strain, workOf } from './muscles'
import { spread } from './travel'
import { knit, pores } from './surfaces'

/** Light goes a little way into skin and comes out red: a cheap wrap around the shadow line. */
export function fleshy(m, amount, more, name = '') {
  m.onBeforeCompile = (s) => {
    more?.(s)
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', () =>
      LIGHTS.replace(
        'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
        'float raw = dot( geometryNormal, directLight.direction );\n\tfloat dotNL = saturate( raw );',
      )
        .replace(
          'vec3 irradiance = dotNL * directLight.color;',
          `vec3 wrap = vec3(${amount});\n\tvec3 irradiance = pow(saturate((raw + wrap) / (1. + wrap)), 1. + wrap) * directLight.color;`,
        )
        .replace(
          'directSpecular += irradiance *',
          // the wrapped light is for the skin only: with it the shine would burn out at the edges
          'directSpecular += dotNL * directLight.color *',
        ),
    )
  }
  m.customProgramCacheKey = () => `flesh${amount}${more ? '+' : ''}${name}`
}
const LIGHTS = ShaderChunk.lights_physical_pars_fragment

/** Sport fabric: fine knit, a stitched hem, soft shine at grazing angles. */
function fabric(color, { under, tucked, name, hard, bends, rest, cloth }) {
  const m = new MeshStandardMaterial({
    color,
    roughness: 0.78,
    normalMap: knit(),
    normalScale: new Vector2(0.03, 0.03),
    side: DoubleSide,
  })
  m.normalMap.repeat.set(44, 44)
  m.onBeforeCompile = (s) => {
    hardens(s, hard)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float hem;\nvarying float vHem;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = hem;')
    // a top hangs over the trousers. A bent hip pushes them out and through it, so for the eye their
    // upper part lies a little deeper than it does: whatever is close to it is seen in front
    if (under)
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        float deeper = .03 * smoothstep(${under.from.toFixed(3)}, ${under.hem.toFixed(3)}, position.y)
          + .1 * smoothstep(${under.hem.toFixed(3)}, ${(under.hem + 0.02).toFixed(3)}, position.y);
        vec4 behind = projectionMatrix * vec4(mvPosition.xyz * (1. + deeper / length(mvPosition.xyz)), 1.);
        gl_Position.z = behind.z / behind.w * gl_Position.w;`,
      )
    if (cloth) gathers(s, bends, rest, cloth)
    // tucked in: below the waistband there is nothing left to see of it
    if (tucked) {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vIn;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed -= normal * (.0075 * smoothstep(${(tucked + 0.03).toFixed(3)}, ${(tucked - 0.005).toFixed(3)}, position.y)
            + .009 * smoothstep(${tucked.toFixed(3)}, ${(tucked - 0.03).toFixed(3)}, position.y));`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vIn = position.y;
          float deeper = .06 * smoothstep(${(tucked + 0.05).toFixed(3)}, ${tucked.toFixed(3)}, position.y);
          vec4 behind = projectionMatrix * vec4(mvPosition.xyz * (1. + deeper / length(mvPosition.xyz)), 1.);
          gl_Position.z = behind.z / behind.w * gl_Position.w;`,
        )
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vIn;')
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (vIn < ${(tucked - 0.042).toFixed(3)}) discard;`,
        )
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHem;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float edge = vHem * 6.;
        diffuseColor.rgb *= mix(.72, 1., smoothstep(.0, .22, edge));
        diffuseColor.rgb *= 1. - .34 * smoothstep(.1, .04, abs(edge - .85));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
        outgoingLight += diffuseColor.rgb * rim * .35;
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => `fabric-${name}`
  return m
}

/** Hair cards: a solid core that sorts itself, and `soft` ends blended over it. */
function strands(map, color, soft) {
  const m = new MeshStandardMaterial({
    map,
    color,
    roughness: 0.62,
    alphaTest: soft ? 0.03 : 0.5,
    transparent: soft,
    depthWrite: !soft,
    side: DoubleSide,
  })
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.7)) * mix(.35, 1., smoothstep(.05, .85, diffuseColor.a));',
    )
  }
  m.customProgramCacheKey = () => 'strands'
  return m
}

/** Skin colours: which picture and how it is tinted. */
const TONES = [
  ['', [1.0, 0.93, 0.88]],
  ['', [0.92, 0.77, 0.66]],
  ['', [0.6, 0.42, 0.32]],
  ['-dark', [1.25, 1.12, 1.05]],
]
const HAIR = '#6e4a35'
const HAIR_DARK = '#2e221d'
const q = new Quaternion()
const turn = new Euler()
const IDENTITY = new Quaternion()
const REST = new Matrix4()

/** One person: bones, skin, clothes and hair. `body` is 'her' or 'him'. */
export async function makePerson(body) {
  const [model, eyes, brows, lashes, teeth] = await Promise.all([
    loadModel(body),
    loadTexture('eyes.webp'),
    loadTexture(`brows-${body}.webp`),
    loadTexture('lashes.webp'),
    loadTexture('teeth.webp'),
  ])
  const rest = makeRest(model.bones)
  const probes = { ...makeProbes(model, rest), ways: waysOf(body) }
  const bones = model.bones.map((b) => Object.assign(new Bone(), { name: b.name }))
  const by = Object.fromEntries(bones.map((b) => [b.name, b]))
  model.bones.forEach((b, i) => {
    const p = b.parent < 0 ? new Vector3() : new Vector3(...model.bones[b.parent].head)
    bones[i].position.set(...b.head).sub(p)
    if (b.parent >= 0) bones[b.parent].add(bones[i])
  })
  // helpers that spread the turning of a limb along its length
  const twist = model.twist.map((t) => {
    const like = by[t.like]
    const b = Object.assign(new Bone(), { name: t.name })
    const swing = t.name.endsWith('S')
    if (swing) {
      b.position.copy(like.position)
      like.parent.add(b)
    } else like.add(b)
    const next = { Arm: 'ForeArm', UpLeg: 'Leg', ForeArm: 'Hand' }[t.like.replace(/Left|Right/, '')]
    const side = t.like.match(/Left|Right/)[0]
    const axis = rest.at[side + next].clone().sub(rest.at[t.like]).normalize()
    bones.push(b)
    return { b, like, swing, axis, end: by[side + next] }
  })
  // each eye gets a bone in its own middle, so that it can look around
  const eyeballs = ['Left', 'Right'].map((side) => {
    const { position, skinIndex, skinWeight } = model.parts.eyes.attributes
    const sign = side === 'Left' ? 1 : -1
    const lo = new Vector3(9, 9, 9)
    const hi = new Vector3(-9, -9, -9)
    const p = new Vector3()
    const own = []
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i)
      if (p.x * sign <= 0) continue
      own.push(i)
      lo.min(p)
      hi.max(p)
    }
    // the ball reaches back as far as it is wide
    const at = lo.clone().add(hi).multiplyScalar(0.5)
    at.z = hi.z - (hi.x - lo.x) / 2
    const b = Object.assign(new Bone(), { name: `${side}Eye` })
    b.position.copy(at).sub(rest.at.Head)
    by.Head.add(b)
    const index = bones.push(b) - 1
    for (const i of own) {
      skinIndex.setXYZW(i, index, 0, 0, 0)
      skinWeight.setXYZW(i, 1, 0, 0, 0)
    }
    return b
  })
  const group = new Group()
  group.add(bones[0])
  group.updateMatrixWorld(true)
  const skeleton = new TurnSkeleton(bones)
  const faces = []
  const hard = { value: new Float32Array(MUSCLES) }
  const bends = { value: new Float32Array(FOLDS) }
  const ribs = []
  const chest = rest.at.Spine2.clone().lerp(rest.at.Spine1, 0.35)
  const add = (geo, mat, name, shadow = true) => {
    if (geo.attributes.tone && !geo.attributes.flex)
      bindMuscles(
        geo,
        bones.map((b) => b.name),
        rest,
      )
    if (['skin', 'top', 'bare', 'suit'].includes(name) && geo.userData.breath === undefined)
      addBreath(geo, chest, rest.leg / 0.7655)
    const mesh = new SkinnedMesh(geo, mat)
    mesh.name = name
    mesh.frustumCulled = false
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    group.add(mesh)
    mesh.bind(skeleton, REST)
    const breath = geo.userData.breath
    if (breath !== undefined) ribs.push([mesh, breath])
    if (geo.userData.face) faces.push([mesh, geo.userData.face])
    return mesh
  }
  const skin = new MeshStandardMaterial({
    roughness: 0.52,
    normalMap: pores(),
    normalScale: new Vector2(0.1, 0.1),
  })
  skin.normalMap.repeat.set(26, 26)
  // no light gets into the mouth
  const inside = new Box3().setFromBufferAttribute(model.parts.teeth.attributes.position)
  const [deep, room] = [inside.getCenter(new Vector3()), inside.getSize(new Vector3())]
  const glsl = (v) => `vec3( ${v.toArray().map((x) => x.toFixed(4))} )`
  deep.z = inside.max.z - 0.03
  const mouthful = new Vector3(room.x * 0.5, room.y * 0.95, 0.0295)
  const scale = rest.leg / 0.7655
  const scalp = { value: new Vector4() }
  fleshy(
    skin,
    '.34, .1, .05',
    (s) => {
      hardens(s, hard)
      s.uniforms.scalp = scalp
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec4 scalp;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        diffuseColor.rgb *= mix( .1, 1., smoothstep( .75, 1.05, length( ( vRest - ${glsl(deep)} ) / ${glsl(mouthful)} ) ) );
        // the scalp under the hair is as dark as the hair, no gap between two locks shines through
        float covered = scalp.a
          * smoothstep( ${(rest.at.Head.y + 0.045 * scale).toFixed(4)}, ${(rest.at.Head.y + 0.075 * scale).toFixed(4)}, vRest.y )
          * smoothstep( ${(rest.at.Head.z + 0.0 * scale).toFixed(4)}, ${(rest.at.Head.z - 0.03 * scale).toFixed(4)}, vRest.z );`,
        )
        .replace(
          '#include <opaque_fragment>',
          `outgoingLight = mix( outgoingLight, scalp.rgb * .04, covered );
        #include <opaque_fragment>`,
        )
    },
    // the numbers above are of this body, the other one needs a shader of its own
    body,
  )
  const clothed = [add(model.parts.skin, skin, 'skin')]
  add(model.parts.eyes, new MeshStandardMaterial({ map: eyes, roughness: 0.12 }), 'eyes', false)
  const flat = (map, color) =>
    new MeshStandardMaterial({ map, color, transparent: true, depthWrite: false, roughness: 0.8 })
  const browMat = flat(brows, HAIR)
  add(model.parts.brows, browMat, 'brows', false).renderOrder = 2
  add(model.parts.lashes, flat(lashes, '#241812'), 'lashes', false).renderOrder = 3
  // his shirt hangs loose, hers lies close
  const own = { hard, bends, rest }
  const upper = ['arm', 'waist']
  const hipY = rest.at.LeftUpLeg.y
  const hem = new Box3().setFromBufferAttribute(model.parts.top.attributes.position).min.y
  const lower = ['hip', 'knee']
  const loose =
    body === 'him' ? { where: upper, amount: 1.15, hang: 0.55 } : { where: upper, amount: 0.8 }
  const waist = hem + 0.045
  const top = fabric('#ff6b5e', {
    ...own,
    name: `${body}-top`,
    cloth: loose,
    tucked: body === 'her' && waist,
  })
  const bottom = fabric('#163b4d', {
    ...own,
    name: `${body}-bottom`,
    under: body === 'him' && { from: hipY, hem },
    cloth: body === 'him' ? { where: lower, amount: 1.5 } : { where: lower, amount: 0.8, hem: 0.5 },
  })
  // the far side of her waistband would show beside the top, which is drawn a little deeper
  if (body === 'her') bottom.side = FrontSide
  const mouth = add(
    model.parts.teeth,
    new MeshStandardMaterial({ map: teeth, roughness: 0.25 }),
    'teeth',
    false,
  )
  mouth.visible = false
  clothed.push(add(model.parts.top, top, 'top'), add(model.parts.bottom, bottom, 'bottom'))
  let ninja = null

  const skins = {}
  const hairs = {}
  const styleOf = (look) => (look.ninja ? 'none' : look.hair)
  const hairColor = new Color()
  const person = {
    body,
    group,
    rest,
    probes,
    /** What the star figure is made from. */
    cloth: { parts: [model.parts.skin, model.parts.top, model.parts.bottom], skeleton },
    /**
     * Looks are `{ top, bottom, tone, hair, ninja }`; for a ninja `top` is the suit, `bottom` the sash.
     * `load` fetches what a look needs, `wear` changes into it at once (false: not loaded yet),
     * so several differently dressed pictures can share one person.
     */
    async load(look) {
      const style = styleOf(look)
      const [file] = TONES[look.tone] ?? TONES[1]
      const [map, model, strand, suit] = await Promise.all([
        loadTexture(`skin-${body}${file}.webp`),
        style === 'none' ? null : loadModel(`${body}-${style}`),
        style === 'none' ? null : loadTexture(`hair-${style}.webp`),
        look.ninja ? loadModel(`${body}-ninja`) : null,
      ])
      skins[file] = map
      if (model && !hairs[style]) {
        const g = new Group()
        g.add(add(model.parts.hair, strands(strand, hairColor, false), 'hair'))
        const ends = add(model.parts.hair, strands(strand, hairColor, true), 'hair-ends', false)
        ends.renderOrder = 4
        g.add(ends)
        g.visible = false
        group.add(g)
        hairs[style] = g
      }
      if (suit && !ninja) {
        ninja = [
          add(suit.parts.bare, skin, 'bare'),
          add(
            suit.parts.suit,
            fabric('#2b3c86', {
              ...own,
              name: `${body}-suit`,
              cloth: { where: [...upper, ...lower], amount: 1.6 },
            }),
            'suit',
          ),
          add(suit.parts.sash, fabric('#ff5a45', { ...own, name: `${body}-sash` }), 'sash'),
        ]
        for (const m of ninja) m.visible = false
      }
    },
    wear(look) {
      const style = styleOf(look)
      const [file, tint] = TONES[look.tone] ?? TONES[1]
      if (!skins[file] || (style !== 'none' && !hairs[style]) || (look.ninja && !ninja))
        return false
      if (skin.map !== skins[file]) {
        if (!skin.map) skin.needsUpdate = true
        skin.map = skins[file]
      }
      skin.color.setRGB(...tint)
      for (const m of clothed) m.visible = !look.ninja
      for (const m of ninja ?? []) m.visible = !!look.ninja
      const [upper, lower] = look.ninja ? [ninja[1].material, ninja[2].material] : [top, bottom]
      upper.color.set(look.top)
      lower.color.set(look.bottom)
      hairColor.set(look.tone > 1 ? HAIR_DARK : HAIR)
      browMat.color.copy(hairColor)
      scalp.value.set(hairColor.r, hairColor.g, hairColor.b, style === 'none' ? 0 : 1)
      for (const k in hairs) {
        hairs[k].visible = k === style
        for (const m of hairs[k].children) m.material.color.copy(hairColor)
      }
      return true
    },
    /** Turns both eyes: aside and up, in radians. */
    gaze([x, y]) {
      for (const b of eyeballs) b.quaternion.setFromEuler(turn.set(-y, x, 0, 'YXZ'))
    },
    /** How hard the muscles work and how much the cloth gathers now. */
    hard: hard.value,
    bends: bends.value,
    /** What the face does: `{ lid, smile, laugh, … }`, each 0 to 1; see face.js. */
    look(face) {
      for (const [m, where] of faces)
        for (const n in where) m.morphTargetInfluences[where[n]] = face[n] ?? 0
      mouth.visible = (face.laugh ?? 0) > 0.05
    },
    /** Applies a solved pose; `breath` 0..1 opens the ribs, `resting` tells which hands just lie. */
    pose(p, breath = 0, resting) {
      const s = spread(p.q, p.hips, rest)
      bendsOf(s, bends.value)
      workOf(s, rest, resting, hard.value)
      person.strain = strain(hard.value)
      by.Hips.position.copy(p.hips)
      for (const n in p.q) by[n].quaternion.copy(p.q[n])
      for (const t of twist) {
        if (t.swing)
          t.b.quaternion
            .copy(t.like.quaternion)
            .multiply(q.copy(turnAround(t.like.quaternion, t.axis)).invert())
        else t.b.quaternion.copy(IDENTITY).slerp(turnAround(t.end.quaternion, t.axis), 0.85)
      }
      for (const [m, i] of ribs) m.morphTargetInfluences[i] = breath
    },
  }
  return person
}
