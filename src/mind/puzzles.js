/**
 * Every puzzle is generated, so no two rounds are the same. A generator takes a level
 * (1 to 8) and a random source and returns:
 *
 *   ask      what to do: { key, params }
 *   stage    what to look at, drawn by PuzzleStage.vue
 *   show     milliseconds the stage stays visible, for memory puzzles
 *   options  the choices with `answer` as the index of the right one
 *   type     'choice' (default), 'keys' (type digits) or 'cells' (tap squares)
 *   why      the explanation: a list of { key, params }
 *
 * Texts are keys under `mind.` in src/i18n; a parameter starting with @ is itself a key.
 */
export const MAX_LEVEL = 8
export const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'hexagon']

const say = (key, params) => ({ key, params })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const text = (v) => ({ kind: 'text', text: String(v) })

/** Puts the right option among the wrong ones and remembers where it went. */
function choices(r, right, wrong) {
  const options = r.shuffle([right, ...wrong])
  return { options, answer: options.indexOf(right) }
}
/** Wrong numbers close to the right one. */
function near(r, n, hints = [], count = 3) {
  const out = new Set(hints.filter((v) => Number.isInteger(v) && v !== n && v > 0))
  const steps = r.shuffle([1, -1, 2, -2, 3, -3, 5, -5, 10, -10])
  for (const s of steps) {
    if (out.size >= count + 2) break
    if (n + s > 0) out.add(n + s)
  }
  return r.sample([...out], count)
}

/* ---------- logic ---------- */

const RULES = {
  col: (row, col) => col,
  row: (row) => row,
  each: (row, col) => (row + col) % 3,
  back: (row, col) => (row + 2 * col) % 3,
}
/** A 3 by 3 table with a missing last picture. */
export function matrix(level, r) {
  const turning = level >= 3 && r.next() < 0.4
  const names = [turning ? 'turn' : 'shape', 'fill', 'count']
  const moving = r.shuffle(names).slice(0, level <= 2 ? 1 : level <= 5 ? 2 : 3)
  const easy = ['col', 'row']
  const hard = ['each', 'back']
  const shapes = r.sample(SHAPES, 3)
  const values = {
    shape: shapes,
    fill: r.shuffle([0, 1, 2]),
    count: r.pick([
      [1, 2, 3],
      [3, 2, 1],
    ]),
    turn: r.pick([
      [0, 90, 180],
      [0, 45, 90],
      [0, 120, 240],
    ]),
  }
  const rules = {}
  moving.forEach((name, i) => {
    rules[name] = r.pick(level >= 6 || (level >= 4 && i === 0) || level === 2 ? hard : easy)
  })
  // two features that follow the same rule would only look like one
  if (moving.length > 1 && new Set(Object.values(rules)).size === 1)
    rules[moving[1]] = r.pick(Object.keys(RULES).filter((k) => k !== rules[moving[0]]))
  const fixed = {
    shape: turning ? 'arrow' : shapes[0],
    fill: r.pick([0, 2]),
    count: 1,
    turn: 0,
  }
  const cell = (row, col) => {
    const at = (name) => (rules[name] ? values[name][RULES[rules[name]](row, col)] : fixed[name])
    return {
      kind: 'glyph',
      shape: at('shape'),
      fill: at('fill'),
      count: at('count'),
      turn: at('turn'),
    }
  }
  const cells = Array.from({ length: 9 }, (_, i) => cell(Math.floor(i / 3), i % 3))
  const right = cells[8]
  const wrong = []
  const add = (g) => {
    if (!same(g, right) && !wrong.some((w) => same(w, g))) wrong.push(g)
  }
  const change = (g, name) => ({
    ...g,
    [name]: r.pick(values[name].filter((v) => v !== g[name])),
  })
  for (let i = 0; i < 60; i++) {
    const once = change(right, r.pick(moving))
    add(i % 3 === 2 ? change(once, r.pick(names)) : once)
    if (i > 12) add(change(right, r.pick(names)))
  }
  return {
    ask: say('ask.matrix'),
    stage: { kind: 'matrix', cells: cells.slice(0, 8) },
    ...choices(r, right, wrong.slice(0, level <= 2 ? 3 : 5)),
    why: moving.map((name) =>
      say('why.matrix', { what: `@mind.what.${name}`, how: `@mind.rule.${rules[name]}` }),
    ),
  }
}

