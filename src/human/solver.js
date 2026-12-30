import { Euler, Matrix4, Quaternion, Vector3 } from 'three'

/**
 * Turns a described pose into joint rotations. In the rest pose every bone frame
 * is parallel to the world, so a bone's world rotation simply says where the rest
 * directions went. The person faces +z, the left side is +x, the floor is y = 0.
 */
const RAD = Math.PI / 180
const V = (a) => new Vector3(...a)
const euler = ([p = 0, y = 0, r = 0]) =>
  new Quaternion().setFromEuler(new Euler(p * RAD, y * RAD, r * RAD, 'YXZ'))
const m4 = new Matrix4()
const X = new Vector3()
const Y = new Vector3()
const Z = new Vector3()

/** Rotation taking the frame (a, n) to the frame (b, m): a goes exactly to b, n as close as possible to m. */
const basis = (d, n) => {
  Y.copy(d).normalize()
  X.copy(n).addScaledVector(Y, -n.dot(Y)).normalize()
  Z.crossVectors(X, Y)
  return new Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, Z))
}
export const align = (a, n, b, m) => basis(b, m).multiply(basis(a, n).invert())

export function makeRest(bones) {
  const at = {}
  const index = {}
  const end = {}
  bones.forEach((b, i) => {
    at[b.name] = V(b.head)
    index[b.name] = i
    end[b.name] = V(b.tail)
  })
  const dir = (a, b) => at[b].clone().sub(at[a])
  const rest = { at, end, index, bones, limb: {}, k: 1 }
  for (const [s, side] of [
    ['L', 'Left'],
    ['R', 'Right'],
  ]) {
    const u = dir(`${side}Arm`, `${side}ForeArm`)
    const f = dir(`${side}ForeArm`, `${side}Hand`)
    const across = dir(`${side}HandPinky1`, `${side}HandIndex1`)
    const fingers = dir(`${side}Hand`, `${side}HandMiddle1`)
    // out of the palm
    const palm = new Vector3().crossVectors(fingers, across).normalize()
    if (s === 'R') palm.negate()
    const th = dir(`${side}UpLeg`, `${side}Leg`)
    const sh = dir(`${side}Leg`, `${side}Foot`)
    rest.limb[s] = {
      side,
      u,
      f,
      un: new Vector3().crossVectors(u, f).normalize(),
      lu: u.length(),
      lf: f.length(),
      fingers: fingers.normalize(),
      palm,
      across: across.normalize(),
      th,
      sh,
      thn: new Vector3().crossVectors(th, new Vector3(0, 0, -1)).normalize(),
      lt: th.length(),
      ls: sh.length(),
      toe: new Vector3(at[`${side}ToeBase`].x - at[`${side}Foot`].x, 0, 1).setX(0).normalize(),
    }
  }
  rest.mid = at.LeftUpLeg.clone().add(at.RightUpLeg).multiplyScalar(0.5)
  rest.leg = rest.limb.L.lt + rest.limb.L.ls
  rest.arm = rest.limb.L.lu + rest.limb.L.lf
  return rest
}

const SOFT = 0.025
/**
 * The last few percent of the length are given up softly, a limb pulled quite straight would snap.
 * `more`: how much further than its goal it reaches out, so that what is straight stays straight.
 */
const spare = (len, full) => {
  const near = full * (1 - SOFT)
  if (len <= near) return 0
  return near - full * SOFT * Math.log(Math.max(0.02, (full - len) / (full * SOFT))) - len
}
/** The `more` for a limb that is stretched to `len` now. */
export const stretch = (len, l1, l2) => spare(Math.min(len, l1 + l2), l1 + l2)

/** Where the middle joint goes, for a target `t`, two lengths and a hint `pole`. */
export function twoBone(from, t, l1, l2, pole, more = 0) {
  const d = t.clone().sub(from)
  const full = l1 + l2
  const near = full * (1 - SOFT)
  const far = d.length() + more
  const len = far <= near ? far : full - full * SOFT * Math.exp((near - far) / (full * SOFT)) - 1e-6
  d.normalize()
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len))))
  const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize()
  const up = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(p, Math.sin(a))
  const end = from.clone().addScaledVector(d, len)
  const low = end.sub(from.clone().addScaledVector(up, l1)).normalize()
  return [up, low]
}

/** How far a palm turns up or down without the help of the shoulder. */
const TURN = 1.15
/** The turn of `q` around `axis`, in radians from -π to π. */
function twistOf(q, axis) {
  const t = 2 * Math.atan2((q.x * axis.x + q.y * axis.y + q.z * axis.z) / axis.length(), q.w)
  return t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t
}

const SPINE = [
  ['Spine', 0.34],
  ['Spine1', 0.33],
  ['Spine2', 0.33],
]
const CLOSED = [-7, -2, 5, 13]
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky']

