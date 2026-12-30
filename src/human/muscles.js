import { BufferAttribute, Vector3 } from 'three'

/**
 * Muscles that harden when they work. The models carry the same body with every muscle hard (`tone`);
 * here every point of the skin and the clothes learns to which muscles it belongs, and the pose tells
 * which of them hold it.
 */
const SIDE = ['biceps', 'triceps', 'shoulder', 'forearm', 'thigh', 'hamstring', 'seat', 'calf']
const MIDDLE = ['chest', 'belly', 'back']
const SLOTS = [...SIDE.map((n) => `${n}L`), ...SIDE.map((n) => `${n}R`), ...MIDDLE]
export const MUSCLES = SLOTS.length
const slot = Object.fromEntries(SLOTS.map((n, i) => [n, i]))

const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Writes the attribute `flex`: two muscles of a point and how much it belongs to each. */
export function bindMuscles(g, bones, rest) {
  const { position, skinIndex, skinWeight } = g.attributes
  const flex = new Float32Array(position.count * 4)
  const p = new Vector3()
  const front = {}
  for (const s of ['L', 'R']) {
    const { u, un } = rest.limb[s]
    // the side of the arm to which the forearm bends
    front[s] = new Vector3().crossVectors(un, u).normalize()
  }
  const line = (a, b) => {
    const v = rest.at[b].clone().sub(rest.at[a])
    return p.clone().sub(rest.at[a]).dot(v) / v.lengthSq()
  }
  const parts = (bone) => {
    const s = bone[0]
    const side = s === 'R' ? 'Right' : 'Left'
    const name = bone.replace(/^(Left|Right)/, '').replace(/[ST]$/, '')
    if (name === 'Arm') {
      const t = line(`${side}Arm`, `${side}ForeArm`)
      const away = p.clone().sub(rest.at[`${side}Arm`])
      const f = ease(-0.02, 0.02, away.dot(front[s]) * (1 / rest.k))
      const top = 1 - ease(0.2, 0.42, t)
      return [
        [`shoulder${s}`, top],
        [`biceps${s}`, (1 - top) * f],
        [`triceps${s}`, (1 - top) * (1 - f)],
      ]
    }
    if (name === 'ForeArm') return [[`forearm${s}`, 1]]
    const z = p.z - rest.at[`${side}UpLeg`].z
    if (name === 'UpLeg') {
      const f = ease(-0.03, 0.02, z)
      const top = 1 - ease(0.08, 0.3, line(`${side}UpLeg`, `${side}Leg`))
      return [
        [`thigh${s}`, f],
        [`seat${s}`, (1 - f) * top],
        [`hamstring${s}`, (1 - f) * (1 - top)],
      ]
    }
    if (name === 'Leg') return [[`calf${s}`, 1]]
    const f = ease(-0.02, 0.03, p.z - rest.at.Spine1.z)
    if (/Shoulder|Spine2/.test(name))
      return [
        ['chest', f],
        ['back', 1 - f],
      ]
    if (/Spine/.test(name))
      return [
        ['belly', f],
        ['back', 1 - f],
      ]
    if (name === 'Hips') {
      const half = p.x > 0 ? 'L' : 'R'
      const low = 1 - ease(-0.02, 0.06, p.y - rest.at.Hips.y)
      return [
        ['belly', f],
        [`seat${half}`, (1 - f) * low * ease(0, 0.03, Math.abs(p.x))],
        ['back', (1 - f) * (1 - low)],
      ]
    }
    return []
  }
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    const sum = {}
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k)
      if (w < 0.02) continue
      for (const [name, share] of parts(bones[skinIndex.getComponent(i, k)]))
        sum[name] = (sum[name] ?? 0) + w * share
    }
    const [a, b] = Object.entries(sum).sort((x, y) => y[1] - x[1])
    if (a) flex.set([slot[a[0]], a[1], b ? slot[b[0]] : 0, b ? b[1] : 0], i * 4)
  }
  g.setAttribute('flex', new BufferAttribute(flex, 4))
}

/** Lets the shader of a material harden the muscles in `uniform`. */
export function hardens(shader, uniform) {
  shader.uniforms.hard = uniform
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec4 flex;
      attribute vec3 tone, toneN;
      uniform float hard[ ${MUSCLES} ];`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      float work = 1.9 * ( flex.y * hard[ int( flex.x + .5 ) ] + flex.w * hard[ int( flex.z + .5 ) ] );
      objectNormal += toneN * work;`,
    )
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += tone * work;')
}

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const angle = (a, b, c) => {
  const [u, v] = [a.clone().sub(b), c.clone().sub(b)]
  return Math.PI - u.angleTo(v)
}
/**
 * How hard every muscle works, 0 to 1, for a body with its bones at `at`, turned as `W`. `resting`
 * says which hands only lie somewhere: `{ aL: true }`.
 */
