import { beforeAll, describe, expect, it } from 'vitest'
import { MOVES } from '@/data/exercises'
import P from '@/figure/poses'
import { poseAt, previewAt, travel, travelSecs } from '@/figure/animate'
import { routeOf } from '@/figure/routes'
import { alive, between, inert, spread, touches } from '@/human/travel'
import { bodyOf } from './body'

describe.each(['her', 'him'])('%s moves like a person', (who) => {
  let rest, probes, place, state
  beforeAll(async () => {
    ;({ rest, probes, place } = await bodyOf(who))
    state = ({ id, way }) => {
      if (!way) return place(id)
      const { stops, at } = way.path.stops ? way.path : routeOf(way.path.from.id, way.path.to.id)
      return between(stops.map(place), at, way.k * at.at(-1), rest, probes)
    }
  })
  /** Speed of a joint in every picture of a movement that takes a second. */
  const speeds = (a, b, joint, n = 60) => {
    const at = Array.from(
      { length: n + 1 },
      (_, i) => state(travel(P[a], P[b], i / n, 1)).at[joint],
    )
    return at.slice(1).map((p, i) => p.distanceTo(at[i]) * n)
  }
  const peak = (v) => v.indexOf(Math.max(...v)) / v.length
  it('sets off sooner than it arrives, without haste in the middle', () => {
    for (const [a, b, joint] of [
      ['seatedLong', 'seatedFold', 'Head'],
      ['standFront', 'armsUpFront', 'LeftForeArm'],
      ['mountain', 'chair', 'Hips'],
    ]) {
      const v = speeds(a, b, joint)
      const mean = v.reduce((x, y) => x + y) / v.length
      expect(peak(v), `${a} > ${b}`).toBeGreaterThan(0.25)
      expect(peak(v), `${a} > ${b}`).toBeLessThan(0.52)
      // a movement that is eased twice is almost three times as fast in the middle
      expect(Math.max(...v) / mean, `${a} > ${b}`).toBeLessThan(2.4)
    }
  })
  it('lets a movement run through the body: hips before the head, shoulders before hands', () => {
    const turned = (a, b, bone) => {
      const [from, to] = [place(a), place(b)]
      const all = from.q[bone].angleTo(to.q[bone])
      for (let i = 1; i <= 100; i++)
        if (state(travel(P[a], P[b], i / 100, 1)).q[bone].angleTo(from.q[bone]) > all / 2) return i
    }
    const bend = ['hero', 'child']
    expect(turned(...bend, 'Head')).toBeGreaterThan(turned(...bend, 'Hips') + 4)
    const arms = ['mountain', 'chair']
    expect(turned(...arms, 'LeftHand')).toBeGreaterThan(turned(...arms, 'LeftArm') + 2)
  })
  it('goes round and to and fro without a stop', () => {
    const v = []
    let last = null
    for (let t = 3; t < 3 + 8 * MOVES.grind.beat; t += 0.05) {
      const p = state(previewAt('grind', t)).at.Head
      if (last) v.push(p.distanceTo(last))
      last = p
    }
    expect(Math.min(...v) / Math.max(...v)).toBeGreaterThan(0.3)
  })
  it('walks: the standing foot stays on the floor while the other one swings', () => {
    let low = 0
    for (let t = 0; t < 3.8; t += 0.05) {
      const { at } = state(
        poseAt({ type: 'breath', id: 'walk', phases: [{ k: 'in', s: 4 }] }, t).pose,
      )
      const y = [at.LeftFoot.y, at.RightFoot.y].map((v) => v / (rest.leg / 0.7655))
      expect(Math.min(...y)).toBeLessThan(0.12)
      low = Math.max(low, Math.max(...y))
    }
    expect(low).toBeGreaterThan(0.12)
  })
  it('keeps its swinging arms out of the body from the first picture to the last', () => {
    for (const id in MOVES) {
      let last = null
      for (let i = 0; i < 30 * 13; i++) {
        const t = i / 30
        last = inert(last, alive(state(previewAt(id, t)), rest, t, 0.5), 1 / 30, rest, probes)
        if (i % 4) continue
        const s = { ...last, ...spread(last.q, last.hips, rest) }
        const deep = Math.max(...touches(s, rest, probes).map((x) => x.most))
        expect(deep, `${id} at ${t.toFixed(2)}`).toBeLessThan(0.035)
      }
    }
  }, 120000)
  it('takes its time for long ways', () => {
    expect(travelSecs(P.seatedLong, P.boat)).toBeGreaterThan(2.8)
  })
})