/** Tells whether one card is alone against all others in some feature. */
const loners = (rows) =>
  Object.keys(rows[0]).flatMap((k) => {
    const all = rows.map((o) => o[k])
    return all
      .map((v, i) => [k, i, all.filter((x) => x === v).length === 1])
      .filter(([, i, alone]) => alone && new Set(all.filter((_, j) => j !== i)).size === 1)
      .map(([key, i]) => [key, i])
  })
const isSquare = (n) => Number.isInteger(Math.sqrt(n))
const isPrime = (n) =>
  n > 1 &&
  !Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).some((d) => n % d === 0)

/** Which one does not belong? */
export function odd(level, r) {
  const size = level <= 3 ? 4 : level <= 6 ? 5 : 6
  if (level >= 3 && r.next() < 0.45) return oddNumber(level, size, r)
  for (;;) {
    const rows = Array.from({ length: size }, () => ({
      shape: r.pick(SHAPES),
      fill: r.pick([0, 1, 2]),
      count: r.int(1, 3),
    }))
    const key = r.pick(['shape', 'fill', 'count'])
    const at = r.int(0, size - 1)
    const [a, b] = r.sample(key === 'shape' ? SHAPES : key === 'fill' ? [0, 1, 2] : [1, 2, 3], 2)
    rows.forEach((o, i) => (o[key] = i === at ? b : a))
    const found = loners(rows)
    if (found.length !== 1 || new Set(rows.map((o) => JSON.stringify(o))).size < size) continue
    return {
      ask: say('ask.odd'),
      options: rows.map((o) => ({ kind: 'glyph', turn: 0, ...o })),
      answer: at,
      why: [say(`why.odd_${key}`)],
    }
  }
}
function oddNumber(level, size, r) {
  const kinds = {
    even: [(n) => n % 2 === 0, 4, 60],
    times3: [(n) => n % 3 === 0, 3, 60],
    times5: [(n) => n % 5 === 0, 5, 95],
    ...(level >= 5 && {
      square: [isSquare, 4, 144],
      prime: [isPrime, 2, 60],
      times7: [(n) => n % 7 === 0, 7, 98],
    }),
  }
  const name = r.pick(Object.keys(kinds))
  const [test, lo, hi] = kinds[name]
  const all = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
  for (;;) {
    const good = r.sample(all.filter(test), size - 1)
    const bad = r.pick(all.filter((n) => !test(n)))
    const list = r.shuffle([...good, bad])
    const features = list.map((n) => ({
      two: n % 2,
      three: n % 3 === 0,
      five: n % 5 === 0,
      seven: n % 7 === 0,
      square: isSquare(n),
      prime: isPrime(n),
      digits: String(n).length,
    }))
    const at = list.indexOf(bad)
    if (loners(features).some(([, i]) => i !== at)) continue
    return {
      ask: say('ask.odd'),
      options: list.map(text),
      answer: at,
      why: [say(`why.${name}`, { n: bad })],
    }
  }
}

