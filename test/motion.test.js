import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { BREATHS, MOVES } from '@/data/exercises'
import { danceAt, previewAt, travelSecs } from '@/figure/animate'
import P, { SUN } from '@/figure/poses'
import { places, routeOf } from '@/figure/routes'
import { loadModel } from '@/human/load'
import { lowest, makeProbes } from '@/human/floor'
import { POSES } from '@/human/poses'
import { makeRest, mirrored, solve } from '@/human/solver'
import { between, settle } from '@/human/travel'

const spec = (id) => POSES[id] ?? POSES[id.replace(/2$/, '')]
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
    for (const id of places()) expect(spec(id), id).toBeTruthy()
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
        expect(secs, `${a} > ${b}`).toBeLessThan(13)
        if (P[a] && P[b]) expect(travelSecs(P[a], P[b])).toBeLessThan(8)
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
  const still = {}
  const place = (id) => {
    if (!still[id]) {
      const p = solve(spec(id), rest)
      still[id] = settle(POSES[id] ? p : mirrored(p), rest, probes, spec(id))
    }
    return still[id]
  }
  const deepest = (s) =>
    Object.keys(probes).reduce(
      (a, part) => {
        const y = lowest(probes, part, s.W, s.at)
        return y < a[0] ? [y, part] : a
      },
      [0, ''],
    )
  beforeAll(async () => {
    globalThis.fetch = async (url) =>
      new Response(readFileSync(`public/human/${url.split('/').pop().split('?')[0]}`))
    const model = await loadModel(body)
    rest = makeRest(model.bones)
    probes = makeProbes(model, rest)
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