/** Finger shapes: [knuckle, middle, tip] bend in degrees and a spread for each finger, then the thumb. */
export const GRIPS = {
  relax: { all: [18, 24, 14], spread: 4, thumb: [8, 6, 10, 8] },
  flat: { all: [0, 2, 1], thumb: [0, 0, 0, 0] },
  wide: { all: [0, 2, 1], spread: 11, thumb: [0, 0, 0, 0, 14] },
  fist: { all: [78, 96, 60], thumb: [34, 30, 38, 34] },
  chin: {
    Index: [44, 58, 32],
    Middle: [10, 14, 8],
    Ring: [12, 16, 8],
    Pinky: [14, 18, 8],
    thumb: [22, 16, 14, 22],
  },
  hold: { all: [48, 62, 34], thumb: [22, 24, 22, 18] },
}

/**
 * `grip`: per finger [knuckle, middle, tip, spread]; `thumb`: [across the palm, turn, middle, tip, away in the plane of the hand].
 * Works in the rest frame of the hand, so it is independent of where the hand is.
 */
export function bendFingers(rest, s, grip, out) {
  const l = rest.limb[s]
  const g = typeof grip === 'string' ? GRIPS[grip] : grip
  const sign = s === 'L' ? 1 : -1
  FINGERS.forEach((name, i) => {
    const [a, b, c, own] = g[name] ?? g.all
    const at = (n) => rest.at[`${l.side}Hand${name}${n}`]
    const d = at(2).clone().sub(at(1)).normalize()
    // bends towards the palm around an axis across the finger
    const axis = new Vector3().crossVectors(d, l.palm).normalize()
    // the fingers of a hand at rest are a little open: 0 is side by side
    const spread = CLOSED[i] + (own ?? (1.5 - i) * (g.spread ?? 0))
    const flex = (deg) => new Quaternion().setFromAxisAngle(axis, deg * RAD)
    const side = new Quaternion().setFromAxisAngle(l.palm, sign * spread * RAD)
    out[`${l.side}Hand${name}1`] = side.multiply(flex(a - 12))
    out[`${l.side}Hand${name}2`] = flex(b - 14)
    out[`${l.side}Hand${name}3`] = flex(c - 4)
  })
  const [across = 0, turn = 0, mid = 0, tip = 0, out_ = 0] = g.thumb ?? []
  const at = (n) => rest.at[`${l.side}HandThumb${n}`]
  const d = at(2).clone().sub(at(1)).normalize()
  const d2 = at(3).clone().sub(at(2)).normalize()
  const side = new Vector3().crossVectors(l.palm, l.fingers).multiplyScalar(1).normalize()
  const hinge = new Vector3().crossVectors(d2, l.across.clone().multiplyScalar(-1)).normalize()
  out[`${l.side}HandThumb1`] = new Quaternion()
    .setFromAxisAngle(l.fingers, -sign * across * RAD)
    .multiply(new Quaternion().setFromAxisAngle(l.palm, sign * out_ * RAD))
    .multiply(new Quaternion().setFromAxisAngle(d, sign * turn * RAD))
  out[`${l.side}HandThumb2`] = new Quaternion().setFromAxisAngle(hinge, mid * RAD)
  out[`${l.side}HandThumb3`] = new Quaternion().setFromAxisAngle(hinge, tip * RAD)
  return side
}

/**
 * Lengths in poses are written for the woman (leg 0.77 m, arm 0.42 m) and scaled to the person.
 * Returns world rotations by bone, the position of the hips and the pinned limbs.
 */
