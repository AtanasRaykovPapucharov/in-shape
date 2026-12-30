import { describe, expect, it } from 'vitest'
import { AREAS, GAMES, TESTS, areaOf, isRight, scoreTest } from '@/mind/games'
import { MAX_LEVEL, SYLLOGISMS, isChiral } from '@/mind/puzzles'
import { makeRandom } from '@/mind/random'

const rounds = (id, fn, n = 150) => {
  for (let level = 1; level <= MAX_LEVEL; level++)
    for (let seed = 0; seed < n; seed++)
      fn(GAMES[id].make(level, makeRandom(seed * 97 + level)), level)
}

describe('mind games', () => {
  it('always has exactly one right option and no doubles', () => {
    for (const id of Object.keys(GAMES))
      rounds(id, (q) => {
        expect(q.why.length).toBeGreaterThan(0)
        if (q.type) {
          expect(q.show).toBeGreaterThan(500)
          return expect(isRight(q, q.answer)).toBe(true)
        }
        expect(q.options[q.answer], id).toBeTruthy()
        expect(q.options.length, id).toBeGreaterThan(2)
        const seen = new Set(q.options.map((o) => JSON.stringify(o)))
        expect(seen.size, `${id} ${JSON.stringify(q.options)}`).toBe(q.options.length)
      })
  })
  it('counts and adds correctly', () => {
    rounds('count', (q) => {
      const n = q.stage.items.filter((g) => JSON.stringify(g) === JSON.stringify(q.stage.target))
      expect(Number(q.options[q.answer].text)).toBe(n.length)
    })
    rounds('cubes', (q) => {
      const h = q.stage.heights
      expect(Number(q.options[q.answer].text)).toBe(h.flat().reduce((a, b) => a + b, 0))
      h.forEach((row, y) =>
        row.forEach((v, x) => {
          if (x) expect(row[x - 1]).toBeGreaterThanOrEqual(v)
          if (y) expect(h[y - 1][x]).toBeGreaterThanOrEqual(v)
        }),
      )
    })
    rounds('math', (q) => {
      const [left, right] = q.stage.text.split(' = ')
      const [x, op, y] = left.replace('?', q.options[q.answer].text).split(' ')
      const v = { '+': +x + +y, '−': x - y, '×': x * y }[op]
      expect(v).toBe(Number(right ?? q.options[q.answer].text))
    })
  })
  it('never mixes a turned shape with its mirror image', () => {
    rounds('rotate', (q) => {
      expect(isChiral(q.stage.cells)).toBe(true)
      const own = JSON.stringify(q.stage.cells)
      expect(q.options.filter((o) => JSON.stringify(o.cells) === own)).toHaveLength(1)
    })
  })
  it('has sound logic: every conclusion is checked against all small worlds', () => {
    // a thing belongs to some of the groups a, b, c; a world is a set of such kinds of things
    const kinds = [1, 2, 3, 4, 5, 6, 7]
    const has = (kind, g) => Boolean(kind & (1 << 'abc'.indexOf(g)))
    const holds = (s, world) => {
      const [how, [x, y]] = [s.split(' ')[0], s.split(' ')[1]]
      const xs = world.filter((k) => has(k, x))
      if (how === 'all') return xs.every((k) => has(k, y))
      return (how === 'some') === xs.some((k) => has(k, y))
    }
    for (const f of SYLLOGISMS) {
      const results = new Set()
      for (let m = 1; m < 128; m++) {
        const world = kinds.filter((_, i) => m & (1 << i))
        if (![...'abc'].every((g) => world.some((k) => has(k, g)))) continue
        if (f.given.every((s) => holds(s, world))) results.add(holds(f.ask, world))
      }
      const verdict = results.size > 1 ? 'maybe' : results.has(true) ? 'yes' : 'no'
      expect(verdict, `${f.given} => ${f.ask}`).toBe(f.is)
    }
  })
  it('orders people without contradictions', () => {
    rounds('deduce', (q) => {
      if (q.stage.end) return
      const before = q.stage.lines.map(({ key, params: { x, y } }) =>
        key.endsWith('before') ? [x, y] : [y, x],
      )
      const people = [...new Set(before.flat())]
      const rank = (p) =>
        1 + Math.max(-1, ...before.filter(([, b]) => b === p).map(([a]) => rank(a)))
      const place = { 'ask.first': 0, 'ask.second': 1, 'ask.last': people.length - 1 }[q.ask.key]
      const right = people.filter((p) => rank(p) === place)
      expect(right).toEqual([`@mind.${q.options[q.answer].key}`])
    })
  })
  it('puts every area equally into the tests', () => {
    for (const t of Object.values(TESTS)) {
      const n = Object.keys(AREAS).map((a) => t.plan.filter(([id]) => areaOf(id) === a).length)
      expect(new Set(n).size).toBe(1)
    }
    const all = TESTS.full.plan.map(() => true)
    expect(scoreTest('full', all).total).toBe(100)
    expect(scoreTest('short', []).total).toBe(0)
  })
})
