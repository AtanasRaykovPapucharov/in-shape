import P, { SUN } from './poses.js'
import { mix } from './skeleton.js'
import { routeOf } from './routes.js'
import { BREATHS, MOVES } from '../data/exercises.js'

export const ease = (t) => {
  const k = Math.max(0, Math.min(1, t))
  return k * k * (3 - 2 * k)
}

/** Sets off gently, keeps an even pace and slows down gently; `r` is the share spent on each end. */
function pace(x, r) {
  const t = Math.max(0, Math.min(1, x))
  const up = (v) => (v < r ? v ** 3 / r ** 2 - v ** 4 / (2 * r ** 3) : v - r / 2)
  return (t < 0.5 ? up(t) : 1 - r - up(1 - t)) / (1 - r)
}

const still = (pose) => {
  let p = pose
  while (p.way) p = p.way.k < 0.5 ? p.way.path.from : p.way.path.to
  return p.id
}
/** Seconds a person needs from one pose to another without hurrying. */
export const travelSecs = (a, b) =>
  Math.max(1.9, Math.min(7, routeOf(still(a), still(b)).secs * 1.45))
/** `t` seconds into the movement from `a` to `b`, which takes `secs`. */
export function travel(a, b, t, secs = travelSecs(a, b)) {
  return mix(a, b, pace(t / secs, routeOf(still(a), still(b)).stops.length > 2 ? 0.3 : 0.48))
}

const named = (name, side) => P[side === 2 && P[`${name}2`] ? `${name}2` : name]
const SUN_BEAT = 5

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
  // most of a beat is movement, the rest is a moment of stillness
  const secs =
    Math.max(0.6 * beat, Math.min(0.92 * beat, routeOf(a.id, b.id).secs * 1.1)) *
    (1 - 0.09 * odd(i))
  return travel(a, b, Math.max(0, t - i * beat), secs)
}

/** The movement of an exercise with several frames, `t` seconds after its start. */
function moveAt(e, time, side, secs = Infinity) {
  const at = (i) => named(e.frames[i], side)
  // circles turn the other way in the second half
  const t = e.rhythm === 'round' && time > secs / 2 ? secs - time : time
  if (e.rhythm === 'round') {
    const i = Math.floor(t / e.beat)
    const n = e.frames.length
    return mix(at(i % n), at((i + 1) % n), t / e.beat - i)
  }
  if (e.rhythm === 'swing') {
    // sets off from the first frame and comes back to it, fastest in the middle
    const x = ((e.frames.length - 1) * (1 - Math.cos((Math.PI * t) / e.beat))) / 2
    const i = Math.min(e.frames.length - 2, Math.floor(x))
    return mix(at(i), at(i + 1), x - i)
  }
  return cycleFrames(e.frames, e.beat, t, side)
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
    if (b.pose === 'walk') return { pose: cycleFrames(['walkA', 'walkB'], 1, t), breath: at.level }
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