export function solve(spec, rest) {
  const k = rest.leg / 0.7655
  const W = {}
  const at = {}
  const local = {}
  const P = (a) => V(a).multiplyScalar(k)
  const chain = (name, parent, q) => {
    W[name] = q
    at[name] = rest.at[name].clone().sub(rest.at[parent]).applyQuaternion(W[parent]).add(at[parent])
  }
  const pel = euler(spec.pel ?? [])
  W.Hips = pel
  at.Hips = P([spec.x ?? 0, ...spec.hip]).add(
    rest.at.Hips.clone().sub(rest.mid).applyQuaternion(pel),
  )
  let prev = 'Hips'
  SPINE.forEach(([name, part], i) => {
    const s = spec.spines?.[i] ?? (spec.sp ?? [0, 0, 0]).map((v) => v * part)
    chain(name, prev, W[prev].clone().multiply(euler(s)))
    prev = name
  })
  const hd = spec.hd ?? [0, 0, 0]
  const nk = spec.nk ?? hd.map((v) => v * 0.45)
  chain('Neck', 'Spine2', W.Spine2.clone().multiply(euler(nk)))
  chain('Head', 'Neck', W.Neck.clone().multiply(euler(hd.map((v, i) => v - (spec.nk ? 0 : nk[i])))))

  const pins = {}
  for (const s of ['L', 'R']) {
    const l = rest.limb[s]
    const mirror = s === 'R' ? -1 : 1
    const side = l.side
    // ---- arm. A shared description is written for the left side and mirrored.
    const own = spec[`a${s}`]
    const m = own ? 1 : mirror
    const a = own ?? spec.a ?? { u: [0.12, -1, 0], f: [0.05, -1, 0.12] }
    const vec = (v) => V([v[0] * m, v[1], v[2]])
    const frame = a.on === 'chest' ? W.Spine2 : null
    const dirOf = (v) => (frame ? vec(v).applyQuaternion(frame) : vec(v)).normalize()
    chain(`${side}Shoulder`, 'Spine2', W.Spine2.clone())
    const pole = a.el ? dirOf(a.el) : new Vector3(0.3 * mirror, -0.4, -1).applyQuaternion(W.Spine2)
    // where the wrist is: from the middle of the hips on the floor or, `by: 'head'`, from the head
    const goal = a.h && P([a.h[0] * m, a.h[1], a.h[2]])
    if (a.by === 'head') goal.add(at.Head)
    let up
    let low
    for (let i = 0; i < 3; i++) {
      chain(`${side}Arm`, `${side}Shoulder`, W[`${side}Shoulder`])
      if (a.h) [up, low] = twoBone(at[`${side}Arm`], goal, l.lu, l.lf, pole)
      else {
        up = dirOf(a.u)
        low = dirOf(a.f ?? a.u)
        if (a.meet) {
          // palms meet in the middle whatever the width of the shoulders
          const back = W.Spine2.clone().invert()
          const mid = at[`${side}Arm`].clone().sub(at.Spine2).applyQuaternion(back)
          const x = mid.x + up.clone().applyQuaternion(back).x * l.lu
          const f = low.applyQuaternion(back)
          const across = Math.max(-0.95, Math.min(0.95, (mirror * a.meet * k - x) / l.lf))
          const rest_ = Math.sqrt((1 - across * across) / (f.y * f.y + f.z * f.z))
          low.set(across, f.y * rest_, f.z * rest_).applyQuaternion(W.Spine2)
        }
      }
      // the shoulder blade follows a raised arm
      const inChest = up.clone().applyQuaternion(W.Spine2.clone().invert())
      const lift = Math.max(0, inChest.y + 0.35) / 1.35
      const ahead = Math.max(0, inChest.z) * (1 - lift * 0.5)
      const q = new Quaternion()
        .setFromAxisAngle(new Vector3(0, 0, 1), mirror * (lift * 34 + (a.shrug ?? 0)) * RAD)
        .multiply(
          new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -mirror * ahead * 6 * RAD),
        )
      W[`${side}Shoulder`] = W.Spine2.clone().multiply(q)
    }
    const n = new Vector3().crossVectors(up, low)
    if (n.length() < 0.06) n.crossVectors(up, pole.clone().negate())
    n.normalize()
    const place = () => {
      W[`${side}Arm`] = align(l.u, l.un, up, n)
      chain(`${side}ForeArm`, `${side}Arm`, align(l.f, l.un, low, n))
      const fore = W[`${side}ForeArm`]
      if (!a.d && !a.p) return fore.clone()
      const d = a.d ? dirOf(a.d) : low
      const p = a.p ? dirOf(a.p) : l.palm.clone().applyQuaternion(fore)
      return align(l.fingers, l.palm, d, p)
    }
    let hand = place()
    // a forearm turns only so far; with a straight arm the rest of the turn comes from the shoulder
    const turned = twistOf(W[`${side}ForeArm`].clone().invert().multiply(hand), l.f)
    const over = turned - Math.max(-TURN, Math.min(TURN, turned))
    const straight = Math.max(0, Math.min(1, (up.dot(low) - 0.8) / 0.17))
    if (over && straight) {
      const line = up.clone().multiplyScalar(l.lu).addScaledVector(low, l.lf).normalize()
      const by = new Quaternion().setFromAxisAngle(line, over * straight)
      for (const x of [up, low, n]) x.applyQuaternion(by)
      hand = place()
    }
    chain(`${side}Hand`, `${side}ForeArm`, hand)
    bendFingers(rest, s, a.g ?? 'relax', local)
    if (a.h && !a.free)
      pins[`a${s}`] = { t: at[`${side}Hand`].clone(), q: hand, pole, rests: a.rests }

    // ---- leg
    const ownL = spec[`l${s}`]
    const ml = ownL ? 1 : mirror
    const g = ownL ?? spec.l
    const vl = (v) => V([v[0] * ml, v[1], v[2]]).normalize()
    chain(`${side}UpLeg`, 'Hips', W.Hips)
    // the knee points where the front of the pelvis goes when the thigh is lifted from standing
    const lifted = () =>
      new Vector3(0, 0, 1)
        .applyQuaternion(pel)
        .applyQuaternion(
          new Quaternion().setFromUnitVectors(
            new Vector3(0, -1, 0).applyQuaternion(pel),
            vl(g.th ?? [0, -1, 0]),
          ),
        )
    const kp = g.k ? vl(g.k) : g.a && g.t ? vl(g.t) : lifted()
    let th
    let sh
    if (g.a)
      [th, sh] = twoBone(at[`${side}UpLeg`], P([g.a[0] * ml, g.a[1], g.a[2]]), l.lt, l.ls, kp)
    else {
      th = vl(g.th)
      sh = vl(g.sh ?? g.th)
    }
    const nn = new Vector3().crossVectors(th, sh)
    if (nn.length() < 0.06) nn.crossVectors(th, kp.clone().negate())
    nn.normalize()
    W[`${side}UpLeg`] = align(l.th, l.thn, th, nn)
    chain(`${side}Leg`, `${side}UpLeg`, align(l.sh, l.thn, sh, nn))
    const front = new Vector3().crossVectors(nn, sh).multiplyScalar(-1)
    const toe = g.t ? vl(g.t) : front.clone()
    const upDir = g.s ? vl(g.s) : sh.clone().negate().addScaledVector(front, 0.25)
    chain(`${side}Foot`, `${side}Leg`, align(l.toe, new Vector3(0, 1, 0), toe, upDir))
    chain(
      `${side}ToeBase`,
      `${side}Foot`,
      W[`${side}Foot`]
        .clone()
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -(g.tb ?? 0) * RAD)),
    )
    if (g.a && !g.free)
      pins[`l${s}`] = { t: at[`${side}Foot`].clone(), q: W[`${side}Foot`], pole: kp }
  }
  // where on the mat the pose is done, so that hands and feet stay put from one pose to the next
  if (spec.z) {
    at.Hips.z += spec.z
    for (const id in pins) pins[id].t.z += spec.z
  }
  return { hips: at.Hips, ...toLocal(W, local, rest), pins }
}