/** Two statements about groups A, B, C and what follows. Checked by brute force in the tests. */
export const SYLLOGISMS = [
  { given: ['all ab', 'all bc'], ask: 'all ac', is: 'yes', level: 1 },
  { given: ['all ab', 'none bc'], ask: 'some ac', is: 'no', level: 2 },
  { given: ['all ab', 'all bc'], ask: 'all ca', is: 'maybe', level: 3 },
  { given: ['none ab', 'all cb'], ask: 'none ac', is: 'yes', level: 3 },
  { given: ['some ab', 'all bc'], ask: 'some ac', is: 'yes', level: 4 },
  { given: ['all ab', 'all cb'], ask: 'all ac', is: 'maybe', level: 5 },
  { given: ['some ab', 'all bc'], ask: 'all ac', is: 'maybe', level: 5 },
  { given: ['some ab', 'some bc'], ask: 'some ac', is: 'maybe', level: 6 },
  { given: ['some ab', 'none bc'], ask: 'all ac', is: 'no', level: 7 },
  { given: ['all ab', 'some bc'], ask: 'some ac', is: 'maybe', level: 7 },
  { given: ['none ab', 'some cb'], ask: 'all ca', is: 'no', level: 8 },
]
export const GROUPS = 9
export const PEOPLE = 6
export function deduce(level, r) {
  if (level === 1 || r.next() < 0.4) return order(level, r)
  const form = r.pick(SYLLOGISMS.filter((f) => f.level <= level && f.level >= level - 4))
  const words = r.sample(
    Array.from({ length: GROUPS }, (_, i) => i),
    3,
  )
  const line = (s) => {
    const [kind, pair] = s.split(' ')
    const [x, y] = [...pair].map((c) => `@mind.groups[${words['abc'.indexOf(c)]}]`)
    return say(`say.${kind}`, { x, y })
  }
  const answers = ['yes', 'no', 'maybe']
  return {
    ask: say('ask.deduce'),
    stage: { kind: 'lines', lines: form.given.map(line), end: line(form.ask) },
    options: answers.map((a) => ({ kind: 'say', key: `follows.${a}` })),
    answer: answers.indexOf(form.is),
    why: [say(`why.${form.is}`)],
  }
}
function order(level, r) {
  const n = level <= 2 ? 3 : level <= 5 ? 4 : 5
  const line = r.sample(
    Array.from({ length: PEOPLE }, (_, i) => i),
    n,
  )
  const name = (i) => `@mind.people[${i}]`
  const clues = line.slice(1).map((b, i) => {
    const after = level >= 3 && r.next() < 0.5
    return after
      ? say('say.after', { x: name(b), y: name(line[i]) })
      : say('say.before', { x: name(line[i]), y: name(b) })
  })
  const place = r.pick(n > 3 ? [0, 1, n - 1] : [0, n - 1])
  const options = r.shuffle(line)
  return {
    ask: say(place === 0 ? 'ask.first' : place === 1 ? 'ask.second' : 'ask.last'),
    stage: { kind: 'lines', lines: level >= 3 ? r.shuffle(clues) : clues },
    options: options.map((i) => ({ kind: 'say', key: `people[${i}]` })),
    answer: options.indexOf(line[place]),
    why: [{ key: 'why.order', list: line.map((i) => `people[${i}]`) }],
  }
}

/* ---------- numbers ---------- */

const SERIES = [
  (r) => {
    const d = r.int(2, 6)
    return { next: (a) => a.at(-1) + d, start: [r.int(1, 12)], why: say('why.add', { d }) }
  },
  (r) => {
    const d = r.int(3, 9)
    return { next: (a) => a.at(-1) - d, start: [r.int(60, 95)], why: say('why.take', { d }) }
  },
  (r) => {
    const k = r.int(2, 3)
    return { next: (a) => a.at(-1) * k, start: [r.int(1, 5)], why: say('why.times', { k }) }
  },
  (r) => {
    const d = r.int(1, 3)
    return {
      next: (a) => a.at(-1) + d + a.length - 1,
      start: [r.int(1, 9)],
      why: say('why.grow'),
    }
  },
  (r) => {
    const [x, y] = [r.int(5, 9), r.int(1, 4)]
    return {
      next: (a) => a.at(-1) + (a.length % 2 ? x : -y),
      start: [r.int(3, 15)],
      why: say('why.swing', { x, y }),
      length: 6,
    }
  },
  (r) => ({
    next: (a) => a.at(-1) + a.at(-2),
    start: [r.int(1, 4), r.int(3, 7)],
    why: say('why.sum'),
    length: 6,
  }),
  (r) => {
    const c = r.int(-1, 3)
    return {
      next: (a) => (a.length + 1) ** 2 + c,
      start: [1 + c],
      why: c ? say('why.squaresPlus', { c: c > 0 ? `+ ${c}` : `− ${-c}` }) : say('why.squares'),
    }
  },
  (r) => {
    const c = r.int(1, 3)
    return {
      next: (a) => a.at(-1) * 2 + c,
      start: [r.int(1, 4)],
      why: say('why.doublePlus', { c }),
    }
  },
]
export function series(level, r) {
  const { next, start, why, length = 5 } = r.pick(SERIES.slice(Math.max(0, level - 3), level))(r)
  const items = [...start]
  while (items.length < length) items.push(next(items))
  const right = next(items)
  const step = items.at(-1) - items.at(-2)
  const wrong = near(r, right, [items.at(-1) + step, right + step])
  const c = choices(r, right, wrong)
  return {
    ask: say('ask.series'),
    stage: { kind: 'series', items },
    options: c.options.map(text),
    answer: c.answer,
    why: [why],
  }
}

