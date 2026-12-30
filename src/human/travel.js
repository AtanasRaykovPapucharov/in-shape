import { Quaternion, Vector3 } from 'three'
import { around, beside, gapOf, pushOf, pushOfLeg, restsOn } from './contact'
import { lowest } from './floor'
import { align, stretch, twoBone } from './solver'
import { along } from './ways'

/**
 * Movement between solved poses. Hands and feet that carry weight stay where they are or take a step;
 * the rest flows in one continuous curve through all the places on the way.
 */
const LIMBS = [
  ['aL', 'Left', ['Shoulder', 'Arm', 'ForeArm', 'Hand']],
  ['aR', 'Right', ['Shoulder', 'Arm', 'ForeArm', 'Hand']],
  ['lL', 'Left', ['', 'UpLeg', 'Leg', 'Foot']],
  ['lR', 'Right', ['', 'UpLeg', 'Leg', 'Foot']],
]
const Y = new Vector3(0, 1, 0)
const X = new Vector3(1, 0, 0)
const clamp = (x) => Math.max(0, Math.min(1, x))
/** Starts and stops without a jerk, like a hand that reaches for something. */
export const glide = (x) => {
  const t = clamp(x)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

/** World turns and places of all bones. */
export function spread(q, hips, rest) {
  const W = {}
  const at = {}
  for (const b of rest.bones) {
    if (b.parent < 0) {
      W[b.name] = q[b.name].clone()
      at[b.name] = hips.clone()
    } else {
      const up = rest.bones[b.parent].name
      W[b.name] = W[up].clone().multiply(q[b.name])
      at[b.name] = rest.at[b.name].clone().sub(rest.at[up]).applyQuaternion(W[up]).add(at[up])
    }
  }
  return { W, at }
}
function follow(s, rest, from) {
  // recomputes the bones hanging on `from`
  const moved = new Set([from])
  for (const b of rest.bones) {
    if (b.parent < 0) continue
    const up = rest.bones[b.parent].name
    if (!moved.has(up) && !moved.has(b.name)) continue
    if (b.name !== from) s.W[b.name].copy(s.W[up]).multiply(s.q[b.name])
    s.at[b.name].copy(rest.at[b.name]).sub(rest.at[up]).applyQuaternion(s.W[up]).add(s.at[up])
    moved.add(b.name)
  }
}

const limbOf = (rest, id) => {
  const l = rest.limb[id[1]]
  return id[0] === 'a' ? [l.u, l.f, l.un, l.lu, l.lf] : [l.th, l.sh, l.thn, l.lt, l.ls]
}
/** The axis the elbow or the knee bends around; unlike the way it points, it never flips over. */
const hingeOf = (s, rest, [id, side, names]) =>
  limbOf(rest, id)[2]
    .clone()
    .applyQuaternion(s.W[side + names[1]])
const moreOf = (s, rest, limb) => {
  const [, , , l1, l2] = limbOf(rest, limb[0])
  return stretch(s.at[limb[1] + limb[2][3]].distanceTo(s.at[limb[1] + limb[2][1]]), l1, l2)
}
/** Turns one bone and everything that hangs on it. */
function setTurn(s, rest, bone, w) {
  const up = rest.bones[rest.bones[rest.index[bone]].parent]?.name
  s.q[bone] = up ? s.W[up].clone().invert().multiply(w) : w.clone()
  s.W[bone].copy(w)
  follow(s, rest, bone)
}
/** Bends one arm or leg around its hinge `n` so that its end comes to `t`, turned as `turn`. */
function reach(s, rest, [id, side, names], t, turn, n, more) {
  const [r1, r2, rn, l1, l2] = limbOf(rest, id)
  const [, a, b, c] = names.map((x) => side + x)
  const d = t.clone().sub(s.at[a]).normalize()
  const hinge = n.clone().addScaledVector(d, -n.dot(d)).normalize()
  const [up, low] = twoBone(
    s.at[a],
    t,
    l1,
    l2,
    new Vector3().crossVectors(d, hinge),
    more ?? stretch(s.at[a].distanceTo(s.at[c]), l1, l2),
  )
  setTurn(s, rest, a, align(r1, rn, up, hinge))
  setTurn(s, rest, b, align(r2, rn, low, hinge))
  setTurn(s, rest, c, turn)
}
/** Where a hand has to be: one that rests on a leg goes with the leg. */
function spotOf(s, { t, q, n, on }) {
  if (!on) return { t, q, n }
  const w = s.W[on.bone]
  return {
    t: on.t.clone().applyQuaternion(w).add(s.at[on.bone]),
    q: w.clone().multiply(on.q),
    n,
  }
}
/** `reach` for a goal; a leg on its knee bends so that the knee stays in its place. */
function toward(s, rest, { limb, t, q, n, knee, more }) {
  let hinge = n
  if (knee) {
    const from = s.at[limb[1] + limb[2][1]]
    const own = knee.clone().sub(from).cross(t.clone().sub(from))
    // the more the leg is bent, the better the knee tells the way
    hinge = n
      .clone()
      .addScaledVector(own, own.dot(n) > 0 ? 40 : 0)
      .normalize()
  }
  reach(s, rest, limb, t, q, hinge, more)
}

/** A solved pose with everything the movement needs to know about it. */
export function stateOf(p, rest) {
  const s = { q: p.q, hips: p.hips, ...spread(p.q, p.hips, rest) }
  s.ends = {}
  for (const limb of LIMBS) {
    const c = limb[1] + limb[2][3]
    s.ends[limb[0]] = {
      t: s.at[c].clone(),
      q: s.W[c].clone(),
      n: hingeOf(s, rest, limb),
      held: Boolean(p.pins[limb[0]]),
      knee: s.at[limb[1] + limb[2][2]].clone(),
      more: moreOf(s, rest, limb),
      on: p.pins[limb[0]]?.on,
    }
    // a knee on the floor carries weight and stays where it is
    const e = s.ends[limb[0]]
    e.kneels = limb[0][0] === 'l' && e.held && e.t.y < 0.2 && e.knee.y < 0.1 && s.at.Hips.y < 0.55
  }
  s.pins = p.pins
  return s
}

/** Slope of a smooth curve that never overshoots its points. */
const slope = (d0, d1) => (d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1))
function curve(p0, p1, p2, p3, h0, h1, h2, s) {
  const d1 = (p2 - p1) / h1
  const m1 = h0 ? slope((p1 - p0) / h0, d1) : 0
  const m2 = h2 ? slope(d1, (p3 - p2) / h2) : 0
  const a = s * s
  const b = a * s
  return (
    p1 * (2 * b - 3 * a + 1) + m1 * h1 * (b - 2 * a + s) + p2 * (3 * a - 2 * b) + m2 * h1 * (b - a)
  )
}

