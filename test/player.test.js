import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import P, { SUN } from '@/figure/poses'
import { nearest } from '@/figure/skeleton'
import { joinIn, poseAt, previewAt, travel, travelSecs } from '@/figure/animate'
import { BREATHS, MOVES } from '@/data/exercises'
import { useRunner } from '@/composables/useRunner'

const steps = [
  ...Object.keys(MOVES).map((id) => ({
    id,
    type: MOVES[id].kind,
    secs: 40,
    round: 1,
    ...(MOVES[id].sides && { side: 2 }),
  })),
  ...Object.keys(BREATHS).map((id) => ({
    id,
    type: 'breath',
    phases: BREATHS[id].phases,
    secs: 60,
  })),
]
/** Everything the 3D figure needs to know about a pose. */
const sound = (pose) => {
  if (!pose.way) return Boolean(P[pose.id])
  const { path, k } = pose.way
  return (
    k >= 0 && k <= 1 && P[nearest(pose)] && (path.stops?.every((id) => P[id]) || sound(path.from))
  )
}

describe('the way from one step into the next', () => {
  it('begins every step in a still pose that the body can go to', () => {
    for (const s of steps) expect(P[poseAt(s, 0).pose.id], s.id).toBeTruthy()
    for (const id in MOVES) expect(sound(previewAt(id, 0)), id).toBeTruthy()
  })
  it('can be left at any moment for any other step', () => {
    steps.forEach((s, i) => {
      for (const t of [0, 0.4, 1.7, 5, 6.33, 39.99]) {
        const from = poseAt(s, t).pose
        expect(sound(from), `${s.id} at ${t}`).toBeTruthy()
        const next = steps[(i * 7 + 3) % steps.length]
        const target = poseAt(next, 0).pose
        for (const at of [0, 0.5, 2, 20]) {
          const way = travel(from, target, at)
          expect(sound(way), `${s.id} > ${next.id}`).toBeTruthy()
          // pressed again on the way
          expect(sound(travel(way, P.child, 0.7))).toBeTruthy()
        }
      }
    })
  })
  it('joins a movement where it is by then, in a natural time', () => {
    for (const s of steps)
      for (const from of [P.mountain, P.prone, travel(P.meditate, P.cobra, 1.1)]) {
        const join = joinIn(from, s)
        if (!join) {
          expect(nearest(from)).toBe(poseAt(s, 0).pose.id)
          continue
        }
        expect(join.to, s.id).toBeTruthy()
        expect(join.secs).toBeGreaterThanOrEqual(travelSecs(from, join.to) - 1e-6)
        expect(nearest(poseAt(s, join.secs).pose), s.id).toBe(join.to.id)
      }
  })
  it('needs nothing when the body is already there', () => {
    expect(joinIn(P.cobra, { id: 'cobra', type: 'hold', secs: 40 })).toBe(null)
  })
  it('has time for every place of the sun salutation', () => {
    for (let i = 1; i < SUN.length; i++)
      expect(travelSecs(P[SUN[i - 1][0]], P[SUN[i][0]]), SUN[i][0]).toBeLessThanOrEqual(5)
  })
})

describe('the buttons of the player', () => {
  const list = [
    { id: 'cat', type: 'move', secs: 40 },
    { id: 'cobra', type: 'hold', secs: 40 },
    { id: 'child', type: 'hold', secs: 40 },
  ]
  let run, on
  beforeEach(() => {
    vi.useFakeTimers()
    on = vi.fn()
    run = effectScope().run(() => useRunner(list, on))
    run.enter(0)
    run.play()
  })
  it('goes one exercise on with every press, also during the preparation', () => {
    run.next()
    expect([run.index.value, run.phase.value]).toEqual([1, 'prep'])
    run.next()
    expect([run.index.value, run.phase.value]).toEqual([2, 'prep'])
    run.next()
    expect(run.finished.value).toBe(true)
    expect(on).toHaveBeenLastCalledWith('done', list[2])
  })
  it('goes one exercise back with every press, also in the middle of the work', () => {
    run.next()
    run.next()
    run.ready()
    vi.advanceTimersByTime(5000)
    expect(run.phase.value).toBe('work')
    run.prev()
    expect([run.index.value, run.phase.value]).toEqual([1, 'prep'])
    run.prev()
    run.prev()
    expect([run.index.value, run.elapsed.value]).toEqual([0, 0])
  })
  it('starts the work at once when somebody is ready', () => {
    run.ready()
    expect([run.index.value, run.phase.value]).toEqual([0, 'work'])
    run.ready()
    expect(run.elapsed.value).toBe(0)
    expect(run.phase.value).toBe('work')
  })
})
