import P, { SUN } from './poses.js'
import { along, mix, nearest } from './skeleton.js'
import { routeOf } from './routes.js'
import { BREATHS, MOVES } from '../data/exercises.js'

export const ease = (t) => {
  const k = Math.max(0, Math.min(1, t))
  return k * k * (3 - 2 * k)
}

/**
 * People set off faster than they arrive: the peak comes early, then the body feels its way into the
 * place. Bends the time of a movement accordingly.
 */
const early = (x, by = 0.32) => {
  const t = Math.max(0, Math.min(1, x))
  return t * (1 + by * (1 - t))
}
/**
 * A 3D body already sets off from its first pose and stops in its last one softly, as t²(3 - 2t).
 * What has to go in so that `y` comes out; without it every movement would be eased twice, slow,
 * then sudden, then slow again, like a machine.
 */
const plain = (y) => (y <= 0 ? 0 : y >= 1 ? 1 : 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3))
/** One movement of a hand or a body: the smoothest there is, as people do it. */
const single = (t) => plain(t * t * t * (t * (6 * t - 15) + 10))
/** There and back without a rest, like a pendulum. */
const pendulum = (t) => plain((1 - Math.cos(Math.PI * t)) / 2)
/** A long way through several places: gets going within the share `r`, slows down in the last `r`. */
function long(t, r = 0.24) {
  const up = (v) => (v < r ? r * ((v / r) ** 1.5 - 0.2 * (v / r) ** 2.5) : v - 0.2 * r)
  const all = 1 - 0.4 * r
  return (t < 0.5 ? up(t) : all - up(1 - t)) / all
}
/** Between two places of a long way there is a push, in each of them the weight finds its feet. */
function phased(k, at) {
  const u = k * at[at.length - 1]
  let i = 0
  while (i < at.length - 2 && u > at[i + 1]) i++
  const h = at[i + 1] - at[i]
  const s = (u - at[i]) / h
  return (at[i] + h * (s - (0.28 * Math.sin(2 * Math.PI * s)) / (2 * Math.PI))) / at[at.length - 1]
}

/** Seconds a person needs from one pose to another without hurrying. */
export const travelSecs = (a, b) =>
  Math.max(1.9, Math.min(9, routeOf(nearest(a), nearest(b)).secs * 1.6))
/** `t` seconds into the movement from `a` to `b`, which takes `secs`. */
export function travel(a, b, t, secs = travelSecs(a, b)) {
  const { stops, at } = routeOf(nearest(a), nearest(b))
  const x = t / secs
  return mix(a, b, stops.length > 2 ? phased(long(early(x, 0.16)), at) : single(early(x)))
}

const named = (name, side) => P[side === 2 && P[`${name}2`] ? `${name}2` : name]
const SUN_BEAT = 5
/** Seconds for a slow step. */
const STEP = 0.95

/** Position inside a breathing loop at second `t`. `level` is lung fill, 0..1. */
export function breathAt(phases, t) {
  const cycle = phases.reduce((a, p) => a + p.s, 0)
  let r = ((t % cycle) + cycle) % cycle
  let level = 0
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i]
    if (r < p.s || i === phases.length - 1) {
      const k = Math.min(1, r / p.s)
      if (p.k === 'in') level = ease(k)
      else if (p.k === 'out') level = 1 - ease(k)
      return {
        index: i,
        phase: p,
        k,
        level,
        left: Math.ceil(p.s - r),
        round: Math.floor(t / cycle),
      }
    }
    r -= p.s
    level = p.k === 'in' ? 1 : p.k === 'out' ? 0 : level
  }
}

/** 0 to 1, different for every repetition: nobody moves like a clock. */
const odd = (n) => {
  const x = Math.sin(n * 91.7 + 4.1) * 43758.5453
  return x - Math.floor(x)
}

function cycleFrames(frames, beat, t, side) {
  const n = frames.length
  const i = Math.floor(t / beat)
  const a = named(frames[(i + n - 1) % n], side)
  const b = named(frames[i % n], side)
  // to and fro in a quick rhythm: nobody stops at the ends
  if (n === 2 && beat < 2.6) {
    const x = Math.max(0, t / beat - i)
    return x < 1e-6 ? a : mix(a, b, pendulum(x))
  }
  // most of a beat is movement, the rest is a moment of stillness
  const secs =
    Math.max(0.6 * beat, Math.min(0.92 * beat, routeOf(a.id, b.id).secs * 1.1)) *
    (1 - 0.14 * odd(i))
  return travel(a, b, Math.max(0, t - i * beat), secs)
}

