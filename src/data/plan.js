import { SUN } from '@/figure/poses'
import { BREATHS, EXERCISES, MOVES } from './exercises'

export const DAYS = 40
export const STAGES = 5
export const STAGE_LEN = 8

/** Real points on the Borovets – Musala trail; the hero gains height between them. */
export const ALTITUDES = [1350, 1650, 2050, 2389, 2709, 2925]

export const stageOf = (day) => Math.min(STAGES, Math.ceil(Math.max(1, day) / STAGE_LEN))
export const isGuardian = (day) => day % STAGE_LEN === 0
export const TEST_DAYS = [1, 8, 16, 24, 32, 40]

/** Altitude in metres after `day` finished days (0 = trailhead). */
export function altitude(day) {
  const d = Math.max(0, Math.min(DAYS, day))
  const s = Math.min(STAGES - 1, Math.floor(d / STAGE_LEN))
  const k = (d - s * STAGE_LEN) / STAGE_LEN
  return Math.round(ALTITUDES[s] + (ALTITUDES[s + 1] - ALTITUDES[s]) * k)
}

// `~id` is a breathing technique, `sun*n` is n sun salutations.
const RAW = `
flow     | ~belly wake sideBend sun*2 catCow child savasana
back     | ~belly catCow sphinx cobra halfLocust child savasana
balance  | ~even sideBend standTwist tree chair crescent savasana
breath   | ~belly ~full hero legsUp ~even savasana
strength | ~belly squat plank bridge birdDog child savasana
flex     | ~even catCow seatedFold seatedTwist downDog child savasana
flow     | ~full wake standTwist sun*3 cobra tree savasana
guardian | ~full sideBend sun*3 squat plank cobra tree seatedFold savasana

flow     | ~full wake sideBend sun*3 archFold triangle savasana
back     | ~belly catCow cobra cobraTwist locust birdDog child savasana
balance  | ~longExhale standTwist tree warrior triangle crescent savasana
breath   | ~chest ~full legsUp hero ~nostril flashRelax savasana
strength | ~belly squat boat plank bridge warrior child savasana
flex     | ~longExhale archFold seatedFold seatedTwist heroRecline child savasana
flow     | ~nostril wake sun*4 cobra locust triangle savasana
guardian | ~nostril sideBend sun*4 boat warrior locust seatedTwist tree flashRelax savasana

flow     | ~nostril wake standTwist sun*4 crescent halfShoulder savasana
back     | ~full catCow cobraTwist halfLocust superman bow child savasana
balance  | ~longExhale sideBend tree triangle warrior chair savasana
breath   | ~full ~box halfShoulder flashRelax ~nostril savasana
strength | ~belly squat plank boat superman bridge downDog child savasana
flex     | ~longExhale sideBend halfShoulder heroRecline seatedFold seatedTwist savasana
flow     | ~nostril sun*5 cobra bow crescent triangle savasana
guardian | ~box sideBend sun*5 halfShoulder plank superman bow seatedTwist triangle flashRelax savasana

flow     | ~nostril wake sun*5 archFold shoulderStand fish savasana
back     | ~full catCow cobra locust superman bow child savasana
balance  | ~box standTwist tree warrior triangle crescent boat savasana
breath   | ~walk ~nostril shoulderStand fish ~longExhale savasana
strength | ~full squat chair plank boat bridge superman child savasana
flex     | ~longExhale archFold shoulderStand fish plough seatedFold heroRecline savasana
flow     | ~nostril sun*6 cobraTwist bow crescent seatedTwist savasana
guardian | ~box sideBend sun*6 shoulderStand fish plough boat bow warrior triangle flashRelax savasana

flow     | ~bellows ~nostril wake sun*6 shoulderStand fish plough savasana
back     | ~full catCow cobraTwist halfLocust locust superman bow child savasana
balance  | ~box sideBend tree triangle warrior crescent chair savasana
breath   | ~walk ~full ~nostril shoulderStand flashRelax ~box savasana
strength | ~bellows squat plank boat chair superman bridge downDog savasana
flex     | ~longExhale archFold shoulderStand plough fish seatedFold heroRecline seatedTwist savasana
flow     | ~nostril sun*8 cobra bow crescent triangle savasana
guardian | ~nostril sideBend sun*8 halfShoulder shoulderStand fish plough seatedFold cobra halfLocust locust bow archFold crescent heroRecline seatedTwist triangle savasana
`

