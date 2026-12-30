import { Quaternion, Vector3 } from 'three'

/**
 * Keeps the hands out of the body. The legs and the trunk are followed as a few hundred points of the
 * real clothes and skin, each with the way out; an arm that comes into them is pushed along the surface
 * the way a real one would slide over it.
 */
const PARTS = [
  [
    'legL',
    /^Left(UpLeg|Leg|Foot|ToeBase)$/,
    [
      ['LeftUpLeg', 'LeftLeg'],
      ['LeftLeg', 'LeftFoot'],
      ['LeftFoot', 'LeftToeBase'],
    ],
    0.1,
  ],
  [
    'legR',
    /^Right(UpLeg|Leg|Foot|ToeBase)$/,
    [
      ['RightUpLeg', 'RightLeg'],
      ['RightLeg', 'RightFoot'],
      ['RightFoot', 'RightToeBase'],
    ],
    0.1,
  ],
  ['trunk', /^(Hips|Spine|Spine1|Spine2)$/, [['Hips', 'Spine2']], 0.2],
]
const GRID = 0.036
const WIDE = 0.022 ** 2

/** Points of the surface, evenly spread, with the bones that carry them, from what `makeProbes` reads. */
export function makeSurface(list, rest) {
  const out = {}
  const taken = new Set()
  const parts = {}
  for (const [[p, by, c], main, normals, i] of list) {
    const part = (parts[main] ??= PARTS.find(([, r]) => r.test(main))?.[0] ?? 'none')
    if (part === 'none') continue
    const n = new Vector3().fromBufferAttribute(normals, i)
    // a cell holds two points when they look different ways: both sides of something thin
    const key = `${part}${[p.x, p.y, p.z].map((v) => Math.round(v / GRID)).join()}${n.x > 0}${n.z > 0}`
    if (taken.has(key)) continue
    taken.add(key)
    const sum = Object.values(by).reduce((a, b) => a + b, 0)
    ;(out[part] ??= []).push({
      out: p.clone().sub(c),
      n,
      main,
      from: p.clone().sub(rest.at[main]),
      bones: Object.entries(by).map(([b, w]) => [b, w / sum, c.clone().sub(rest.at[b])]),
    })
  }
  return out
}

const v = new Vector3()
const q = new Quaternion()
/** Where a point of the skin is now; leaves its turn in `q`. The same sum as in skin.js. */
function follow({ out, bones }, W, at, to) {
  to.set(0, 0, 0)
  q.set(0, 0, 0, 0)
  let first = null
  for (const [bone, w, off] of bones) {
    const b = W[bone]
    to.addScaledVector(v.copy(off).applyQuaternion(b).add(at[bone]), w)
    first ??= b
    const s = first.dot(b) < 0 ? -w : w
    q.set(q.x + b.x * s, q.y + b.y * s, q.z + b.z * s, q.w + b.w * s)
  }
  return to.add(v.copy(out).applyQuaternion(q.normalize()))
}

const p = new Vector3()
const REACH = 0.23 ** 2
/**
 * A part of the body in the pose `s`, as numbers: place and way out of every point near one of the
 * places in `by`, and which point it is.
 */
function posed(points, s, by, reach = REACH) {
  const a = []
  const which = []
  points.forEach((x, i) => {
    // roughly first, with one bone: most of the body is far away
    p.copy(x.from).applyQuaternion(s.W[x.main]).add(s.at[x.main])
    if (by.every((c) => c.distanceToSquared(p) > reach)) return
    follow(x, s.W, s.at, p)
    v.copy(x.n).applyQuaternion(q)
    a.push(p.x, p.y, p.z, v.x, v.y, v.z)
    which.push(i)
  })
  return Object.assign(Float32Array.from(a), { which })
}

const way = new Vector3()
let nearest = 0
/**
 * How deep a point is under the surface (less than 0: over it), and in `way` the way out. Nothing in
 * a leg is farther than `far` (squared) from its skin.
 */