/** The movement of an exercise with several frames, `t` seconds after its start. */
function moveAt(e, time, side, secs = Infinity) {
  const at = (i) => named(e.frames[i], side)
  // the still pose it begins in, so that the body can be on its way there
  if (e.rhythm && time <= 0) return at(0)
  if (e.rhythm === 'round') {
    // circles slow down in the middle of the time and turn the other way
    const away = Math.abs(time - secs / 2)
    const t = secs === Infinity ? time : secs / 2 - (away < 1.4 ? away ** 2 / 2.8 + 0.7 : away)
    const n = e.frames.length
    const x = Math.max(0, t) / e.beat
    // the circle with one place more at each end: it is entered and left without a stop
    const ring = Array.from({ length: n + 3 }, (_, i) => at((i + n - 1) % n))
    return along(ring, 1 + x - n * Math.floor(x / n), `${e.frames[0]} ${side ?? 1}`)
  }
  if (e.rhythm === 'swing') {
    // sets off from the first frame and comes back to it, fastest in the middle
    const x = (e.frames.length - 1) * plain((1 - Math.cos((Math.PI * time) / e.beat)) / 2)
    return along(
      e.frames.map((_, i) => at(i)),
      x,
      `${e.frames[0]} ${side ?? 1}`,
    )
  }
  return cycleFrames(e.frames, e.beat, time, side)
}
/** The word that goes with the movement right now: { word, beat } or null. */
export function wordAt(id, t) {
  const { say, beat } = MOVES[id]
  if (!say) return null
  const n = Math.floor(t / beat)
  return { word: say[n % say.length], beat, n }
}
/** Lungs that follow the words of a movement; without words the breath is slow and even. */
function lungsAt(id, t) {
  const w = wordAt(id, t)
  if (!w || w.beat < 1.2) return 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / (MOVES[id].breath ?? 6))
  const k = ease(t / w.beat - w.n)
  return w.word === 'inhale' || w.word === 'sat' ? k : 1 - k
}

export function sunAt(t, round = 1) {
  const i = Math.min(SUN.length - 1, Math.floor(t / SUN_BEAT))
  const swap = round % 2 === 0
  const get = (j) => {
    const name = SUN[j][0]
    if (!name.startsWith('lungeLow')) return P[name]
    return P[(name === 'lungeLow') === swap ? 'lungeLow2' : 'lungeLow']
  }
  const at = t - i * SUN_BEAT
  return { index: i, cue: SUN[i][1], pose: i === 0 ? P.prayer : travel(get(i - 1), get(i), at) }
}

/** Pose and lung fill for a session step, `t` seconds into it. */
export function poseAt(step, t) {
  if (step.type === 'breath') {
    const b = BREATHS[step.id]
    const at = breathAt(step.phases, t)
    if (b.pose === 'walk') {
      // one foot after the other, without a stop
      const x = t / STEP
      if (x <= 0) return { pose: P.walkA, breath: at.level }
      const steps = [P.walkB, P.walkA, P.walkB, P.walkA, P.walkB]
      return { pose: along(steps, 1 + x - 2 * Math.floor(x / 2), 'walk'), breath: at.level }
    }
    if (b.pose === 'shrug') {
      return { pose: mix(P.meditate, P.shrug, at.level), breath: at.level }
    }
    return { pose: P[b.pose], breath: at.level }
  }
  const e = MOVES[step.id]
  const breath = lungsAt(step.id, t)
  if (step.type === 'flow') return { pose: sunAt(t, step.round).pose, breath }
  if (step.type === 'move') return { pose: moveAt(e, t, step.side, step.secs), breath }
  const last = e.frames.length - 1
  if (last > 0 && t < e.beat) {
    return {
      pose: travel(named(e.frames[0], step.side), named(e.frames[last], step.side), t, e.beat),
      breath,
    }
  }
  return { pose: named(e.frames[last], step.side), breath }
}