const arc = new Quaternion()
/** From one direction to another along the shortest arc. */
const swing = (a, b, k) =>
  a.clone().applyQuaternion(new Quaternion().slerp(arc.setFromUnitVectors(a, b), k))

/** Trunk first, then the arms, the head last: nobody moves all joints at the same moment. */
const LEAD = [
  // the back bends link by link, from the pelvis up
  [/^Hips$/, 0.05],
  [/^Spine$/, 0.036],
  [/^Spine1$/, 0.016],
  [/^Spine2$/, -0.008],
  [/^Neck$/, -0.04],
  [/^Head$/, -0.07],
  [/Hand./, -0.06],
  [/Arm|Hand|Shoulder/, -0.03],
]
const leadOf = (n) => LEAD.find(([r]) => r.test(n))?.[1] ?? 0
const RIGHT = /^Right(Shoulder|Arm|ForeArm|Hand)/
/** Which part of its step a foot is at: two feet never move at once, the `first` one goes before. */
const phaseOf = (id, s, first) => clamp(id[1] === first ? s / 0.62 : (s - 0.38) / 0.62)
const upOf = (q) => new Vector3(0, 1, 0).applyQuaternion(q)
const soleDown = (q) => upOf(q).y > 0.75
/** Turns a foot over its toes: `by` radians up with the heel (or the instep, when it lies). */
function pitch(q, rest, side, by) {
  const toes = rest.limb[side[0]].toe.clone().applyQuaternion(q)
  const axis = new Vector3().crossVectors(toes, Y).negate()
  if (axis.lengthSq() < 1e-4) return q
  return new Quaternion().setFromAxisAngle(axis.normalize(), by).multiply(q)
}
function rollFoot(s, rest, goal, side, by) {
  if (by < 1e-4) return
  goal.q = pitch(goal.q, rest, side, by)
  // the ankle goes up around the ball of the foot, the toes stay flat a little longer
  goal.t.y += Math.sin(by) * 0.13 * (rest.leg / 0.7655)
  const toe = `${side}ToeBase`
  s.q[toe] = s.q[toe].clone().multiply(new Quaternion().setFromAxisAngle(X, -by * 0.8))
}
/** Palms or fingers of both hands together: such arms move as one. */
const joined = (s) => s.at.LeftHand.distanceTo(s.at.RightHand) < 0.15

/**
 * `states` at the times `at`; returns the pose at `u` seconds.
 */
