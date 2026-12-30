import * as P from './puzzles'

/** What the mind can practise, area by area. `poses` has a page of its own. */
export const AREAS = {
  memory: ['poses', 'digits', 'grid'],
  logic: ['matrix', 'deduce', 'odd'],
  attention: ['stroop', 'count'],
  numbers: ['series', 'math'],
  space: ['rotate', 'cubes'],
}
/** `sprint` games run against the clock, the others ask ten questions. */
export const GAMES = {
  digits: { make: P.digits },
  grid: { make: P.grid },
  matrix: { make: P.matrix },
  deduce: { make: P.deduce },
  odd: { make: P.odd },
  stroop: { make: P.stroop, sprint: 45 },
  count: { make: P.count },
  series: { make: P.series },
  math: { make: P.math, sprint: 60 },
  rotate: { make: P.rotate },
  cubes: { make: P.cubes },
}
export const areaOf = (id) => Object.keys(AREAS).find((a) => AREAS[a].includes(id))

export const ROUNDS = 10
/** Right answers that count as a won game. */
export const goalFor = (id) => (GAMES[id].sprint ? 12 : 6)

/** The tests: the same number of questions from every area, from easy to hard. */
export const TESTS = {
  short: {
    minutes: 6,
    plan: [
      ['matrix', 2],
      ['series', 2],
      ['grid', 3],
      ['rotate', 2],
      ['count', 3],
      ['deduce', 4],
      ['math', 5],
      ['digits', 5],
      ['cubes', 5],
      ['stroop', 5],
    ],
  },
  full: {
    minutes: 15,
    plan: [
      ['matrix', 1],
      ['series', 1],
      ['grid', 2],
      ['rotate', 1],
      ['count', 2],
      ['odd', 3],
      ['math', 4],
      ['digits', 4],
      ['cubes', 3],
      ['stroop', 5],
      ['matrix', 4],
      ['series', 4],
      ['grid', 5],
      ['rotate', 5],
      ['count', 5],
      ['deduce', 5],
      ['math', 7],
      ['digits', 7],
      ['cubes', 6],
      ['stroop', 6],
      ['matrix', 7],
      ['series', 8],
      ['grid', 7],
      ['rotate', 8],
      ['count', 8],
    ],
  },
}

export const isRight = (q, given) =>
  q.type === 'cells'
    ? Array.isArray(given) && [...given].sort((a, b) => a - b).join() === q.answer.join()
    : given === q.answer

/** Points from 0 to 100 for each area; harder questions weigh more. */
export function scoreTest(kind, right) {
  const got = {}
  const all = {}
  TESTS[kind].plan.forEach(([id, level], i) => {
    const area = areaOf(id)
    all[area] = (all[area] ?? 0) + level + 2
    got[area] = (got[area] ?? 0) + (right[i] ? level + 2 : 0)
  })
  const areas = Object.fromEntries(
    Object.keys(AREAS).map((a) => [a, Math.round((100 * got[a]) / all[a])]),
  )
  const values = Object.values(areas)
  return { areas, total: Math.round(values.reduce((a, b) => a + b, 0) / values.length) }
}