export function math(level, r) {
  const kinds = [
    () => [r.int(2, 9), '+', r.int(2, 9)],
    () => [r.int(11, 49), '+', r.int(3, 9)],
    () => [r.int(20, 60), '−', r.int(4, 19)],
    () => [r.int(3, 9), '×', r.int(3, 9)],
    () => [r.int(25, 89), '+', r.int(16, 69)],
    () => [r.int(60, 140), '−', r.int(17, 58)],
    () => [r.int(11, 19), '×', r.int(3, 9)],
    () => [r.int(12, 25), '×', r.int(6, 12)],
  ]
  const [x, op, y] = r.pick(kinds.slice(Math.max(0, level - 2), level))()
  const total = { '+': x + y, '−': x - y, '×': x * y }[op]
  const hidden = level >= 4 && op !== '×' && r.next() < 0.35
  const right = hidden ? y : total
  const hints = op === '×' ? [total + x, total - x, total + y] : [right + 10, right - 10]
  const c = choices(r, right, near(r, right, hints))
  return {
    ask: say('ask.math'),
    stage: { kind: 'sum', text: hidden ? `${x} ${op} ? = ${total}` : `${x} ${op} ${y}` },
    options: c.options.map(text),
    answer: c.answer,
    why: [say('why.math', { sum: `${x} ${op} ${y} = ${total}` })],
  }
}

/* ---------- attention ---------- */

export const INKS = ['red', 'blue', 'green', 'yellow']
export function stroop(level, r) {
  const [word, ink] = r.sample(INKS, 2)
  const color = level <= 1 && r.next() < 0.4 ? word : ink
  const readWord = level >= 4 && r.next() < 0.4
  return {
    ask: say(readWord ? 'ask.word' : 'ask.ink'),
    stage: { kind: 'ink', word, color, flip: readWord },
    options: INKS.map((k) => ({ kind: 'say', key: `inks.${k}` })),
    answer: INKS.indexOf(readWord ? word : color),
    why: [say(readWord ? 'why.word' : 'why.ink')],
  }
}

export function count(level, r) {
  const size = Math.min(7, 3 + Math.ceil(level / 2))
  const target = { kind: 'glyph', shape: r.pick(SHAPES), fill: r.pick([0, 2]), count: 1, turn: 0 }
  const others = [
    { ...target, fill: 2 - target.fill },
    ...r
      .sample(
        SHAPES.filter((s) => s !== target.shape),
        level <= 2 ? 1 : 3,
      )
      .map((shape) => ({ ...target, shape })),
  ].slice(level <= 1 ? 1 : 0)
  const total = size * size
  const right = r.int(Math.max(2, Math.round(total * 0.2)), Math.round(total * 0.45))
  const items = r.shuffle([
    ...Array(right).fill(target),
    ...Array.from({ length: total - right }, () => r.pick(others)),
  ])
  const c = choices(r, right, near(r, right, [right + 1, right - 1]))
  return {
    ask: say('ask.count'),
    stage: { kind: 'field', size, items, target },
    options: c.options.map(text),
    answer: c.answer,
    why: [say('why.count', { n: right })],
  }
}