export function between(states, at, u, rest, probes) {
  const end = at[at.length - 1]
  if (u <= 0) return states[0]
  if (u >= end) return states[states.length - 1]
  const window_ = Math.sin((Math.PI * u) / end) ** 2 * end
  const find = (t) => {
    let i = 0
    while (i < at.length - 2 && t > at[i + 1]) i++
    return [i, clamp((t - at[i]) / (at[i + 1] - at[i]))]
  }
  const sample = (get, t) => {
    const [i, s] = find(t)
    const p1 = get(states[i])
    const p2 = get(states[i + 1])
    const p0 = i ? get(states[i - 1]) : p1
    const p3 = i + 2 < states.length ? get(states[i + 2]) : p2
    const h0 = i ? at[i] - at[i - 1] : 0
    const h1 = at[i + 1] - at[i]
    const h2 = i + 2 < states.length ? at[i + 2] - at[i + 1] : 0
    return [p0, p1, p2, p3, h0, h1, h2, s]
  }
  const place = (get, t) => {
    const [a, b, c, d, ...h] = sample(get, t)
    return new Vector3(...['x', 'y', 'z'].map((k) => curve(a[k], b[k], c[k], d[k], ...h)))
  }
  const turn = (get, t) => {
    const [a, b, c, d, ...h] = sample(get, t)
    const near = (x, r) => (x.dot(r) < 0 ? -1 : 1)
    const sc = near(c, b)
    const sa = near(a, b)
    const sd = near(d, c) * sc
    return new Quaternion(
      ...['x', 'y', 'z', 'w'].map((k) => curve(sa * a[k], b[k], sc * c[k], sd * d[k], ...h)),
    ).normalize()
  }

  const q = {}
  const leads = {}
  const [near] = find(u)
  // otherwise the two arms are never quite in step
  const late = joined(states[near]) || joined(states[near + 1]) ? 0 : 0.014
  for (const n in states[0].q) {
    const lead = leadOf(n) - (RIGHT.test(n) ? late : 0)
    leads[lead] ??= Math.max(0, Math.min(end, u + lead * window_))
    q[n] = turn((s) => s.q[n], leads[lead])
  }
  const hips = place((s) => s.hips, leads[0.05])
  const out = { q, hips, ...spread(q, hips, rest) }

  const [i, s] = find(u)
  const A = states[i]
  const B = states[i + 1]
  // getting up is sitting down backwards: the foot that came last goes first
  const first = B.hips.y > A.hips.y + 0.15 ? 'R' : 'L'
  // on the knees the hips swing around them; the hold on the knees comes and goes softly
  const kneelsIn = (n) =>
    n >= 0 && n < at.length - 1
      ? LIMBS.filter(([id]) => states[n].ends[id].kneels && states[n + 1].ends[id].kneels)
      : []
  const knees = kneelsIn(i)
  let firm = 1
  if (i > 0 && !kneelsIn(i - 1).length) firm *= glide(s / 0.4)
  if (i < at.length - 2 && !kneelsIn(i + 1).length) firm *= glide((1 - s) / 0.4)
  // to bring a foot through under the body the hips make room for it
  for (const id of ['lL', 'lR']) {
    const far = A.ends[id].held && B.ends[id].held ? A.ends[id].t.distanceTo(B.ends[id].t) : 0
    if (far < 0.3 || Math.max(A.hips.y, B.hips.y) > 0.6 || Math.min(A.hips.y, B.hips.y) < 0.2)
      continue
    const k = phaseOf(id, s, first)
    hips.y += Math.min(0.11, far * 0.16) * Math.sin(Math.PI * k) ** 2
    out.at.Hips.copy(hips)
    follow(out, rest, 'Hips')
  }
  // before a foot is lifted, the weight goes over the other one
  if (Math.min(A.hips.y, B.hips.y) > 0.5) {
    const off = new Vector3()
    for (const [id, other] of [
      ['lL', 'lR'],
      ['lR', 'lL'],
    ]) {
      const [a, b, c, d] = [A.ends[id], B.ends[id], A.ends[other], B.ends[other]]
      if (!(a.held && b.held && c.held && d.held) || a.t.distanceTo(b.t) < 0.05) continue
      const air = Math.sin(Math.PI * phaseOf(id, s, first)) ** 2
      const stands = c.t.clone().lerp(d.t, glide(phaseOf(other, s, first)))
      off.x += (stands.x - hips.x) * 0.45 * air
      off.z += (stands.z - hips.z) * 0.12 * air
    }
    hips.add(off)
    out.at.Hips.copy(hips)
    follow(out, rest, 'Hips')
  }
  if (knees.length) {
    const off = new Vector3()
    for (const [id, side] of knees) {
      const goal = A.ends[id].knee.clone().lerp(B.ends[id].knee, glide(s))
      off.add(goal.sub(out.at[`${side}Leg`]).multiplyScalar(firm / knees.length))
    }
    hips.add(off)
    out.at.Hips.copy(hips)
    follow(out, rest, 'Hips')
  }
  const goals = {}
  const lead = (limb) => {
    const [id, side, names] = limb
    const a = A.ends[id]
    const b = B.ends[id]
    if (!a.held && !b.held) return
    const arm = id[0] === 'a'
    const goal = { limb }
    let w = 1
    if (a.held && b.held && arm && a.t.distanceTo(b.t) > 0.15) {
      // a hand that goes far leaves its place, swings freely and comes down again
      const on = spotOf(out, s < 0.5 ? a : b)
      w = s < 0.5 ? 1 - glide(s / 0.46) : glide((s - 0.54) / 0.46)
      const c = side + names[3]
      goal.t = out.at[c].clone().lerp(on.t, w)
      goal.q = out.W[c].clone().slerp(on.q, w)
      goal.n = swing(hingeOf(out, rest, limb), on.n, w)
    } else if (a.held && b.held) {
      const kneels = a.kneels && b.kneels
      const far = kneels ? 0 : a.t.distanceTo(b.t)
      const step = far > 0.05
      const k = step ? glide(phaseOf(id, s, first)) : glide(s)
      const [from, to] = [spotOf(out, a), spotOf(out, b)]
      goal.t = from.t.clone().lerp(to.t, k)
      if (step) {
        // a sitting body only slides its feet over the floor
        const most = arm ? 0.06 : Math.min(0.085, 0.012 + hips.y * 0.16)
        goal.t.y += Math.min(most, far * 0.28) * Math.sin(Math.PI * k) ** 2
      }
      goal.q = from.q.clone().slerp(to.q, k)
      if (step && !arm && soleDown(a.q) && soleDown(b.q)) {
        // the heel comes up first and the toes last
        const roll = 0.55 * Math.min(1, far / 0.3) * Math.sin(Math.PI * clamp(k / 0.8)) ** 2
        rollFoot(out, rest, goal, side, roll)
      }
      goal.n = swing(a.n, b.n, k)
      if (kneels) goal.knee = a.knee.clone().lerp(b.knee, k)
    } else {
      // leaving the floor or coming down to it
      const on = spotOf(out, a.held ? a : b)
      w = a.held ? 1 - glide(s / 0.7) : glide((s - 0.3) / 0.7)
      const c = side + names[3]
      goal.t = out.at[c].clone().lerp(on.t, w)
      goal.q = out.W[c].clone().slerp(on.q, w)
      goal.n = swing(hingeOf(out, rest, limb), on.n, w)
      if (!arm && soleDown(on.q)) rollFoot(out, rest, goal, side, 0.45 * Math.sin(Math.PI * w) ** 2)
    }
    // as straight as it is at both ends of the way, without a snap in between
    const now = moreOf(out, rest, limb)
    const held = a.held && b.held ? a.more + (b.more - a.more) * s : (a.held ? a : b).more
    goal.more = now + (held - now) * w
    goal.w = w
    goals[id] = goal
    toward(out, rest, goal)
  }
  // limbs go around each other and the trunk on ways worked out beforehand (ways.js)
  const way = probes?.ways?.[`${A.id}>${B.id}`]
  const detour = (limb) => {
    if (!way?.[limb[0]]) return
    const [end, middle] = [new Vector3(), new Vector3()]
    along(way[limb[0]], s, end, middle)
    shove(out, rest, goals, limb, end, middle)
  }
  // the legs first: hands may rest on them
  LIMBS.slice(2).forEach(lead)
  LIMBS.slice(2).forEach(detour)
  LIMBS.slice(0, 2).forEach(lead)
  keepClear(out, rest, goals, A, B, s)
  LIMBS.slice(0, 2).forEach(detour)
  if (probes) {
    keepAbove(out, rest, probes, goals)
    // from the middle of another movement there is no such way: look where the body is
    if (!A.id && keepOut(out, rest, probes, goals)) keepAbove(out, rest, probes, goals)
  }
  // enough to set off again from the middle of the way
  out.pins = {}
  for (const id in goals) if (!goals[id].loose && goals[id].w > 0.5) out.pins[id] = goals[id]
  return out
}

