/**
 * A tiny 2D skeleton. A pose is a set of absolute segment angles (degrees,
 * 0 = right, 90 = up); forward kinematics turns it into joints, so limb
 * lengths never change and any two poses can be tweened.
 *
 * Side view: the figure faces right. Front view: N limbs are on the right of
 * the picture, F limbs on the left.
 */
export const LEN = {
  spine1: 26,
  spine2: 26,
  neck: 8,
  head: 10.5,
  upperArm: 27,
  forearm: 24,
  hand: 7,
  thigh: 42,
  shin: 39,
  foot: 13,
}

const RAD = Math.PI / 180
const dir = (deg) => [Math.cos(deg * RAD), Math.sin(deg * RAD)]
const move = (p, deg, len) => {
  const [x, y] = dir(deg)
  return [p[0] + x * len, p[1] + y * len]
}

/** Expands the short authoring form into a full numeric pose. The 3D person knows it by its `id`. */
export function pose(o) {
  const arm = (a) => [a[0], a[1], a[2] ?? a[1]]
  const armN = arm(o.arm ?? o.armN)
  const legN = o.leg ?? o.legN
  return {
    front: o.front ? 1 : 0,
    look: o.look ?? 1,
    t1: o.t[0],
    t2: o.t[1],
    n: o.t[2],
    armN,
    armF: o.armF ? arm(o.armF) : armN,
    legN,
    legF: o.legF ?? legN,
    lift: o.lift ?? 0,
  }
}

/** Left/right mirror: flips the picture for front views, swaps limbs for side views. */
export function mirror(p) {
  if (!p.front) return { ...p, armN: p.armF, armF: p.armN, legN: p.legF, legF: p.legN }
  const m = (a) => 180 - a
  return {
    ...p,
    look: -p.look,
    t1: m(p.t1),
    t2: m(p.t2),
    n: m(p.n),
    armN: p.armF.map(m),
    armF: p.armN.map(m),
    legN: p.legF.map(m),
    legF: p.legN.map(m),
  }
}

/** The still pose that a pose, moving or not, is closest to. */
export function nearest(pose) {
  let p = pose
  while (p.way) {
    const { path, k } = p.way
    if (path.stops) return path.stops[Math.round(k * (path.stops.length - 1))]
    p = k < 0.5 ? path.from : path.to
  }
  return p.id
}

const lerpAngle = (a, b, k) => {
  let d = (b - a) % 360
  if (d > 180) d -= 360
  if (d < -180) d += 360
  return a + d * k
}
const lerp = (a, b, k) => a + (b - a) * k

const ways = new WeakMap()
/** One object for every pair, so that the 3D figure works out its way between them only once. */
function wayOf(a, b) {
  let to = ways.get(a)
  if (!to) ways.set(a, (to = new Map()))
  if (!to.has(b)) to.set(b, { from: a, to: b })
  return to.get(b)
}

/** A pose on its way from `a` to `b`. The angles are for the flat figure, `way` is for the 3D one. */
export function mix(a, b, k) {
  if (k <= 0 || a === b) return a
  if (k >= 1) return b
  const arr = (x, y) => x.map((v, i) => lerpAngle(v, y[i], k))
  return {
    way: { path: wayOf(a, b), k },
    front: lerp(a.front, b.front, k),
    look: k < 0.5 ? a.look : b.look,
    t1: lerpAngle(a.t1, b.t1, k),
    t2: lerpAngle(a.t2, b.t2, k),
    n: lerpAngle(a.n, b.n, k),
    armN: arr(a.armN, b.armN),
    armF: arr(a.armF, b.armF),
    legN: arr(a.legN, b.legN),
    legF: arr(a.legF, b.legF),
    lift: lerp(a.lift, b.lift, k),
  }
}

const lines = new Map()
/**
 * The place `x` on one unbroken line through the poses `frames` (0 is the first one, 1 the second):
 * the body goes through them without stopping. `key` names the line.
 */
export function along(frames, x, key) {
  const i = Math.max(0, Math.min(frames.length - 2, Math.floor(x)))
  // exactly in one of the places `mix` gives the still pose itself, which must not be changed
  const near = mix(frames[i], frames[i + 1], x - i)
  if (!lines.has(key))
    lines.set(key, {
      from: frames[0],
      to: frames[frames.length - 1],
      stops: frames.map((f) => f.id),
      at: frames.map((_, n) => n),
    })
  return { ...near, way: { path: lines.get(key), k: x / (frames.length - 1) } }
}

