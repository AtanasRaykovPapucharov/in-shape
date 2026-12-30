import { Bone, Group, Matrix4, MeshStandardMaterial, Quaternion, SkinnedMesh, Vector3 } from 'three'
import { TurnSkeleton } from './skin'
import { loadModel, loadTexture } from './load'
import { fleshy } from './person'
import { bendFingers, makeRest, turnAround } from './solver'

const UP = [0, 2, 1]
const FOLD = [86, 103, 62]

/**
 * The 24 hands. Per finger [knuckle, middle, tip, sideways] in degrees, `thumb` a first guess
 * [across, turn, middle, tip, away]. `touch`: the thumb is led to that finger: 'tip' or how far along it.
 * `roll`: the whole hand turned in the picture.
 */
export const HANDS = {
  pataka: { Index: UP, Middle: UP, Ring: FOLD, Pinky: UP, thumb: [0, 0, -4, -6, 34] },
  mudrakhya: {
    Index: [46, 58, 34],
    Middle: UP,
    Ring: UP,
    Pinky: UP,
    thumb: [20, 16, 12, 20],
    touch: ['Index', 'tip'],
  },
  kataka: {
    Index: [50, 52, 30],
    Middle: [76, 92, 50],
    Ring: [6, 4, 2, 4],
    Pinky: [4, 4, 2, -20],
    thumb: [14, 12, 10, 22],
    touch: ['Index', 'tip'],
  },
  mushti: { all: [87, 104, 64], thumb: [40, 40, 34, 36], touch: ['Middle', 'back'] },
  kartarimukha: {
    Index: [52, 66, 40],
    Middle: [56, 66, 38],
    Ring: [60, 66, 36],
    Pinky: UP,
    thumb: [18, 16, 12, 20],
    touch: ['Index', 'tip'],
  },
  shukatunda: {
    Index: [22, 26, 16],
    Middle: FOLD,
    Ring: FOLD,
    Pinky: FOLD,
    thumb: [40, 40, 34, 30],
    touch: ['Middle', 'back'],
  },
  kapitthaka: {
    Index: [0, 2, 1, -3],
    Middle: [0, 2, 1, 3],
    Ring: FOLD,
    Pinky: FOLD,
    thumb: [46, 40, 30, 40],
    touch: ['Ring', 'back'],
  },
  hamsapaksha: { all: UP, thumb: [0, 0, -4, -6, 36] },
  shikhara: {
    Index: [6, 8, 4, -9],
    Middle: [-4, 6, 3, 12],
    Ring: FOLD,
    Pinky: FOLD,
    thumb: [46, 40, 30, 40],
    touch: ['Ring', 'back'],
  },
  hamsasya: {
    Index: [56, 40, 22],
    Middle: [62, 38, 20, 5],
    Ring: [2, 3, 2, 8],
    Pinky: [2, 3, 2, -24],
    thumb: [22, 16, 6, 10],
    touch: ['Index', 'tip'],
  },
  anjali: { all: [2, 4, 3], thumb: [-2, 14, 8, 10, -16] },
  ardhachandra: {
    Index: [-2, 0, 0],
    Middle: [78, 92, 54],
    Ring: [80, 94, 54],
    Pinky: [82, 94, 54],
    thumb: [0, 0, -4, -8, 36],
    roll: -118,
  },
  mukura: {
    Index: UP,
    Middle: [66, 84, 46],
    Ring: [68, 84, 46],
    Pinky: UP,
    thumb: [24, 20, 14, 18],
    touch: ['Middle', 'near'],
  },
  bhramara: { Index: [72, 96, 56], Middle: UP, Ring: UP, Pinky: UP, thumb: [0, 0, -4, -6, 34] },
  suchimukha: {
    Index: UP,
    Middle: FOLD,
    Ring: FOLD,
    Pinky: FOLD,
    thumb: [42, 40, 32, 36],
    touch: ['Middle', 'back'],
  },
  pallava: { all: [4, 5, 3], thumb: [40, 36, 26, 20], touch: ['Ring', 'base'] },
  tripataka: { all: [1, 2, 2], thumb: [8, 26, 14, 26, -14] },
  mrigashirsha: {
    Index: UP,
    Middle: [74, 88, 50],
    Ring: [76, 88, 50],
    Pinky: UP,
    thumb: [42, 36, 26, 34],
    touch: ['Middle', 'back'],
  },
  sarpashiras: { all: [26, 34, 22], thumb: [6, 18, 12, 14, -16] },
  vardhamana: {
    Index: [40, 78, 44],
    Middle: [30, 72, 42],
    Ring: [34, 72, 42],
    Pinky: [40, 70, 40],
    thumb: [2, 8, 2, -6, 22],
  },
  arala: {
    Index: [44, 62, 40],
    Middle: [30, 58, 38],
    Ring: [32, 58, 38],
    Pinky: [36, 60, 38, -6],
    thumb: [14, 12, 14, 24],
    touch: ['Index', 'tip'],
  },
  urnanabha: {
    Index: [18, 40, 28, 14],
    Middle: [8, 32, 24, 3],
    Ring: [16, 40, 28, -9],
    Pinky: [26, 46, 30, -20],
    thumb: [6, 8, 18, 34, 24],
  },
  mukula: {
    Index: [52, 50, 26, -6],
    Middle: [58, 50, 24, -1],
    Ring: [58, 50, 26, 8],
    Pinky: [52, 54, 30, 18],
    thumb: [30, 24, 12, 16],
    touch: ['Middle', 'tip'],
  },
  katakamukha: {
    Index: [60, 100, 58],
    Middle: [84, 98, 60],
    Ring: [84, 98, 60],
    Pinky: [84, 98, 60],
    thumb: [30, 40, 26, 10],
    touch: ['Index', 'under'],
  },
}