function depth(a, { x, y, z }, far = 0.0144) {
  let min = Infinity
  for (let i = 0; i < a.length; i += 6) {
    const d = (x - a[i]) ** 2 + (y - a[i + 1]) ** 2 + (z - a[i + 2]) ** 2
    if (d < min) [min, nearest] = [d, i / 6]
  }
  if (min > far) return -1
  // a smooth surface through the points around: no edges, so nothing that slides over it jumps
  let [f, sum] = [0, 0]
  way.set(0, 0, 0)
  for (let i = 0; i < a.length; i += 6) {
    const [dx, dy, dz] = [x - a[i], y - a[i + 1], z - a[i + 2]]
    const d = dx * dx + dy * dy + dz * dz - min
    if (d > 5 * WIDE) continue
    const w = Math.exp(-d / WIDE)
    f += w * (dx * a[i + 3] + dy * a[i + 4] + dz * a[i + 5])
    way.x += w * a[i + 3]
    way.y += w * a[i + 4]
    way.z += w * a[i + 5]
    sum += w
  }
  way.normalize()
  return -f / sum
}

const seg = new Vector3()
const near = (s, from, [a, b]) => {
  seg.copy(s.at[b]).sub(s.at[a])
  const t = Math.max(0, Math.min(1, v.copy(from).sub(s.at[a]).dot(seg) / seg.lengthSq()))
  return v.copy(s.at[a]).addScaledVector(seg, t).distanceTo(from)
}

/** The parts of the body in the pose `s` that the arm of a side could touch. */
export function around(s, surface, side, k) {
  const knuckles = s.at[`${side}HandMiddle1`]
  const middle = s.at[`${side}ForeArm`].clone().lerp(s.at[`${side}Hand`], 0.6)
  return PARTS.filter(
    ([, , bars, r]) =>
      Math.min(...bars.map((b) => near(s, knuckles, b))) < (r + 0.13) * k ||
      Math.min(...bars.map((b) => near(s, middle, b))) < (r + 0.13) * k,
  )
    .map(([name]) => [name, posed(surface[name], s, [knuckles, middle])])
    .filter(([, a]) => a.length)
}

/**
 * What pushes an arm out of the body: `hand` and `elbow` are ways, `turn` turns the hand flat onto the
 * surface, `most` is the deepest point. Soft clothes and skin give way by `soft`. `points` keeps only
 * those near the body for the next time.
 */
export function pushOf(s, side, parts, points, soft = 0.003) {
  const sum = { hand: new Vector3(), elbow: new Vector3(), turn: new Vector3(), most: 0 }
  const [wrist, elbow] = [s.at[`${side}Hand`], s.at[`${side}ForeArm`]]
  let [all, arm, span] = [0, 0, 0]
  const at = new Vector3()
  const aside = new Vector3(side === 'Left' ? 1 : -1, 0, 0).applyQuaternion(s.W.Hips)
  const each = (kind, use) => {
    points[kind] = points[kind].filter((x) => {
      follow(x, s.W, s.at, at)
      let close = false
      for (const [name, a] of parts) {
        const d = depth(a, at, name === 'trunk' ? 0.03 : undefined) - soft
        close ||= d > -0.045
        if (d <= 0) continue
        if (way.y < 0 && at.y < 0.13) {
          // under a body that lies on the floor there is no way down, only to the side
          way.addScaledVector(aside, -1.6 * way.y)
          way.y *= 0.1
        } else if (name === 'trunk') {
          // deep in the trunk: around it on the side of the arm, not through to the other one
          way.addScaledVector(aside, Math.min(1.2, Math.max(0, d - 0.02) * 30))
        }
        // out of a leg rather upwards: the hands lie on the legs
        else way.y += Math.min(0.8, d * 16) * Math.max(0, Math.min(1, 0.5 + way.y * 2))
        way.normalize()
        sum.most = Math.max(sum.most, d)
        use(d)
      }
      return close
    })
  }
  each('hand', (d) => {
    sum.hand.addScaledVector(way, d * d)
    all += d
    v.copy(at).sub(wrist)
    span += d * v.lengthSq()
    sum.turn.addScaledVector(v.cross(way), d * d)
  })
  const l = elbow.distanceTo(wrist)
  each('fore', (d) => {
    const t = Math.max(0, Math.min(1, at.distanceTo(elbow) / l))
    sum.hand.addScaledVector(way, d * d * t)
    sum.elbow.addScaledVector(way, d * d * (1 - t))
    all += d * t
    arm += d * (1 - t)
  })
  if (all) sum.hand.divideScalar(all)
  if (arm) sum.elbow.divideScalar(arm)
  if (span) sum.turn.divideScalar(span)
  return sum
}

