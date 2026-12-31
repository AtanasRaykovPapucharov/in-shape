import { beforeAll, describe, expect, it } from 'vitest'
import { BREATHS, MOVES } from '@/data/exercises'
import { danceAt, previewAt, travelSecs } from '@/figure/animate'
import P, { SUN } from '@/figure/poses'
import { places, routeOf } from '@/figure/routes'
import { lowest } from '@/human/floor'
import { between, crossings, touches } from '@/human/travel'
import { specOf } from '@/human/still'
import { bodyOf } from './body'

const used = [
  ...new Set([
    ...Object.values(MOVES).flatMap((e) =>
      e.sides ? e.frames.flatMap((f) => [f, `${f}2`]) : e.frames,
    ),
    ...Object.values(BREATHS).map((b) => (b.pose === 'walk' ? 'walkA' : b.pose)),
    ...SUN.map(([name]) => name),
  ]),
]

describe('routes', () => {
  it('know every pose and every passing place', () => {
    for (const id of places()) expect(specOf(id), id).toBeTruthy()
    for (const id of used) expect(places(), id).toContain(id)
  })
  it('lead from every exercise to every other one in a few natural steps', () => {
    for (const a of used)
      for (const b of used) {
        const { stops, secs } = routeOf(a, b)
        expect(stops[0]).toBe(a)
        expect(stops.at(-1)).toBe(b)
        if (a !== b)
          expect(stops.length > 2 || routeOf(b, a).stops.length === 2, `${a} ${b}`).toBe(true)
        expect(secs, `${a} > ${b}`).toBeLessThan(15)
        if (P[a] && P[b]) expect(travelSecs(P[a], P[b])).toBeLessThanOrEqual(9)
      }
  })
  it('previews never leave the known poses', () => {
    for (let t = 0; t < 60; t += 0.7) expect(danceAt(t).id ?? danceAt(t).way).toBeTruthy()
    for (const id in MOVES)
      for (let t = 0; t < 40; t += 0.7) {
        const p = previewAt(id, t)
        expect(p.id ?? p.way, `${id} at ${t}`).toBeTruthy()
      }
  })
})

describe.each(['her', 'him'])('the body of %s', (body) => {
  let rest
  let probes
  let place
  const deepest = (s) =>
    Object.keys(probes)
      .filter((part) => Array.isArray(probes[part]))
      .reduce(
        (a, part) => {
          const y = lowest(probes, part, s.W, s.at)
          return y < a[0] ? [y, part] : a
        },
        [0, ''],
      )
  beforeAll(async () => {
    ;({ rest, probes, place } = await bodyOf(body))
  })

  it('lies, sits and stands on the floor, not in it', () => {
    for (const id of places()) {
      const [y, part] = deepest(place(id))
      expect(y, `${id}: ${part}`).toBeGreaterThan(-0.012)
    }
  })
  it('rests on the floor with its whole weight: no knee, foot or hand hangs in the air', () => {
    const low = (s, part) => lowest(probes, part, s.W, s.at)
    const lying = 'prone cobra sphinx halfLocust proneWide'.split(' ')
    const kneeling = 'allFours cat cow kneeling halfKneel birdDog hero child yogaMudra pushUp'
    for (const id of [...lying, ...kneeling.split(' ')]) {
      const s = place(id)
      expect(low(s, 'toeL'), `${id}: toes`).toBeLessThan(0.01)
      expect(low(s, 'ankleL'), `${id}: ankle`).toBeLessThan(0.012)
      expect(low(s, 'kneeL'), `${id}: knee`).toBeLessThan(0.03)
      if (lying.includes(id)) expect(low(s, 'Seat'), `${id}: hips`).toBeLessThan(0.04)
    }
    for (const id of 'allFours cat cow cobra pushUp child plank downDog'.split(' '))
      for (const part of ['handL', 'handR'])
        expect(low(place(id), part), `${id}: ${part}`).toBeLessThan(0.01)
  })
  it('keeps its arms and legs out of each other and of the trunk', () => {
    // measured with the skin itself; soft skin and clothes give way a little
    const deep = (list) => Math.max(...list.map((x) => x.most))
    for (const id of places()) {
      expect(deep(touches(place(id), rest, probes)), `${id}: arms`).toBeLessThan(0.014)
      expect(deep(crossings(place(id), rest, probes)), `${id}: legs`).toBeLessThan(0.014)
    }
    for (const a of places())
      for (const b of places()) {
        const { stops, at } = routeOf(a, b)
        if (a === b || stops.length > 2) continue
        for (let k = 1; k < 8; k++) {
          const s = between(stops.map(place), at, (k / 8) * at[1], rest, probes)
          // after a change of a pose or a route: npm run ways
          expect(deep(touches(s, rest, probes)), `${a} > ${b} at ${k}/8: arms`).toBeLessThan(0.03)
          expect(deep(crossings(s, rest, probes)), `${a} > ${b} at ${k}/8: legs`).toBeLessThan(0.03)
        }
      }
  }, 240000)
  it('sits with the same legs in front when it turns to the other side', () => {
    for (const id of ['neckTurn', 'elbowTwist', 'push'])
      for (const foot of ['LeftFoot', 'RightFoot']) {
        const [a, b] = [place(id), place(`${id}2`)].map((s) => s.at[foot])
        expect(a.distanceTo(b), `${id}: ${foot}`).toBeLessThan(0.03)
      }
  })
  it('stays above the floor on the way from one pose to the next', () => {
    for (const a of places())
      for (const b of places()) {
        const { stops, at, secs } = routeOf(a, b)
        if (a === b || stops.length > 2) continue
        const states = stops.map(place)
        for (let k = 1; k < 16; k++) {
          const [y, part] = deepest(between(states, at, (k / 16) * secs, rest, probes))
          expect(y, `${a} > ${b} at ${k}/16: ${part}`).toBeGreaterThan(-0.02)
        }
      }
  }, 60000)
})
