import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { routeOf, places } from '@/figure/routes'
import { finer } from '@/human/finer'
import { loadModel } from '@/human/load'
import { makeProbes } from '@/human/floor'
import { POSES } from '@/human/poses'
import { makeRest, mirrored, solve, twoBone } from '@/human/solver'
import { alive, between, inert, settle, stateOf } from '@/human/travel'

describe('the skin', () => {
  it('gets rounder without cracks', () => {
    // a flat square of two triangles with normals that lean outwards, like a piece of a ball
    const g = new BufferGeometry()
    const set = (k, a, n) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), n))
    set('position', [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)
    const s = 0.35
    const u = Math.sqrt(1 - 2 * s * s)
    set('normal', [-s, u, -s, s, u, -s, s, u, s, -s, u, s], 3)
    set('uv', new Array(8).fill(0), 2)
    set('pivot', new Array(12).fill(0), 3)
    g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(16), 4))
    const w = new Uint8Array(16)
    for (let i = 0; i < 4; i++) w[i * 4] = 255
    g.setAttribute('skinWeight', new BufferAttribute(w, 4, true))
    g.setIndex([0, 2, 1, 0, 3, 2])
    const f = finer(g, 0.5)
    expect(f.attributes.position.count).toBe(9)
    expect(f.index.count / 3).toBe(8)
    for (let i = 4; i < 9; i++) {
      expect(f.attributes.position.getY(i)).toBeGreaterThan(0.05)
      expect(f.attributes.skinWeight.getX(i)).toBeCloseTo(1)
    }
    expect(finer(g, 5)).toBe(g)
  })
  it.each(['her', 'him'])(
    'of %s follows no more than four bones and knows where to turn',
    async (who) => {
      globalThis.fetch = files
      const m = await loadModel(who)
      for (const k of ['skin', 'top', 'bottom']) {
        const { position, pivot, skinWeight } = m.parts[k].attributes
        const [p, c] = [new Vector3(), new Vector3()]
        for (let i = 0; i < position.count; i += 7) {
          let sum = 0
          for (let j = 0; j < 4; j++) sum += skinWeight.getComponent(i, j)
          expect(sum).toBeCloseTo(1, 2)
          p.fromBufferAttribute(position, i)
          c.fromBufferAttribute(pivot, i)
          expect(p.distanceTo(c), `${k} ${i}`).toBeLessThan(0.75)
        }
      }
    },
  )
})

describe('an arm', () => {
  it('straightens softly, without a snap', () => {
    const o = new Vector3()
    const pole = new Vector3(0, 0, -1)
    let last = null
    for (let d = 0.3; d < 0.5; d += 0.001) {
      const [up] = twoBone(o, new Vector3(d, 0, 0), 0.21, 0.21, pole)
      if (last) expect(up.angleTo(last), `at ${d}`).toBeLessThan(0.05)
      last = up
    }
  })
})

const files = async (url) =>
  new Response(readFileSync(`public/human/${url.split('/').pop().split('?')[0]}`))

describe.each(['her', 'him'])('the movements of %s', (who) => {
  let rest
  let probes
  const still = {}
  const place = (id) => {
    const own = POSES[id] ?? POSES[id.slice(0, -1)]
    const p = still[id] ?? solve(own, rest)
    return (still[id] ??= settle(POSES[id] ? p : mirrored(p), rest, probes, own))
  }
  beforeAll(async () => {
    globalThis.fetch = files
    const model = await loadModel(who)
    rest = makeRest(model.bones)
    probes = makeProbes(model, rest)
  })
  it('never throw an arm or a leg about', () => {
    const N = 40
    for (const a of places())
      for (const b of places()) {
        const { stops, at, secs } = routeOf(a, b)
        if (a === b || stops.length > 2) continue
        const states = stops.map(place)
        let last = null
        for (let k = 0; k <= N; k++) {
          const now = between(states, at, (k / N) * secs, rest, probes)
          for (const n in now.q) {
            if (!last || /Hand\w/.test(n)) continue
            const speed = now.q[n].angleTo(last.q[n]) / (secs / N)
            expect(speed, `${a} > ${b} at ${k}/${N}: ${n}`).toBeLessThan(26)
          }
          last = now
        }
      }
  }, 60000)
})

describe('a living body', () => {
  it('keeps its feet in place, lets the arms swing and comes to rest', async () => {
    globalThis.fetch = files
    const model = await loadModel('her')
    const rest = makeRest(model.bones)
    const probes = makeProbes(model, rest)
    const [a, b] = ['cat', 'cow'].map((id) =>
      settle(solve(POSES[id], rest), rest, probes, POSES[id]),
    )
    let now = null
    const start = alive(a, rest, 0)
    for (let i = 0; i < 240; i++) {
      now = inert(now, alive(i < 5 ? a : b, rest, 0, 0.5), 1 / 60, rest)
      const at = now.held.lL?.t ?? start.at.LeftFoot
      expect(at.distanceTo(a.at.LeftFoot)).toBeLessThan(0.02)
      for (const n in now.q) expect(Number.isFinite(now.q[n].w), n).toBe(true)
    }
    const end = alive(b, rest, 0, 0.5)
    for (const n of ['Head', 'Spine2', 'LeftUpLeg'])
      expect(now.q[n].angleTo(end.q[n]), n).toBeLessThan(0.02)
  })
  it('keeps joined palms together while the body bends', async () => {
    globalThis.fetch = files
    const model = await loadModel('her')
    const rest = makeRest(model.bones)
    const probes = makeProbes(model, rest)
    const S = ['armsUpFront', 'sideBend'].map((id) =>
      settle(solve(POSES[id], rest), rest, probes, POSES[id]),
    )
    const apart = (s) => s.at.LeftHand.distanceTo(s.at.RightHand)
    const most = Math.max(...S.map(apart)) + 0.012
    let now = null
    for (let i = 0; i < 150; i++) {
      const t = i / 60
      const body = between(S, [0, 1.5], Math.min(1.5, t), rest, probes)
      now = inert(now, alive(body, rest, t, 0.5), 1 / 60, rest)
      expect(apart(stateOf({ ...now, pins: {} }, rest)), `at ${t}`).toBeLessThan(most)
    }
  })
})