/** Where a joint chain of one finger ends up, in the rest frame of the hand. */
function chain(rest, q, name) {
  const s = `LeftHand${name}`
  const W = new Quaternion()
  const p = rest.at[`${s}1`].clone()
  const out = [p.clone()]
  for (let i = 1; i < 4; i++) {
    W.multiply(q[`${s}${i}`])
    const next = i < 3 ? rest.at[`${s}${i + 1}`] : rest.end[`${s}3`]
    const step = next.clone().sub(rest.at[`${s}${i}`]).applyQuaternion(W)
    p.add(step)
    out.push(p.clone())
  }
  return { p: out, turn: W.clone() }
}

/** Fingers first, then the thumb looks for the place it should touch. */
export function solveHand(id, rest) {
  const spec = HANDS[id]
  const q = {}
  const palm = rest.limb.L.palm
  const g = { all: UP, ...spec, thumb: [...spec.thumb] }
  bendFingers(rest, 'L', g, q)
  if (spec.touch) {
    const [finger, how] = spec.touch
    const f = chain(rest, q, finger)
    const nail = palm.clone().negate().applyQuaternion(f.turn)
    const last = f.p[3].clone().sub(f.p[2]).normalize()
    const goal = {
      tip: () => f.p[3].clone().addScaledVector(last, -0.007).addScaledVector(nail, -0.0085),
      back: () => f.p[1].clone().lerp(f.p[2], 0.62).addScaledVector(palm, 0.0125),
      near: () => f.p[3].clone().addScaledVector(last, -0.004).addScaledVector(nail, 0.006),
      base: () =>
        f.p[0]
          .clone()
          .addScaledVector(palm, 0.0145)
          .addScaledVector(f.p[1].clone().sub(f.p[0]).normalize(), -0.004),
      under: () => f.p[2].clone().lerp(f.p[3], 0.3).addScaledVector(nail, -0.012),
    }[how]()
    const limits = [
      [-40, 62],
      [-20, 60],
      [-10, 60],
      [-10, 70],
    ]
    const start = [...g.thumb]
    const cost = (t) => {
      bendFingers(rest, 'L', { ...g, thumb: t }, q)
      const c = chain(rest, q, 'Thumb')
      const d = c.p[3].clone().sub(c.p[2]).normalize()
      const pad = c.p[3].clone().addScaledVector(d, -0.008)
      const far = pad.distanceTo(goal) * 1000
      // stay close to the first guess where that costs nothing
      return (
        Math.abs(far - (how === 'tip' ? 6 : 1.5)) +
        t.reduce((a, v, i) => a + (v - start[i]) ** 2, 0) * 0.0006
      )
    }
    let best = cost(g.thumb)
    for (let step = 16; step > 0.8; step *= 0.6)
      for (let round = 0; round < 4; round++)
        for (let i = 0; i < 4; i++)
          for (const way of [step, -step]) {
            const t = [...g.thumb]
            t[i] = Math.max(limits[i][0], Math.min(limits[i][1], t[i] + way))
            const c = cost(t)
            if (c < best) {
              best = c
              g.thumb = t
            }
          }
    bendFingers(rest, 'L', g, q)
  }
  return { q, roll: spec.roll ?? 0 }
}