// ---- the head as a round bar: [name, from, to, how much of the start to skip, radius]
const BARS = [['head', 'Neck', 'Head', 0.6, 0.06]]
const ax = new Vector3()
const p0 = new Vector3()
const out_ = new Vector3()
/** How deep `p` with the radius `r` is in a bar, and in `out_` the way out. */
function depth(s, [, a, b, skip, R], p, r, k) {
  p0.copy(s.at[a])
  ax.copy(s.at[b]).sub(p0)
  p0.addScaledVector(ax, skip)
  ax.multiplyScalar(1 - skip)
  const t = clamp(out_.copy(p).sub(p0).dot(ax) / ax.lengthSq())
  out_.copy(p).sub(p0).addScaledVector(ax, -t)
  const d = out_.length()
  out_.divideScalar(d || 1)
  return (r + R) * k - d
}
const hand = new Vector3()
/** The two places of an arm that are watched: the knuckles and the middle of the forearm. */
const spots = (s, side) => [
  [hand.copy(s.at[`${side}HandMiddle1`]), 0.018, 1],
  [s.at[`${side}ForeArm`].clone().lerp(s.at[`${side}Hand`], 0.6), 0.028, 1.4],
]
/** What touches in a still pose (a hand on a knee) is meant to; remembered with the pose. */
function touching(s, rest) {
  if (s.touch) return s.touch
  const k = rest.leg / 0.7655
  s.touch = {}
  for (const side of ['Left', 'Right'])
    spots(s, side).forEach(([p, r], i) =>
      BARS.forEach((bar) => (s.touch[side + i + bar[0]] = Math.max(0, depth(s, bar, p, r, k)))),
    )
  return s.touch
}
/** An arm on its way goes around the head, not through it. */
function keepClear(s, rest, goals, A, B, t) {
  const k = rest.leg / 0.7655
  const [a, b] = [touching(A, rest), touching(B, rest)]
  for (const limb of LIMBS.slice(0, 2)) {
    const [id, side, names] = limb
    for (let n = 0; n < 2; n++) {
      const push = new Vector3()
      spots(s, side).forEach(([p, r, far], i) => {
        for (const bar of BARS) {
          const key = side + i + bar[0]
          const d = depth(s, bar, p, r, k) - (a[key] + (b[key] - a[key]) * t)
          if (d <= 0) continue
          push.addScaledVector(out_.normalize(), Math.min(0.05, d) * far)
        }
      })
      const g = goals[id]
      // a hand that is led keeps its place at both ends of the way
      if (g && A.ends[id].held && B.ends[id].held) push.multiplyScalar(glide((1 - g.w) / 0.5))
      if (push.lengthSq() < 1e-8) break
      const c = side + names[3]
      const moved = {
        limb,
        t: s.at[c].clone().add(push),
        q: s.W[c].clone(),
        n: hingeOf(s, rest, limb),
        more: moreOf(s, rest, limb),
      }
      toward(s, rest, moved)
      if (g) Object.assign(g, { t: moved.t, n: moved.n })
    }
  }
}

const by = new Quaternion()
/**
 * Moves the hand of an arm (or a foot) by `out` and its elbow (or knee) by `elbow`; a hand that stands
 * on the floor stays.
 */