export function workOf({ at, W }, rest, resting = {}, out = new Float32Array(MUSCLES)) {
  const put = (name, v) => (out[slot[name]] = clamp(v))
  const k = rest.leg / 0.7655
  const face = new Vector3(0, 0, 1).applyQuaternion(W.Spine1)
  const pelvis = new Vector3(0, 0, 1).applyQuaternion(W.Hips)
  const trunk = rest.at.Spine2.distanceTo(rest.at.Hips)
  const lean = clamp(flat(at.Spine2, at.Hips) / trunk)
  const high = ease(0.17 * k, 0.32 * k, at.Hips.y)
  const down = clamp(-face.y)
  const up = clamp(face.y)
  let carried = 0
  let lifted = 0
  let behind = 0
  for (const [s, side] of [
    ['L', 'Left'],
    ['R', 'Right'],
  ]) {
    const [S, E, H] = ['Arm', 'ForeArm', 'Hand'].map((n) => at[side + n])
    const bend = clamp(angle(S, E, H) / 2.4)
    const floor = ease(0.17 * k, 0.09 * k, H.y)
    const stands = floor * ease(0.1, 0.25, S.y - H.y)
    const load = stands * lean * (0.2 + 0.8 * high)
    carried = Math.max(carried, load)
    // a hand that lies on the floor or on a leg has nothing to hold
    const free = (1 - stands) * (resting[`a${s}`] ? 0.12 : 1 - 0.95 * floor)
    const reach = clamp(flat(S, H) / rest.arm)
    const raised = ease(-0.15, 0.25, H.y - S.y)
    put(`triceps${s}`, load * (0.4 + 0.6 * Math.sin(bend * Math.PI * 0.6)) + free * raised * 0.25)
    put(`biceps${s}`, load * 0.2 + free * (0.65 * bend ** 1.5 + 0.12 * reach))
    put(
      `shoulder${s}`,
      load * 0.8 + free * (0.6 * reach * ease(-0.3, 0, H.y - S.y) + 0.35 * raised),
    )
    put(`forearm${s}`, load * 0.7 + free * 0.35 * bend)

    const [T, K, F] = ['UpLeg', 'Leg', 'Foot'].map((n) => at[side + n])
    const other = at[side === 'Left' ? 'RightFoot' : 'LeftFoot']
    const knee = clamp(angle(T, K, F) / 2.2)
    const foot = ease(0.22 * k, 0.13 * k, F.y)
    const far = flat(F, at.Hips)
    const share =
      other.y > 0.2 * k
        ? 1
        : clamp((flat(other, at.Hips) + 0.06) / (far + flat(other, at.Hips) + 0.12)) * 1.3
    const weight = foot * high * share * (K.y > 0.12 * k ? 1 : 0.35)
    const away = F.clone().sub(T)
    const flexed = clamp(away.dot(pelvis) / rest.leg + 0.05)
    const back = clamp(-away.dot(pelvis) / rest.leg - 0.02)
    const hangs = (1 - foot) * clamp(far / rest.leg) * (F.y > 0.1 ? 1 : 0)
    // on the back with the hips up, as in the bridge
    const arch = up * high * foot * ease(0.35 * k, 0.15 * k, at.Spine2.y)
    lifted = Math.max(lifted, hangs * flexed)
    behind = Math.max(behind, hangs * back)
    put(
      `thigh${s}`,
      weight * (0.25 + 0.75 * Math.sin(knee * Math.PI * 0.55)) +
        hangs * flexed * (1.1 - knee * 0.6) +
        load * 0.4,
    )
    put(`hamstring${s}`, weight * 0.25 + hangs * back + arch * 0.7)
    put(`seat${s}`, weight * (0.2 + 0.5 * flexed) + hangs * back + arch * 0.9)
    const heel = ease(
      0.01,
      0.06,
      F.y - at[`${side}ToeBase`].y - (rest.at[`${side}Foot`].y - rest.at[`${side}ToeBase`].y),
    )
    put(`calf${s}`, weight * (0.25 + 0.75 * heel) + hangs * 0.35)
  }
  // leaning back with nothing behind the back, or held between hands and feet
  const holds = up * lean * ease(0.2 * k, 0.34 * k, at.Spine2.y) * (1 - carried)
  put('belly', carried * down * 0.9 + lifted * 0.9 + holds * 0.9)
  put('chest', carried * 0.8)
  put(
    'back',
    behind * 0.8 +
      down * (1 - high) * ease(0.13 * k, 0.3 * k, at.Spine2.y) * (1 - carried * 0.6) +
      lean * down * high * (1 - carried) * 0.6,
  )
  return out
}

/** One number for the face: how hard the whole body works. */
export const strain = (work) => {
  const top = Array.from(work).sort((a, b) => b - a)
  return clamp((top[0] + top[1] + top[2] + top[3]) / 4)
}