export const PLAN = RAW.trim()
  .split('\n')
  .filter((l) => l.trim())
  .map((line, i) => {
    const [type, items] = line.split('|').map((s) => s.trim())
    return {
      day: i + 1,
      type,
      items: items.split(/\s+/).map((raw) => {
        if (raw[0] === '~') return { breath: raw.slice(1) }
        const [id, rounds] = raw.split('*')
        return rounds ? { id, rounds: +rounds } : { id }
      }),
    }
  })

/** What people come for; several at once are fine. */
export const GOALS = ['energy', 'calm', 'back', 'strong']

/**
 * How a goal bends the plan. `cats` and `ids` get more time in every session, the rest a little
 * less, so the day stays about as long. `extra` is what the goal adds, one a day in turn.
 */
export const GOAL_PLAN = {
  energy: {
    cats: ['warm', 'flow', 'balance'],
    extra: ['standTwist', 'squat', 'sideBend', 'crescent', 'archFold', 'tree', 'triangle'],
  },
  calm: {
    cats: ['flex', 'inversion', 'relax', 'breath'],
    extra: ['~even', 'legsUp', '~belly', 'child', '~longExhale', 'hero', '~nostril', 'flashRelax'],
  },
  back: {
    cats: ['back'],
    ids: ['catCow', 'birdDog', 'bridge', 'child'],
    extra: ['sphinx', 'birdDog', 'catCow', 'bridge', 'halfLocust', 'cobraTwist', 'locust'],
  },
  strong: {
    cats: ['strength'],
    ids: ['locust', 'superman', 'downDog'],
    extra: ['bridge', 'squat', 'birdDog', 'plank', 'warrior', 'boat', 'chair', 'superman'],
  },
}
const MORE = 0.2
const LESS = 0.1
/** The first week is gentle enough for anyone; later exercises are added once they were taught. */
const TAUGHT = 8
/** Where an added exercise belongs: standing, then the mat, then rest. */
const ORDER = {
  warm: 0,
  flow: 1,
  strength: 2,
  balance: 2,
  back: 3,
  flex: 4,
  inversion: 5,
  breath: 6,
  relax: 7,
}
const keyOf = (it) => it.id ?? `~${it.breath}`
const itemOf = (key) => (key[0] === '~' ? { breath: key.slice(1) } : { id: key })
const catOf = (it) => (it.breath ? 'breath' : EXERCISES[it.id].cat)
/** The crescent stretches, but standing. */
const rankOf = (it) => (it.id === 'crescent' ? ORDER.balance : ORDER[catOf(it)])

/** First day each exercise or technique shows up; finishing that day unlocks it for free practice. */
export const FIRST_DAY = {}
for (const d of PLAN) {
  for (const it of d.items) {
    const key = keyOf(it)
    FIRST_DAY[key] ??= d.day
  }
}

const HOLD = [25, 30, 40, 50, 60]
const SIDE = [20, 25, 30, 38, 45]
const MOVE = [40, 45, 50, 55, 60]
const BREATH = [60, 90, 120, 150, 180]
const RELAX = [90, 120, 150, 180, 240]
export const LEVELS = { gentle: 0.7, normal: 1, strong: 1.3 }
export const SUN_BEAT = 5
const five = (n) => Math.max(10, Math.round(n / 5) * 5)

/** Replaces an exercise when a health flag rules it out. Returns null if nothing fits. */
export function safeExercise(id, conditions) {
  const ok = (x) => !(MOVES[x].avoid ?? []).some((c) => conditions.includes(c))
  if (ok(id)) return id
  return (MOVES[id].alt ?? []).find(ok) ?? null
}
export function safeBreath(id, conditions) {
  const b = BREATHS[id]
  return (b.avoid ?? []).some((c) => conditions.includes(c)) ? b.alt : id
}

/** One playable step for a breathing technique. */
export function breathStep(id, secs, stage = 1) {
  const b = BREATHS[id]
  const grow = 1 + (b.grow ?? 0) * ((stage - 1) / (STAGES - 1))
  const phases = b.phases.map(([k, s, side]) => ({ k, s: Math.round(s * grow), side }))
  const cycle = phases.reduce((a, p) => a + p.s, 0)
  const target = Math.min(secs, b.max ?? Infinity)
  const cycles = Math.max(2, Math.round(target / cycle))
  return { type: 'breath', id, phases, cycle, cycles, secs: cycles * cycle }
}