function shove(s, rest, goals, limb, out, elbow, turn = by.identity()) {
  const [id, side] = limb
  const [a, c] = [side + limb[2][1], side + limb[2][3]]
  const g = goals[id]
  const arm = id[0] === 'a'
  const free = arm && g ? 1 - (g.w ?? 1) * (1 - glide((s.at[c].y - 0.07) / 0.08)) : 1
  const t = s.at[c].clone().addScaledVector(out, free)
  const d = t.clone().sub(s.at[a]).normalize()
  const pole = new Vector3().crossVectors(d, hingeOf(s, rest, limb))
  pole.addScaledVector(elbow, 1 / limbOf(rest, id)[3])
  const now = {
    limb,
    t,
    q: turn.clone().multiply(s.W[c]),
    n: new Vector3().crossVectors(pole, d).normalize(),
    more: moreOf(s, rest, limb),
  }
  toward(s, rest, now)
  if (!g) return
  Object.assign(g, { t: now.t, q: now.q, n: now.n })
  if (g.knee) g.knee = g.knee.clone().add(elbow)
}

/** What pushes the two arms out of the legs and the trunk in the pose `s`. */
export function touches(s, rest, probes, seen = {}) {
  const k = rest.leg / 0.7655
  seen.arms ??= LIMBS.slice(0, 2).map(([, side]) => ({
    side,
    parts: around(s, probes.surface, side, k),
    points: { hand: probes[`hand${side[0]}`], fore: probes[`fore${side[0]}`] },
  }))
  const pushes = seen.arms.map(({ side, parts, points }) => pushOf(s, side, parts, points))
  // hands that are together stay together
  if (joined(s)) {
    const both = pushes[0].hand.clone().add(pushes[1].hand).multiplyScalar(0.5)
    for (const x of pushes) x.hand.copy(both)
  }
  return pushes
}

/** What pushes the two legs apart in the pose `s`: each of them gives way by a half. */
export function crossings(s, rest, probes, seen = {}) {
  seen.legs ??= LIMBS.slice(2).map(([, side]) => ({
    side,
    points: Object.fromEntries(
      ['thigh', 'shin', 'foot', 'toe'].map((n) => [n, probes[n + side[0]]]),
    ),
  }))
  return seen.legs.map(({ side, points }) =>
    pushOfLeg(s, side, beside(s, probes.surface, side), points),
  )
}

/** Takes the legs out of each other, step by step. */
function keepApart(s, rest, probes, goals, times) {
  for (let n = 0; n < times; n++) {
    const pushes = crossings(s, rest, probes)
    if (Math.max(...pushes.map((x) => x.most)) < 0.002) break
    pushes.forEach(({ foot, knee, most }, i) => {
      if (most)
        shove(s, rest, goals, LIMBS[i + 2], foot.multiplyScalar(0.7), knee.multiplyScalar(0.7))
    })
  }
}

/** Takes the hands and forearms out of the legs and the trunk, step by step. */
function keepOut(s, rest, probes, goals, times = 8) {
  const seen = {}
  const turned = [0, 0]
  let moved = false
  for (let n = 0; n < times; n++) {
    const pushes = touches(s, rest, probes, seen)
    if (Math.max(...pushes.map((x) => x.most)) < 0.0015) break
    moved = true
    const one = joined(s)
    pushes.forEach(({ hand: out, elbow, turn, most }, i) => {
      if (!most && !one) return
      const angle = one ? 0 : Math.min(turn.length() * 0.5, 0.4 - turned[i])
      turned[i] += angle
      if (angle > 1e-5) by.setFromAxisAngle(turn.normalize(), angle)
      else by.identity()
      // a little more than needed: so it is out in fewer steps
      shove(s, rest, goals, LIMBS[i], out.multiplyScalar(1.3), elbow.multiplyScalar(1.3), by)
    })
  }
  return moved
}

/** Lifts whatever would be under the floor. `goals`: the ends of limbs that are led by the hand. */
export function keepAbove(s, rest, probes, goals = {}, slack = 0.002) {
  const deep = (part) => Math.max(0, -slack - lowest(probes, part, s.W, s.at))
  const replant = () => {
    for (const id in goals) if (!goals[id].loose) toward(s, rest, goals[id])
  }
  let fixed = 0
  const note = (d) => (fixed = Math.max(fixed, d))
  // the trunk: the whole body comes up
  for (let n = 0; n < 2; n++) {
    const d = Math.max(deep('Hips'), deep('Seat'), deep('Chest'))
    if (d <= 0) break
    note(d)
    s.hips = s.hips.clone()
    s.hips.y += d
    s.at.Hips.copy(s.hips)
    follow(s, rest, 'Hips')
    replant()
  }
  // the head: the neck bends it away from the floor
  for (let n = 0; n < 7; n++) {
    const d = deep('Head')
    if (d <= 0) break
    note(d)
    const reachOut = s.at.Head.clone()
      .sub(s.at.Neck)
      .add(new Vector3(0, 0.1, 0.02).applyQuaternion(s.W.Head))
    const axis = new Vector3().crossVectors(reachOut, Y)
    if (axis.lengthSq() < 1e-6) break
    const by = new Quaternion().setFromAxisAngle(
      axis.normalize(),
      Math.min(0.5, (d / reachOut.length()) * 0.6),
    )
    for (const bone of ['Neck', 'Head']) setTurn(s, rest, bone, by.clone().multiply(s.W[bone]))
  }
  // arms and legs
  for (const limb of LIMBS) {
    const [id, side, names] = limb
    const arm = id[0] === 'a'
    const L = id[1]
    for (let n = 0; n < 7; n++) {
      // the ankle end of the shin goes up with the foot, the knee end with the knee
      const tips = arm ? [`hand${L}`] : [`foot${L}`, `toe${L}`, `ankle${L}`]
      const mids = arm ? [`fore${L}`, `arm${L}`] : [`knee${L}`, `thigh${L}`]
      const tip = Math.max(...tips.map(deep))
      const mid = Math.max(...mids.map(deep))
      if (tip <= 0 && mid <= 0) break
      note(Math.max(tip, mid))
      const a = side + names[1]
      const c = side + names[3]
      const t = goals[id]?.t.clone() ?? s.at[c].clone()
      const h = goals[id]?.n.clone() ?? hingeOf(s, rest, limb)
      const knee = goals[id]?.knee?.clone()
      if (tip > 0) t.y += tip
      if (mid > 0) {
        // the elbow or the knee turns up a little; a knee that cannot takes the hips with it
        const d = t.clone().sub(s.at[a]).normalize()
        const pole = new Vector3().crossVectors(d, h)
        const free = arm ? 1 : knee ? 0 : glide((1 - Math.abs(pole.y)) / 0.7)
        pole.y += mid * (arm ? 10 : 7) * free
        h.crossVectors(pole, d).normalize()
        t.y += mid * (arm ? 0.8 : 0.3) * free
        if (knee) knee.y += mid
        if (free < 1) {
          s.hips = s.hips.clone()
          s.hips.y += mid * 0.9 * (1 - free)
          s.at.Hips.copy(s.hips)
          follow(s, rest, 'Hips')
          replant()
        }
      }
      const loose = goals[id] ? goals[id].loose : true
      const g = { ...goals[id], limb, t, q: goals[id]?.q ?? s.W[c].clone(), n: h, knee, loose }
      toward(s, rest, g)
      goals[id] = g
    }
  }
  return fixed
}

