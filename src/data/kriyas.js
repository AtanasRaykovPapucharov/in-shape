import { breathStep, exerciseSteps, safeExercise } from './plan'

/**
 * Short sets after the kriyas in the archive of the author of the app. The order and the idea come
 * from there; times are shorter, strong locks and long breath holds are left out, the words are ours.
 *
 * `id:seconds` for the usual length; `~id` is a breathing technique from src/data/exercises.js.
 */
const RAW = {
  dawn: 'kneesHug:40 rocks:40 fireRays:45 sweep:48 savasana:60',
  spine: 'flex:60 elbowTwist:60 seatedFold:40 cobra:40 shrugs:45 satKriya:60 savasana:90',
  back: 'grind:60 flex:60 catCow:60 seatedTwist:30 shrugs:45 neckTurn:45 savasana:90',
  free: 'wings:60 sweep:48 heartHands:75 browHands:60 satNam:80 savasana:90',
  center: 'satKriya:60 boat:25 laugh:40 push:60 flex:45 shrugs:45 savasana:90',
  sat: 'flex:45 satKriya:180 satNam:80 savasana:180',
  dusk: 'butterfly:60 yogaMudra:60 ~longExhale:120 satNam:120 savasana:120',
}
export const KRIYAS = Object.fromEntries(
  Object.entries(RAW).map(([id, line]) => [
    id,
    line.split(' ').map((raw) => {
      const [what, secs] = raw.split(':')
      return what[0] === '~' ? { breath: what.slice(1), secs: +secs } : { id: what, secs: +secs }
    }),
  ]),
)
export const KRIYA_IDS = Object.keys(KRIYAS)

/**
 * „Inner fire“ is not a kriya: the picture of a flame comes from the Tibetan tummo. The strong
 * breath and the breath holds of the original are left out on purpose, what stays is slow breathing
 * with an image. `part` names what to imagine, `glow` is how much the figure shines (0..1).
 */
export const FIRE = [
  { id: 'grind', secs: 45 },
  { breath: 'belly', secs: 48, part: 'settle', glow: 0.2 },
  { breath: 'longExhale', secs: 60, part: 'spark', glow: 0.45 },
  { breath: 'longExhale', secs: 90, part: 'flame', glow: 1 },
  { breath: 'longExhale', secs: 60, part: 'warmth', glow: 0.75 },
  { id: 'savasana', secs: 90, part: 'embers', glow: 0.35 },
]
/** The mat in its dark room. */
export const EMBER_MAT = '#6e3a30'
/** Everything that is done as a set with its own beads. */
export const SETS = { ...KRIYAS, fire: FIRE }
/** The pose on the card of each kriya. */
export const KRIYA_POSE = {
  dawn: 'rays',
  spine: 'elbowTwist',
  back: 'cat',
  free: 'wingsOut',
  center: 'push',
  sat: 'satA',
  dusk: 'butterflyDown',
}

export const LENGTHS = { short: 0.7, usual: 1, long: 1.6 }
/** By tradition one kriya is kept for forty days. */
export const BEADS = 40

/** The steps of a kriya or of the inner fire, with safe stand-ins for the health flags of the player. */
export function buildKriya(id, { length = 'usual', conditions = [] } = {}) {
  const k = LENGTHS[length] ?? 1
  const seen = new Set()
  return SETS[id].flatMap((it) => {
    const { part, glow } = it
    const own = part ? { part, glow } : {}
    if (it.breath) return [{ ...breathStep(it.breath, it.secs * k), ...own }]
    const safe = safeExercise(it.id, conditions)
    if (!safe || seen.has(safe)) return []
    seen.add(safe)
    const secs = Math.round((it.secs * k) / 5) * 5
    return exerciseSteps(safe, { secs }).map((s) => ({ ...s, ...own }))
  })
}
