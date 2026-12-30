import P, { SUN } from './poses.js'
import { mix } from './skeleton.js'
import { BREATHS, EXERCISES } from '../data/exercises.js'

export const ease = (t) => {
  const k = Math.max(0, Math.min(1, t))
  return k * k * (3 - 2 * k)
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

function cycleFrames(frames, beat, t, side) {
  const n = frames.length
  const i = Math.floor(t / beat)
  const k = (t % beat) / beat
  // travel during the first 60% of a beat, then rest
  return mix(named(frames[(i + n - 1) % n], side), named(frames[i % n], side), ease(k / 0.6))
}

export function sunAt(t, round = 1) {
  const i = Math.min(SUN.length - 1, Math.floor(t / SUN_BEAT))
  const swap = round % 2 === 0
  const get = (j) => {
    const name = SUN[j][0]
    if (!name.startsWith('lungeLow')) return P[name]
    return P[(name === 'lungeLow') === swap ? 'lungeLow2' : 'lungeLow']
  }
  const k = ease((t - i * SUN_BEAT) / 1.7)
  return { index: i, cue: SUN[i][1], pose: i === 0 ? P.prayer : mix(get(i - 1), get(i), k) }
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
  const e = EXERCISES[step.id]
  const breath = 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 6)
  if (step.type === 'flow') return { pose: sunAt(t, step.round).pose, breath }
  if (step.type === 'move') return { pose: cycleFrames(e.frames, e.beat, t, step.side), breath }
  const last = e.frames.length - 1
  if (last > 0 && t < e.beat) {
    return {
      pose: mix(named(e.frames[0], step.side), named(e.frames[last], step.side), ease(t / e.beat)),
      breath,
    }
  }
  return { pose: named(e.frames[last], step.side), breath }
}

/** Endless preview used on exercise pages. */
export function previewAt(id, t) {
  const e = EXERCISES[id]
  if (e.kind === 'flow') {
    const total = SUN.length * 2.4
    const s = (t % total) / 2.4
    const i = Math.floor(s)
    const from = P[SUN[(i + SUN.length - 1) % SUN.length][0]]
    return mix(from, P[SUN[i][0]], ease((s - i) / 0.55))
  }
  if (e.kind === 'move') return cycleFrames(e.frames, e.beat, t)
  if (e.sides) return cycleFrames([e.frames[0], `${e.frames[0]}2`], 5, t)
  if (e.frames.length > 1) return cycleFrames(e.frames, e.beat, t)
  return P[e.frames[0]]
}

/** The single most telling pose, for thumbnails. */
export const keyPose = (id) => {
  const e = EXERCISES[id]
  if (e.kind === 'flow') return P.downDog
  if (id === 'sideBend') return P.sideBend
  if (id === 'flashRelax') return P.tense
  return P[e.frames[e.frames.length - 1]]
}
export const breathPose = (id) => (BREATHS[id].pose === 'walk' ? P.walkA : P[BREATHS[id].pose])