/**
 * Lays a still pose on the floor: palms, soles and the parts that carry the body touch it exactly,
 * whoever does the pose. `p` is a solved pose, the result can be used by `between`.
 * `spec.lies`: the shoulders and the head rest on the floor too; `spec.soft`: on a bed, left as it is.
 */
export function settle(p, rest, probes, spec = {}) {
  let s = stateOf({ ...p, q: { ...p.q }, hips: p.hips.clone() }, rest)
  if (spec.soft) return s
  const low = (part) => lowest(probes, part, s.W, s.at)
  const goals = {}
  for (const limb of LIMBS) {
    const e = s.ends[limb[0]]
    if (e.held) goals[limb[0]] = { limb, t: e.t, q: e.q, n: e.n }
  }
  const onFloor = (id) => goals[id] && goals[id].t.y < 0.2
  const tips = (id) =>
    id[0] === 'a'
      ? low(`hand${id[1]}`)
      : Math.min(
          low(`foot${id[1]}`),
          low(`toe${id[1]}`),
          // of a foot on its back the ankle lies on the floor too
          upOf(goals[id].q).y < -0.35 ? low(`ankle${id[1]}`) : Infinity,
        )
  const plant = () => {
    for (const id in goals) toward(s, rest, goals[id])
  }
  const lean = (bone, by) => setTurn(s, rest, bone, by.multiply(s.W[bone]))
  let kneels = false
  for (let n = 0; n < 8; n++) {
    // hands and feet come down to the floor or up from it
    for (const id in goals)
      if (onFloor(id)) {
        const d = tips(id)
        if (d < 0.06) goals[id].t.y -= d
      }
    // a foot on its back lies down whole, from the instep to the toes
    for (const id of ['lL', 'lR']) {
      const g = goals[id]
      if (!g || !onFloor(id) || upOf(g.q).y > -0.35) continue
      const d = low(`toe${id[1]}`) - Math.min(low(`foot${id[1]}`), low(`ankle${id[1]}`))
      const by = Math.max(-0.12, Math.min(0.12, (d / 0.13) * 0.6))
      g.q = pitch(g.q, rest, g.limb[1], by)
      // sitting between the heels: with the foot a little further back the knee comes down
      const k = low(`knee${id[1]}`)
      if (!spec.lies && s.hips.y < 0.2 && k > 0.004 && k < 0.08) g.t.z -= k * 0.12
    }
    plant()
    // then the trunk; in kneeling poses it is the knees that carry it
    const seat = Math.min(low('Hips'), low('Seat'), low('Chest'))
    const knees = Math.min(low('kneeL'), low('kneeR'))
    let d = seat < 0.075 ? seat : knees < 0.045 ? knees : 0
    // sitting on the heels the shins carry as much as the thighs
    kneels ||= knees < -0.005
    if (kneels) d = Math.min(d, knees)
    // a leg that is too short for its place: the hips come lower
    if (seat >= 0.075)
      for (const id of ['lL', 'lR'])
        if (onFloor(id) && tips(id) > 0.003 && tips(id) < 0.06) d = Math.max(d, tips(id))
    if (Math.abs(d) > 0.0005) {
      s.hips.y -= d
      s.at.Hips.copy(s.hips)
      follow(s, rest, 'Hips')
      for (const id in goals) if (!onFloor(id)) goals[id].t.y -= d
      plant()
    }
    if (spec.lies) {
      const c = low('Chest')
      const z = s.at.Spine2.z - s.at.Hips.z
      if (Math.abs(c) > 0.001) lean('Hips', new Quaternion().setFromAxisAngle(X, (0.8 * c) / z))
      const h = low('Head')
      const y = s.at.Head.z - s.at.Neck.z + Math.sign(z) * 0.1
      if (h > 0.001)
        lean(
          'Neck',
          new Quaternion().setFromAxisAngle(
            X,
            Math.min(0.3, (0.8 * h) / Math.abs(y)) * Math.sign(z),
          ),
        )
      plant()
    }
  }
  keepApart(s, rest, probes, goals, 24)
  keepAbove(s, rest, probes, goals, 0)
  keepOut(s, rest, probes, goals, 14)
  // a hand that is meant to lie on a leg comes down to it, however long the arms and legs are
  for (const limb of LIMBS.slice(0, 2)) {
    if (!p.pins[limb[0]]?.rests) continue
    for (let n = 0; n < 8; n++) {
      const gap = gapOf(s, probes, limb[1], around(s, probes.surface, limb[1], rest.leg / 0.7655))
      if (gap < 0.002) break
      shove(s, rest, goals, limb, new Vector3(0, -gap, 0), new Vector3())
    }
  }
  keepOut(s, rest, probes, goals, 4)
  keepAbove(s, rest, probes, goals, 0)
  const pins = {}
  for (const id in p.pins) pins[id] = { ...goals[id] }
  // a hand on a knee belongs to the knee and goes where it goes
  for (const [id, side] of LIMBS.slice(0, 2)) {
    if (!pins[id] || pins[id].t.y < 0.1) continue
    const parts = around(s, probes.surface, side, rest.leg / 0.7655)
    const bone = restsOn(s, probes, probes.surface, side, parts)
    if (!bone) continue
    const back = s.W[bone].clone().invert()
    pins[id].on = {
      bone,
      t: s.at[`${side}Hand`].clone().sub(s.at[bone]).applyQuaternion(back),
      q: back.clone().multiply(s.W[`${side}Hand`]),
    }
  }
  s = stateOf({ q: s.q, hips: s.hips, pins }, rest)
  return s
}

