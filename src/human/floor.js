import { Quaternion, Vector3 } from 'three'
import { makeSurface } from './contact'

/**
 * Keeps a body on top of the floor. A few hundred points of the real skin and clothes are followed;
 * where some of them would sink, that part of the body is lifted the way a person would do it.
 */
const PARTS = {
  Head: /^Head|Eye|Jaw/,
  Chest: /^(Spine1|Spine2|Neck|.*Shoulder)$/,
  Hips: /^(Hips|Spine)$/,
}
const LIMB = [
  [/Hand/, 'hand'],
  [/ForeArm/, 'fore'],
  [/Arm/, 'arm'],
  [/ToeBase/, 'toe'],
  [/Foot/, 'foot'],
  [/UpLeg/, 'thigh'],
  [/Leg/, 'shin'],
]
const partOf = (bone) => {
  for (const k in PARTS) if (PARTS[k].test(bone)) return k
  const side = bone.startsWith('Left') ? 'L' : 'R'
  return LIMB.find(([r]) => r.test(bone))[1] + side
}

/** Points spread over every part of the body, bound to the bones that carry them. */
export function makeProbes(model, rest) {
  const all = [...model.bones.map((b) => b.name), ...model.twist.map((t) => t.like)]
  const groups = {}
  const surface = []
  const seatY = rest.at.LeftUpLeg.y - 0.38 * rest.limb.L.lt
  for (const name of ['skin', 'top', 'bottom']) {
    const g = model.parts[name]
    if (!g) continue
    const pos = g.attributes.position
    const si = g.attributes.skinIndex
    const sw = g.attributes.skinWeight
    const centre = g.attributes.pivot
    for (let i = 0; i < pos.count; i++) {
      const by = {}
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k)
        if (w > 0.02) by[all[si.getComponent(i, k)]] = (by[all[si.getComponent(i, k)]] ?? 0) + w
      }
      const main = Object.keys(by).reduce((a, b) => (by[b] > by[a] ? b : a))
      const p = new Vector3().fromBufferAttribute(pos, i)
      // the seat hangs on the thigh bones, but it belongs to the trunk
      const part = /UpLeg/.test(main) && p.y > seatY ? 'Seat' : partOf(main)
      const point = [p, by, new Vector3().fromBufferAttribute(centre, i)]
      ;(groups[part] ??= []).push(point)
      surface.push([point, main, g.attributes.normal, i])
      // what a kneeling body stands on: the knee itself, not the lower end of the shin
      const side = /^(thigh|shin)([LR])$/.exec(part)?.[2]
      if (side) {
        const knee = rest.at[side === 'L' ? 'LeftLeg' : 'RightLeg'].y
        const ankle = rest.at[side === 'L' ? 'LeftFoot' : 'RightFoot'].y
        if (Math.abs(p.y - knee) < 0.11) (groups[`knee${side}`] ??= []).push(point)
        if (p.y < ankle + 0.25 * (knee - ankle)) (groups[`ankle${side}`] ??= []).push(point)
      }
    }
  }
  const probes = { surface: makeSurface(surface, rest) }
  for (const part in groups) {
    const list = groups[part]
    const want = /^[A-Z]/.test(part) ? 40 : /hand|shin|foot|thigh/.test(part) ? 26 : 18
    // the outermost points first: each new one is the farthest from those already taken
    const far = list.map(() => Infinity)
    let pick = 0
    probes[part] = []
    for (let n = 0; n < Math.min(want, list.length); n++) {
      const [p, by, c] = list[pick]
      const sum = Object.values(by).reduce((a, b) => a + b, 0)
      probes[part].push({
        out: p.clone().sub(c),
        bones: Object.entries(by).map(([bone, w]) => [bone, w / sum, c.clone().sub(rest.at[bone])]),
      })
      let best = -1
      for (let i = 0; i < list.length; i++) {
        far[i] = Math.min(far[i], list[i][0].distanceToSquared(p))
        if (far[i] > best) [best, pick] = [far[i], i]
      }
    }
  }
  return probes
}

const v = new Vector3()
const q = new Quaternion()
/** The lowest point of a part in a pose given by the turns `W` and places `at` of the bones. */
export function lowest(probes, part, W, at) {
  let low = Infinity
  for (const { out, bones } of probes[part] ?? []) {
    // the same sum as on the screen, see skin.js
    let y = 0
    let first = null
    q.set(0, 0, 0, 0)
    for (const [bone, w, off] of bones) {
      const b = W[bone]
      y += w * (v.copy(off).applyQuaternion(b).y + at[bone].y)
      first ??= b
      const s = first.dot(b) < 0 ? -w : w
      q.set(q.x + b.x * s, q.y + b.y * s, q.z + b.z * s, q.w + b.w * s)
    }
    y += v.copy(out).applyQuaternion(q.normalize()).y
    if (y < low) low = y
  }
  return low
}