/** How far above a leg the hand of a side is held, or 0 if it does not lie over one. */
export function gapOf(s, probes, side, parts) {
  let gap = 0.12
  const at = new Vector3()
  for (const x of probes[`hand${side[0]}`]) {
    follow(x, s.W, s.at, at)
    for (const [name, a] of parts) {
      if (name === 'trunk') continue
      const d = -depth(a, at)
      if (d < gap && way.y > 0.6) gap = d
    }
  }
  return gap < 0.12 ? gap : 0
}

/** The other leg where the leg of a side could touch it. */
export function beside(s, surface, side) {
  const other = side === 'Left' ? 'Right' : 'Left'
  const by = ['UpLeg', 'Leg', 'Foot'].flatMap((n, i, all) => {
    const [a, b] = [s.at[side + n], s.at[side + (all[i + 1] ?? 'ToeBase')]]
    return [a.clone().lerp(b, 0.5), b]
  })
  return posed(surface[`leg${other[0]}`], s, by, 0.028)
}

/** What pushes a leg out of the other one: ways for the `foot` and the `knee`. */
export function pushOfLeg(s, side, a, points, soft = 0.005) {
  const sum = { foot: new Vector3(), knee: new Vector3(), most: 0 }
  if (!a.length) return sum
  let [foot, knee] = [0, 0]
  const at = new Vector3()
  const each = (kind, from, to, share) => {
    const [o, e] = [s.at[side + from], s.at[side + to]]
    const l = o.distanceTo(e)
    points[kind] = points[kind].filter((x) => {
      follow(x, s.W, s.at, at)
      const d = depth(a, at) - soft
      if (d <= 0) return d > -0.05
      // the floor is below: what is pushed down can only go aside, the other leg goes up
      if (at.y < 0.12 && way.y < 0) way.y *= 0.15
      sum.most = Math.max(sum.most, d)
      const [f, k] = share(Math.max(0, Math.min(1, at.distanceTo(o) / l)))
      sum.foot.addScaledVector(way, d * d * f)
      sum.knee.addScaledVector(way, d * d * k)
      foot += d * f
      knee += d * k
      return true
    })
  }
  each('thigh', 'UpLeg', 'Leg', (t) => [0, t])
  each('shin', 'Leg', 'Foot', (t) => [t, 1 - t])
  each('foot', 'Foot', 'ToeBase', () => [1, 0])
  each('toe', 'Foot', 'ToeBase', () => [1, 0])
  if (foot) sum.foot.divideScalar(foot)
  if (knee) sum.knee.divideScalar(knee)
  return sum
}

/** The bone that a hand rests on in a still pose, if it touches a leg. */
export function restsOn(s, probes, surface, side, parts) {
  let best = 0.022
  let bone = null
  const at = new Vector3()
  for (const x of probes[`hand${side[0]}`]) {
    follow(x, s.W, s.at, at)
    for (const [name, a] of parts) {
      if (name === 'trunk') continue
      const d = -depth(a, at)
      if (d < best && d !== 1) [best, bone] = [d, surface[name][a.which[nearest]].main]
    }
  }
  return bone
}