function toLocal(W, local, rest) {
  const q = {}
  for (const b of rest.bones) {
    if (local[b.name]) q[b.name] = local[b.name]
    else
      q[b.name] =
        b.parent < 0 ? W[b.name] : W[rest.bones[b.parent].name].clone().invert().multiply(W[b.name])
  }
  return { q }
}

/** The same pose seen in a mirror: left becomes right. */
export function mirrored(p) {
  const other = (n) => n.replace(/Left|Right/, (s) => (s === 'Left' ? 'Right' : 'Left'))
  const flip = (r) => new Quaternion(r.x, -r.y, -r.z, r.w)
  const q = {}
  for (const n in p.q) q[other(n)] = flip(p.q[n])
  const pins = {}
  for (const n in p.pins) {
    const { t, q: r, pole, rests } = p.pins[n]
    pins[n[0] + (n[1] === 'L' ? 'R' : 'L')] = {
      t: new Vector3(-t.x, t.y, t.z),
      q: flip(r),
      pole: new Vector3(-pole.x, pole.y, pole.z),
      rests,
    }
  }
  return { hips: new Vector3(-p.hips.x, p.hips.y, p.hips.z), q, pins }
}

/** Where every joint is in a solved pose. */
export function jointsOf(p, rest) {
  const W = {}
  const at = {}
  for (const b of rest.bones) {
    if (b.parent < 0) {
      W[b.name] = p.q[b.name]
      at[b.name] = p.hips.clone()
      continue
    }
    const up = rest.bones[b.parent].name
    W[b.name] = W[up].clone().multiply(p.q[b.name])
    at[b.name] = rest.at[b.name].clone().sub(rest.at[up]).applyQuaternion(W[up]).add(at[up])
  }
  // the top of the head and the tips of hands and feet have no joint of their own
  const tip = (bone, len, dir) =>
    at[bone].clone().add(new Vector3(...dir).multiplyScalar(len).applyQuaternion(W[bone]))
  at.Crown = tip('Head', 0.12, [0, 1, 0])
  at.LeftToes = tip('LeftToeBase', 0.06, [0, 0, 1])
  at.RightToes = tip('RightToeBase', 0.06, [0, 0, 1])
  return at
}

/** Swing and turn of a rotation around `axis`. */
export function turnAround(q, axis) {
  const d = q.x * axis.x + q.y * axis.y + q.z * axis.z
  const t = new Quaternion(axis.x * d, axis.y * d, axis.z * d, q.w)
  if (t.lengthSq() < 1e-9) return new Quaternion()
  return t.normalize()
}