/** Playable steps for one exercise (two when it has sides, one per sun salutation round). */
export function exerciseSteps(id, { stage = 1, factor = 1, rounds, secs } = {}) {
  const e = MOVES[id]
  const s = stage - 1
  if (e.kind === 'flow') {
    const n = Math.max(1, Math.round((rounds ?? 2) * factor))
    return Array.from({ length: n }, (_, i) => ({
      type: 'flow',
      id,
      round: i + 1,
      rounds: n,
      secs: SUN.length * SUN_BEAT,
    }))
  }
  if (e.sides) {
    const t = secs ?? five(SIDE[s] * factor * (e.factor ?? 1))
    return [1, 2].map((side) => ({ type: 'hold', id, side, secs: t }))
  }
  const base = { hold: HOLD, move: MOVE, relax: RELAX }[e.kind][s]
  const k = e.kind === 'relax' ? Math.max(1, factor) : factor
  return [
    {
      type: e.kind,
      id,
      secs: Math.min(secs ?? five(base * k * (e.factor ?? 1)), e.max ?? Infinity),
    },
  ]
}

/** What a day holds once health is taken into account, each thing once. */
function safeItems(day, conditions) {
  const seen = new Set()
  const items = []
  for (const it of PLAN[day - 1].items) {
    const id = it.breath ? null : safeExercise(it.id, conditions)
    if (!it.breath && !id) continue
    // a relaxation used as a stand-in must not end the session early
    if (id === 'savasana' && it.id !== 'savasana') continue
    const next = it.breath ? { breath: safeBreath(it.breath, conditions) } : { ...it, id }
    if (seen.has(keyOf(next))) continue
    seen.add(keyOf(next))
    items.push(next)
  }
  return items
}

/**
 * The one thing a goal adds to a day, or null. Several goals take turns.
 * Trials are full already, and on a day of rest only calm has something to add.
 */
function extraFor(day, items, goals, conditions) {
  if (!goals.length || isGuardian(day)) return null
  const rest = PLAN[day - 1].type === 'breath'
  if (rest && !goals.includes('calm')) return null
  const there = new Set(items.map(keyOf))
  const goal = rest ? 'calm' : goals[(day - 1) % goals.length]
  const fits = GOAL_PLAN[goal].extra.filter((key) => {
    const it = itemOf(key)
    const same = it.breath
      ? safeBreath(it.breath, conditions) === it.breath
      : safeExercise(it.id, conditions) === it.id
    return same && !there.has(key) && FIRST_DAY[key] <= Math.max(TAUGHT, day)
  })
  if (!fits.length) return null
  return { ...itemOf(fits[Math.floor((day - 1) / goals.length) % fits.length]), goal }
}

/** Builds the full session for a day, tuned to level, health flags and goals. */
export function buildDay(day, { level = 'normal', conditions = [], goals = [] } = {}) {
  const stage = stageOf(day)
  const factor = LEVELS[level] ?? 1
  const items = safeItems(day, conditions)

  const extra = extraFor(day, items, goals, conditions)
  if (extra) {
    const rank = rankOf(extra)
    const at = items.findIndex((it) => !it.breath && rankOf(it) > rank)
    items.splice(at < 0 ? items.length - 1 : at, 0, extra)
  }

  // the more goals, the gentler the lean; someone who wants everything gets the balanced plan
  const lean = goals.length ? (GOALS.length - goals.length) / (GOALS.length - 1) : 0
  const wanted = (it) =>
    goals.some((g) => GOAL_PLAN[g].cats.includes(catOf(it)) || GOAL_PLAN[g].ids?.includes(it.id))
  const weight = (it) => 1 + lean * (wanted(it) ? MORE : -LESS)
  const breathFor = (it) =>
    BREATH[stage - 1] * Math.min(1, factor + 0.15) * (it.goal ? 0.5 : Math.max(1, weight(it)))

  return items.flatMap((it) => {
    const steps = it.breath
      ? [breathStep(it.breath, breathFor(it), stage)]
      : exerciseSteps(it.id, { stage, factor: factor * weight(it), rounds: it.rounds })
    return it.goal ? steps.map((s) => ({ ...s, goal: it.goal })) : steps
  })
}