const TINTS = [
  [1.12, 1.07, 1.03],
  [1.06, 0.94, 0.85],
  [0.74, 0.56, 0.45],
  [0.42, 0.3, 0.23],
]

/** The close-up hand: palm towards +z, fingers up, the wrist in the origin. */
export async function makeHand() {
  const [model, map, relief] = await Promise.all([
    loadModel('hand'),
    loadTexture('hand-skin.webp'),
    loadTexture('hand-relief.webp', { color: false }),
  ])
  const rest = makeRest(model.bones)
  const all = [
    ...model.bones,
    ...model.twist.map((t) => ({
      name: t.name,
      parent: model.bones.findIndex((b) => b.name === t.like),
      head: model.bones.find((b) => b.name === t.like).head,
    })),
  ]
  const bones = all.map((b) => Object.assign(new Bone(), { name: b.name }))
  const by = Object.fromEntries(bones.map((b) => [b.name, b]))
  all.forEach((b, i) => {
    const p = b.parent < 0 ? new Vector3() : new Vector3(...all[b.parent].head)
    bones[i].position.set(...b.head).sub(p)
    if (b.parent >= 0) bones[b.parent].add(bones[i])
  })
  const mat = new MeshStandardMaterial({
    map,
    bumpMap: relief,
    bumpScale: 1.6,
    roughness: 0.5,
    transparent: true,
  })
  fleshy(mat, '.42, .13, .07', (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float hem;\nvarying float vHem;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = hem;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHem;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vHem;')
  })
  const mesh = new SkinnedMesh(model.parts.hand, mat)
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  const inner = new Group()
  inner.add(bones[0], mesh)
  inner.updateMatrixWorld(true)
  mesh.bind(new TurnSkeleton(bones), new Matrix4())
  const l = rest.limb.L
  // straight wrist: the forearm continues the hand
  const foreTo = new Quaternion().setFromUnitVectors(l.fingers, l.f.clone().normalize())
  const y = l.fingers.clone()
  const z = l.palm.clone().addScaledVector(y, -l.palm.dot(y)).normalize()
  const x = new Vector3().crossVectors(y, z)
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)).invert()
  const wrist = rest.at.LeftHand
  const group = new Group()
  const spin = new Group()
  spin.add(inner)
  group.add(spin)
  const face = turn.clone().multiply(foreTo.clone().invert())
  inner.quaternion.copy(face)
  inner.position.copy(wrist.clone().applyQuaternion(face).negate())
  by.LeftHand.quaternion.copy(foreTo)
  // the twist helpers follow the wrist
  const t = model.twist.find((b) => b.name === 'LeftForeArmT')
  by.LeftForeArmT.quaternion.copy(
    new Quaternion().slerp(turnAround(foreTo, l.f.clone().normalize()), 0.85),
  )
  void t
  return {
    group,
    rest,
    tone(i) {
      mat.color.setRGB(...(TINTS[i] ?? TINTS[1]))
    },
    pose(p) {
      for (const n in p.q) by[n].quaternion.copy(p.q[n])
      spin.rotation.z = (p.roll * Math.PI) / 180
    },
    points() {
      group.updateMatrixWorld(true)
      const at = (n) => by[n].getWorldPosition(new Vector3())
      const list = [[at('LeftHand'), 0.045]]
      for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
        for (const i of [1, 2, 3]) list.push([at(`LeftHand${f}${i}`), 0.014])
        const e = rest.end[`LeftHand${f}3`].clone().sub(rest.at[`LeftHand${f}3`])
        list.push([by[`LeftHand${f}3`].localToWorld(e), 0.012])
      }
      return list
    },
  }
}