/** Joints in a y-up space, standing on y = 0 and centred on x = 0. */
export function solve(p, breath = 0) {
  const f = p.front
  const hipW = 6.5 * f
  const shW = 12.5 * f
  const footLen = LEN.foot * (1 - 0.35 * f)

  const pelvis = [0, 0]
  const mid = move(pelvis, p.t1, LEN.spine1)
  const chest = move(mid, p.t2, LEN.spine2)
  const neck = move(chest, p.n, LEN.neck)
  const head = move(neck, p.n, LEN.head * 0.95)

  const limb = (root, a, l1, l2, l3) => {
    const j1 = move(root, a[0], l1)
    const j2 = move(j1, a[1], l2)
    return [root, j1, j2, move(j2, a[2], l3)]
  }
  const shoulderBase = move(chest, p.t2 + 180, 3)
  const armN = limb(move(shoulderBase, p.t2 - 90, shW), p.armN, LEN.upperArm, LEN.forearm, LEN.hand)
  const armF = limb(move(shoulderBase, p.t2 + 90, shW), p.armF, LEN.upperArm, LEN.forearm, LEN.hand)
  const legN = limb([hipW, 0], p.legN, LEN.thigh, LEN.shin, footLen)
  const legF = limb([-hipW, 0], p.legF, LEN.thigh, LEN.shin, footLen)

  const R = {
    hip: 9.5,
    mid: 8.6 + breath * 1.1,
    chest: 10 + breath * 0.9,
    head: LEN.head,
  }
  const contact = [
    [pelvis, R.hip],
    [mid, R.mid],
    [chest, R.chest - 1],
    [head, R.head],
    ...[armN, armF].flatMap((l) => [
      [l[1], 4],
      [l[2], 3],
      [l[3], 2.8],
    ]),
    ...[legN, legF].flatMap((l) => [
      [l[1], 6],
      [l[2], 4.4],
      [l[3], 3.2],
    ]),
  ]
  const floor = Math.min(...contact.map(([pt, r]) => pt[1] - r))
  const x0 = Math.min(...contact.map(([pt, r]) => pt[0] - r))
  const x1 = Math.max(...contact.map(([pt, r]) => pt[0] + r))
  const top = Math.max(...contact.map(([pt, r]) => pt[1] + r)) - floor + p.lift
  const cx = (x0 + x1) / 2
  const fix = (pt) => [pt[0] - cx, pt[1] - floor + p.lift]

  return {
    front: f,
    look: p.look,
    headAngle: p.n,
    chestAngle: p.t2,
    hipAngle: p.t1,
    R,
    pelvis: fix(pelvis),
    mid: fix(mid),
    chest: fix(chest),
    neck: fix(neck),
    head: fix(head),
    armN: armN.map(fix),
    armF: armF.map(fix),
    legN: legN.map(fix),
    legF: legF.map(fix),
    width: x1 - x0,
    height: top,
  }
}

const r1 = (v) => Math.round(v * 10) / 10

/** Outline of a tapered capsule (screen space, y down). */
export function capsule(a, b, ra, rb) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const pt = (p, r, s) => `${r1(p[0] + nx * r * s)} ${r1(-(p[1] + ny * r * s))}`
  return (
    `M${pt(a, ra, 1)}L${pt(b, rb, 1)}A${rb} ${rb} 0 0 1 ${pt(b, rb, -1)}` +
    `L${pt(a, ra, -1)}A${ra} ${ra} 0 0 1 ${pt(a, ra, 1)}Z`
  )
}

/** Smooth torso running through pelvis, waist and chest. */
export function torso(j) {
  const { pelvis: a, mid: m, chest: b, front: f, R } = j
  const c = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2]
  const hip = R.hip + 3 * f
  const waist = R.mid + 1 * f
  const chest = R.chest + 5.5 * f
  const left = []
  const right = []
  const N = 12
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const q = 1 - t
    const x = q * q * a[0] + 2 * q * t * c[0] + t * t * b[0]
    const y = q * q * a[1] + 2 * q * t * c[1] + t * t * b[1]
    const dx = 2 * q * (c[0] - a[0]) + 2 * t * (b[0] - c[0])
    const dy = 2 * q * (c[1] - a[1]) + 2 * t * (b[1] - c[1])
    const l = Math.hypot(dx, dy) || 1
    let w = t < 0.5 ? lerp(hip, waist, smooth(t * 2)) : lerp(waist, chest, smooth(t * 2 - 1))
    if (t > 0.86) w *= lerp(1, 0.86, (t - 0.86) / 0.14)
    left.push(`${r1(x - (dy / l) * w)} ${r1(-(y + (dx / l) * w))}`)
    right.unshift(`${r1(x + (dy / l) * w)} ${r1(-(y - (dx / l) * w))}`)
  }
  const e = chest * 0.86
  return `M${left.join('L')}A${r1(e)} ${r1(e * 0.62)} ${r1(-j.chestAngle + 90)} 0 1 ${right.join('L')}A${r1(hip)} ${r1(hip * 0.5)} ${r1(-j.hipAngle + 90)} 0 1 ${left[0]}Z`
}
const smooth = (t) => t * t * (3 - 2 * t)

export const part = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]