/** A few slow waves laid over each other: never the same twice, never sudden. */
const drift = (t, seed) =>
  (Math.sin(t * 0.83 + seed * 1.7) +
    0.6 * Math.sin(t * 1.61 + seed * 3.1) +
    0.35 * Math.sin(t * 2.9 + seed)) /
  1.95
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky']
const small = (x, y, z) => new Quaternion(x / 2, y / 2, z / 2, 1).normalize()

/**
 * What a living body does while it holds still: the weight wanders over the feet, the shoulders rise
 * with the breath, the head and free arms are never quite at rest. Hands and feet stay planted.
 */
export function alive(state, rest, t, breath = 0, wobble = 1) {
  const s = { q: { ...state.q }, hips: state.hips.clone() }
  Object.assign(s, spread(s.q, s.hips, rest))
  const stands = state.at.Hips.y > 0.3
  const together = joined(state)
  const ends = {}
  for (const limb of LIMBS) {
    const pin = state.pins?.[limb[0]]
    if (!pin) continue
    const c = limb[1] + limb[2][3]
    ends[limb[0]] = {
      limb,
      t: state.at[c].clone(),
      q: state.W[c].clone(),
      n: hingeOf(state, rest, limb),
      firm: firmOf(pin),
    }
  }
  if (stands) {
    // the weight goes slowly from one leg to the other and stays there a while
    const lean = Math.tanh(2.2 * Math.sin(t * 0.42 + 0.6 * Math.sin(t * 0.17)))
    const free = wobble > 1 || !(ends.lL && ends.lR) ? 0 : 1
    s.hips.x += (drift(t, 1) * 0.005 + lean * 0.007 * free) * wobble
    s.hips.z += drift(t, 2) * 0.005 * wobble
    s.hips.y -= Math.abs(lean) * 0.0015 * free
    s.q.Hips = small(0, lean * 0.012 * free, -lean * 0.016 * free).multiply(s.q.Hips)
    s.q.Spine = s.q.Spine.clone().multiply(small(0, 0, lean * 0.02 * free))
    Object.assign(s, spread(s.q, s.hips, rest))
    s.at.Hips.copy(s.hips)
    follow(s, rest, 'Hips')
  }
  const lies = Math.abs(state.at.Head.y - state.at.Hips.y) < 0.14
  const up = breath - 0.5
  if (!lies) {
    s.q.Spine1 = s.q.Spine1.clone().multiply(small(-0.024 * up, drift(t, 3) * 0.004 * wobble, 0))
    s.q.Spine2 = s.q.Spine2.clone().multiply(small(-0.034 * up, 0, drift(t, 4) * 0.004 * wobble))
    s.q.Neck = s.q.Neck.clone().multiply(
      small(0.034 * up + drift(t, 5) * 0.008, drift(t * 0.7, 6) * 0.012, 0),
    )
    s.q.Head = s.q.Head.clone().multiply(
      small(drift(t * 0.8, 7) * 0.008, drift(t * 0.6, 8) * 0.014, drift(t, 9) * 0.005),
    )
  }
  s.q.LeftShoulder = s.q.LeftShoulder.clone().multiply(small(0, 0, 0.07 * up))
  s.q.RightShoulder = s.q.RightShoulder.clone().multiply(small(0, 0, -0.07 * up))
  for (const [id, side] of LIMBS)
    if (id[0] === 'a' && !ends[id] && !together) {
      const n = id === 'aL' ? 11 : 15
      const arm = `${side}Arm`
      s.q[arm] = s.q[arm]
        .clone()
        .multiply(small(drift(t, n) * 0.01, 0, drift(t * 1.1, n + 1) * 0.01))
    }
  // free fingers are never quite still, and no two of them do the same
  for (const [id, side] of LIMBS.slice(0, 2)) {
    if (together || (ends[id] && state.at[`${side}Hand`].y < 0.12)) continue
    // they close around the line across the palm (see bendFingers in solver.js)
    const { fingers, palm } = rest.limb[side[0]]
    const bend = new Vector3().crossVectors(fingers, palm).normalize()
    FINGERS.forEach((f, i) => {
      const curl = 0.05 * drift(t * 0.5, 20 + i * 1.3 + (side === 'Left' ? 0 : 7))
      for (const j of [1, 2]) {
        const n = `${side}Hand${f}${j}`
        s.q[n] = s.q[n].clone().multiply(small(bend.x * curl, bend.y * curl, bend.z * curl))
      }
    })
  }
  Object.assign(s, spread(s.q, s.hips, rest))
  for (const id in ends) {
    const { limb, t: to, q, n, firm } = ends[id]
    const c = limb[1] + limb[2][3]
    put(s, rest, limb, s.at[c].clone().lerp(to, firm), s.W[c].clone().slerp(q, firm), n)
  }
  s.pins = state.pins
  return s
}

