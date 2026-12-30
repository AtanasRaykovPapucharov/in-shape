import {
  Bone,
  Color,
  DoubleSide,
  Euler,
  Group,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  ShaderChunk,
  SkinnedMesh,
  Vector2,
  Vector3,
} from 'three'
import { addBreath, loadModel, loadTexture } from './load'
import { TurnSkeleton } from './skin'
import { makeRest, turnAround } from './solver'
import { makeProbes } from './floor'
import { waysOf } from './ways'
import { knit, pores } from './surfaces'

/** Light goes a little way into skin and comes out red: a cheap wrap around the shadow line. */
export function fleshy(m, amount, more) {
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
  m.customProgramCacheKey = () => `flesh${amount}${more ? '+' : ''}`
}
const LIGHTS = ShaderChunk.lights_physical_pars_fragment

/** Sport fabric: fine knit, a stitched hem, soft shine at grazing angles. */
function fabric(color, low) {
  const m = new MeshStandardMaterial({
    color,
    roughness: 0.78,
    normalMap: knit(),
    normalScale: new Vector2(0.13, 0.13),
    side: DoubleSide,
  })
  m.normalMap.repeat.set(44, 44)
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float hem;\nvarying float vHem;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = hem;')
    // the lower edge of a top lies over the trousers, also where a bent hip pushes them out
    if (low !== undefined)
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        float over = .02 * (1. - smoothstep(${(low + 0.1).toFixed(3)}, ${(low + 0.24).toFixed(3)}, position.y));
        vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1. - over / length(mvPosition.xyz)), 1.);
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHem;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float edge = vHem * 6.;
        diffuseColor.rgb *= mix(.72, 1., smoothstep(.0, .22, edge));
        diffuseColor.rgb *= 1. - .34 * smoothstep(.13, .05, abs(edge - 1.55));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
        outgoingLight += diffuseColor.rgb * rim * .35;
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => `fabric${low ?? ''}`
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
  const [model, eyes, brows, lashes] = await Promise.all([
    loadModel(body),
    loadTexture('eyes.webp'),
    loadTexture(`brows-${body}.webp`),
    loadTexture('lashes.webp'),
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
  const lids = []
  const ribs = []
  const chest = rest.at.Spine2.clone().lerp(rest.at.Spine1, 0.35)
  const add = (geo, mat, name, shadow = true) => {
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
    if (geo.morphAttributes.position && breath !== 0) lids.push(mesh)
    return mesh
  }
  const skin = new MeshStandardMaterial({
    roughness: 0.52,
    normalMap: pores(),
    normalScale: new Vector2(0.1, 0.1),
  })
  skin.normalMap.repeat.set(26, 26)
  fleshy(skin, '.34, .1, .05')
  const clothed = [add(model.parts.skin, skin, 'skin')]
  add(model.parts.eyes, new MeshStandardMaterial({ map: eyes, roughness: 0.12 }), 'eyes', false)
  const flat = (map, color) =>
    new MeshStandardMaterial({ map, color, transparent: true, depthWrite: false, roughness: 0.8 })
  const browMat = flat(brows, HAIR)
  add(model.parts.brows, browMat, 'brows', false).renderOrder = 2
  add(model.parts.lashes, flat(lashes, '#241812'), 'lashes', false).renderOrder = 3
  const cut = model.parts.top.attributes.position
  let low = Infinity
  for (let i = 0; i < cut.count; i++) low = Math.min(low, cut.getY(i))
  const top = fabric('#ff6b5e', low)
  const bottom = fabric('#163b4d')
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
          add(suit.parts.suit, fabric('#2b3c86'), 'suit'),
          add(suit.parts.sash, fabric('#ff5a45'), 'sash'),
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
    /** Applies a solved pose; `breath` 0..1 opens the ribs, `shut` 0..1 closes the eyes. */
    pose(p, breath = 0, shut = 0) {
      for (const m of lids) m.morphTargetInfluences[0] = shut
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