/** Is the body as good as in the still pose `b`? */
const arrived = (a, b) => {
  if (nearest(a) !== nearest(b)) return false
  const k = a.way && !a.way.path.stops ? a.way.k : 0
  return !a.way?.path.stops && Math.min(k, 1 - k) < 0.04
}
/**
 * A step begins while the body is still somewhere else, because somebody pressed „next“. It goes to
 * the place where the movement will be when it gets there and joins in: `{ from, to, secs }`, or null
 * when it is already where the step begins.
 */
export function joinIn(from, step) {
  const first = poseAt(step, 0).pose
  if (arrived(from, first)) return null
  const e = MOVES[step.id]
  const walks = step.type === 'breath' && BREATHS[step.id].pose === 'walk'
  const beat = step.type === 'flow' ? SUN_BEAT : (e?.beat ?? (walks ? STEP : 0))
  const at = (secs) => {
    const t = beat ? Math.ceil(secs / beat) * beat : secs
    return { t, pose: P[nearest(poseAt(step, t).pose)] }
  }
  // the first place may be nearer or farther than the one the movement has reached by then
  let to = at(travelSecs(from, first))
  const need = travelSecs(from, to.pose)
  if (need > to.t) to = at(need)
  return { from, to: to.pose, secs: to.t }
}

/** Where a held pose is entered from, so that its page shows how it is done. */
const STARTS = {
  chair: 'mountain',
  plank: 'allFours',
  boat: 'seatedLong',
  sphinx: 'prone',
  cobra: 'prone',
  locust: 'prone',
  superman: 'prone',
  bow: 'prone',
  downDog: 'allFours',
  child: 'hero',
  hero: 'allFours',
  heroRecline: 'hero',
  legsUp: 'bridgeDown',
  halfShoulder: 'legsUp',
  shoulderStand: 'halfShoulder',
  plough: 'shoulderStand',
  fish: 'savasana',
  kneesHug: 'bridgeDown',
  fireRays: 'meditate',
  rays: 'meditate',
  heartHands: 'meditate',
  browHands: 'meditate',
  yogaMudra: 'hero',
}

/** Endless preview used on exercise pages. */
export function previewAt(id, t) {
  const e = MOVES[id]
  if (e.kind === 'flow') {
    const beat = 2.8
    const i = Math.floor((t / beat) % SUN.length)
    const from = P[SUN[(i + SUN.length - 1) % SUN.length][0]]
    return travel(from, P[SUN[i][0]], t - Math.floor(t / beat) * beat, beat * 0.85)
  }
  if (e.kind === 'move') return moveAt(e, t)
  if (e.sides) return cycleFrames([e.frames[0], `${e.frames[0]}2`], 7, t)
  if (e.frames.length > 1) return cycleFrames(e.frames, e.beat, t)
  const [rest, pose] = [P[STARTS[id]], P[e.frames[0]]]
  if (!rest) return pose
  // in, held for a while, out again
  const way = travelSecs(rest, pose)
  const s = t % (2 * way + 7.5)
  if (s < way) return travel(rest, pose, s, way)
  if (s < way + 6.5) return pose
  return travel(pose, rest, s - way - 6.5, way)
}

/** The star of „Body“ goes calmly through standing poses, one after another. */
const DANCE = [
  'armsUpFront',
  'sideBend',
  'armsUpFront',
  'sideBend2',
  'armsUpFront',
  'tree',
  'tree2',
  'warrior',
  'triangle',
  'warrior2',
  'triangle2',
]
export const danceAt = (t) => cycleFrames(DANCE, 4.4, t)

const KEY = {
  rocks: 'rockBack',
  grind: 'grind2',
  sweep: 'raysUp',
  elbowTwist: 'elbowTwist',
  neckTurn: 'neckTurn',
  shrugs: 'shrug',
  push: 'push',
  laugh: 'laughA',
}
/** The single most telling pose, for thumbnails. */
export const keyPose = (id) => {
  const e = MOVES[id]
  if (e.kind === 'flow') return P.downDog
  if (id === 'sideBend') return P.sideBend
  if (id === 'flashRelax') return P.tense
  if (KEY[id]) return P[KEY[id]]
  return P[e.frames[e.frames.length - 1]]
}
export const breathPose = (id) => (BREATHS[id].pose === 'walk' ? P.walkA : P[BREATHS[id].pose])