const SOFT = /^(Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand.*))$/
/** How firmly a hand or a foot stands: it grows from nothing while the weight comes onto it. */
const firmOf = (pin) => (pin ? glide(((pin.w ?? 1) - 0.5) / 0.5) : 0)
/** Bends a limb so that its end is exactly at `t`, if it is long enough. */
function put(s, rest, limb, t, turn, n) {
  const [, , , l1, l2] = limbOf(rest, limb[0])
  const far = t.distanceTo(s.at[limb[1] + limb[2][1]])
  reach(s, rest, limb, t, turn, n, stretch(far, l1, l2))
}
const e = new Quaternion()
/** One step of a spring that pulls a bone to `goal`: it follows, swings a hair too far and settles. */
function sprung(q, goal, v, dt, stiff, damp) {
  e.copy(q).invert().premultiply(goal)
  if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w)
  const l = Math.hypot(e.x, e.y, e.z)
  const a = l > 1e-7 ? (2 * Math.atan2(l, e.w)) / l : 2
  const f = 1 / (1 + 2 * damp * stiff * dt)
  v.x = (v.x + stiff * stiff * e.x * a * dt) * f
  v.y = (v.y + stiff * stiff * e.y * a * dt) * f
  v.z = (v.z + stiff * stiff * e.z * a * dt) * f
  return q.premultiply(small(v.x * dt, v.y * dt, v.z * dt)).normalize()
}

/**
 * A body has weight: whatever comes from the movement above arrives a few hundredths of a second
 * later and rounder. The trunk and the legs lead; the head and free arms hang on them like on springs.
 * Hands and feet that stand somewhere stay exactly there. `last` is the previous picture.
 */
export function inert(last, next, dt, rest) {
  if (!last || !dt || !rest) return { hips: next.hips.clone(), q: { ...next.q }, v: {}, held: {} }
  const out = { q: {}, hips: last.hips.clone(), v: last.v, held: {} }
  const steps = Math.max(1, Math.ceil(dt / 0.009))
  const h = dt / steps
  // hands that are together move as one, like hands that stand on something
  const apart = next.at.LeftHand.distanceTo(next.at.RightHand)
  const one = 1 - glide((apart - 0.15) / 0.08)
  const led = {
    Left: Math.max(one, firmOf(next.pins?.aL)),
    Right: Math.max(one, firmOf(next.pins?.aR)),
  }
  for (const n in next.q) {
    const head = n === 'Neck' || n === 'Head'
    let [stiff, damp] = [32, 1]
    if (SOFT.test(n)) {
      // the further from the trunk, the looser
      const [a, b] = head ? [21, 0.95] : /Shoulder|Arm$/.test(n) ? [27, 0.9] : [24, 0.84]
      const k = head ? 0 : led[n.startsWith('Left') ? 'Left' : 'Right']
      stiff = a + (stiff - a) * k
      damp = b + (damp - b) * k
    }
    const v = (out.v[n] ??= new Vector3())
    const q = last.q[n].clone()
    for (let i = 0; i < steps; i++) sprung(q, next.q[n], v, h, stiff, damp)
    out.q[n] = q
  }
  const fall = (out.v.hips ??= new Vector3())
  for (let i = 0; i < steps; i++) {
    fall
      .addScaledVector(next.hips.clone().sub(out.hips), 32 * 32 * h)
      .multiplyScalar(1 / (1 + 64 * h))
    out.hips.addScaledVector(fall, h)
  }
  const s = { q: out.q, hips: out.hips, ...spread(out.q, out.hips, rest) }
  for (const limb of LIMBS) {
    const firm = firmOf(next.pins?.[limb[0]])
    if (!firm) continue
    const c = limb[1] + limb[2][3]
    const was = last.held[limb[0]]
    const k = 1 - Math.exp(-dt / 0.05)
    const t = (was ? was.t.clone() : s.at[c].clone()).lerp(next.at[c], k)
    const turn = (was ? was.q.clone() : s.W[c].clone()).slerp(next.W[c], k)
    out.held[limb[0]] = { t, q: turn }
    const to = s.at[c].clone().lerp(t, firm)
    put(s, rest, limb, to, s.W[c].clone().slerp(turn, firm), hingeOf(s, rest, limb))
  }
  return out
}