/* ---------- space ---------- */

const turnCells = (cells) => cells.map(([x, y]) => [-y, x])
const flipCells = (cells) => cells.map(([x, y]) => [-x, y])
const settle = (cells) => {
  const [mx, my] = [0, 1].map((k) => Math.min(...cells.map((c) => c[k])))
  return cells
    .map(([x, y]) => [x - mx, y - my])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .join(';')
}
/** True when the mirror image can never be turned into the shape itself. */
export function isChiral(cells) {
  let m = flipCells(cells)
  for (let i = 0; i < 4; i++) {
    if (settle(m) === settle(cells)) return false
    m = turnCells(m)
  }
  return true
}
export function rotate(level, r) {
  const size = level <= 2 ? 4 : level <= 5 ? 5 : 6
  let cells
  do {
    cells = [[0, 0]]
    while (cells.length < size) {
      const [x, y] = r.pick(cells)
      const [dx, dy] = r.pick([
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
      if (!cells.some(([a, b]) => a === x + dx && b === y + dy)) cells.push([x + dx, y + dy])
    }
  } while (!isChiral(cells))
  const angles = level <= 4 ? [90, 180, 270] : [60, 120, 150, 210, 240, 300]
  const right = { kind: 'poly', cells, turn: r.pick(angles) }
  const flipped = flipCells(cells)
  const wrong = r.sample([0, ...angles], 3).map((turn) => ({ kind: 'poly', cells: flipped, turn }))
  return {
    ask: say('ask.rotate'),
    stage: { kind: 'poly', cells, turn: 0 },
    ...choices(r, right, wrong),
    why: [say('why.rotate')],
  }
}

/** Stacks that only get lower towards the viewer, so no column can hide. */
export function cubes(level, r) {
  const size = level <= 3 ? 2 : level <= 6 ? 3 : 4
  const top = Math.min(4, 2 + Math.floor(level / 3))
  const h = []
  for (let y = 0; y < size; y++) {
    h.push([])
    for (let x = 0; x < size; x++) {
      const limit = Math.min(y ? h[y - 1][x] : top, x ? h[y][x - 1] : top)
      h[y].push(x + y === 0 ? top : Math.max(0, limit - r.int(0, r.next() < 0.3 ? 2 : 1)))
    }
  }
  const right = h.flat().reduce((a, b) => a + b, 0)
  const seen = h.flat().filter(Boolean).length
  const c = choices(r, right, near(r, right, [right - 1, right + 1, seen]))
  return {
    ask: say('ask.cubes'),
    stage: { kind: 'cubes', heights: h },
    options: c.options.map(text),
    answer: c.answer,
    why: [say('why.cubes', { sum: h.flat().filter(Boolean).join(' + '), n: right })],
  }
}

/* ---------- memory ---------- */

export function digits(level, r) {
  const back = level >= 3 && level % 2 === 1
  const length = 3 + Math.floor((level + 1) / 2) + (back ? 0 : 1)
  const list = [r.int(1, 9)]
  while (list.length < length) {
    const d = r.int(0, 9)
    if (d !== list.at(-1)) list.push(d)
  }
  const answer = (back ? [...list].reverse() : list).join('')
  return {
    type: 'keys',
    ask: say(back ? 'ask.digitsBack' : 'ask.digits'),
    look: say('ask.look'),
    stage: { kind: 'digits', text: list.join('') },
    show: 700 + length * 550,
    answer,
    why: [say('why.was', { v: answer })],
  }
}

export function grid(level, r) {
  const size = level <= 2 ? 3 : level <= 5 ? 4 : 5
  const on = r
    .sample(
      Array.from({ length: size * size }, (_, i) => i),
      2 + level,
    )
    .sort((a, b) => a - b)
  return {
    type: 'cells',
    ask: say('ask.grid', { n: on.length }),
    look: say('ask.look'),
    stage: { kind: 'cells', size, on },
    show: 900 + on.length * 260,
    answer: on,
    why: [say('why.grid')],
  }
}