/** What the short day aims for, with the time to change position. */
const SHORT = 300
/** Few things, without hurry. */
const FEW = 4
/**
 * The same day for when there is no strength for it: a calm breath, the heart of the day and a rest, in
 * about five minutes. What is new today comes first, then the main thing, then the goals.
 */
export function buildShort(day, { level = 'normal', conditions = [], goals = [] } = {}) {
  const items = safeItems(day, conditions)
  const first = items.find((it) => it.breath && !BREATHS[it.breath].max) ?? { breath: 'belly' }
  const opening = (secs) => [breathStep(first.breath, secs)]
  const closing = exerciseSteps('savasana', { secs: 60 })
  const wanted = (it) =>
    goals.some((g) => GOAL_PLAN[g].cats.includes(catOf(it)) || GOAL_PLAN[g].ids?.includes(it.id))
  const worth = (it) =>
    4 * (FIRST_DAY[it.id] === day) +
    2 * (catOf(it) === PLAN[day - 1].type || EXERCISES[it.id].cat === 'warm') +
    wanted(it)
  const middle = items
    .map((it, at) => ({ it, at }))
    .filter(({ it }) => it.id && it.id !== 'savasana')
    .map((x) => ({
      ...x,
      steps: exerciseSteps(x.it.id, { factor: Math.min(1, LEVELS[level] ?? 1), rounds: 1 }),
    }))
  let left = SHORT - totalSecs([...opening(45), ...closing])
  const picked = []
  for (const x of [...middle].sort((a, b) => worth(b.it) - worth(a.it) || a.at - b.at)) {
    const cost = x.steps.reduce((a, s) => a + s.secs + PREP, 0)
    if (picked.length === FEW || cost > left + 15) continue
    left -= cost
    picked.push(x)
  }
  picked.sort((a, b) => a.at - b.at)
  // few exercises left after the health flags: the breath takes their time
  const calm = 45 + Math.max(0, Math.min(120, left - 10))
  return [...opening(calm), ...picked.flatMap((x) => x.steps), ...closing]
}

/** Free practice: a balanced session of about `minutes` from unlocked exercises. */
export function buildFree({
  focus,
  minutes,
  unlocked,
  conditions = [],
  stage = 1,
  random = Math.random,
}) {
  const cats = {
    energy: ['warm', 'flow', 'strength', 'balance'],
    strength: ['strength', 'back', 'balance'],
    flex: ['flex', 'back', 'warm'],
    calm: ['flex', 'relax', 'inversion'],
  }[focus]
  const pool = Object.keys(EXERCISES).filter(
    (id) =>
      id !== 'savasana' &&
      unlocked.includes(id) &&
      cats.includes(EXERCISES[id].cat) &&
      safeExercise(id, conditions) === id,
  )
  for (let i = pool.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1))
    ;[pool[i], pool[k]] = [pool[k], pool[i]]
  }
  const order = ['warm', 'flow', 'strength', 'balance', 'back', 'flex', 'inversion', 'relax']
  const steps = [breathStep('belly', 45)]
  const close = exerciseSteps('savasana', { stage: 1 })
  let left = minutes * 60 - steps[0].secs - close[0].secs
  const picked = []
  for (let pass = 0; pass < 6 && left > 30 && pool.length; pass++) {
    for (const id of pool) {
      const st = exerciseSteps(id, { stage, rounds: 1 })
      const cost = st.reduce((a, x) => a + x.secs + PREP, 0)
      if (cost <= left + 20) {
        picked.push({ id, st })
        left -= cost
      }
    }
  }
  picked.sort((a, b) => order.indexOf(EXERCISES[a.id].cat) - order.indexOf(EXERCISES[b.id].cat))
  return [...steps, ...picked.flatMap((p) => p.st), ...close]
}

export const PREP = 8
export const prepFor = (steps, i) =>
  i > 0 && steps[i].type === 'flow' && steps[i - 1].type === 'flow' ? 0 : PREP
export const totalSecs = (steps) => steps.reduce((a, s, i) => a + s.secs + prepFor(steps, i), 0)
