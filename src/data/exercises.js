/**
 * Exercise catalogue. Texts live in src/i18n/<lang>/exercises.js under the same id.
 *
 * frames : pose names from src/figure/poses.js, cycled `beat` seconds each
 * sides  : true when the exercise is done once per side (uses `<pose>2`)
 * avoid  : health flags that make us swap it
 * alt    : gentler replacements, tried in order
 * book   : part of the routine described in Vasil Tosev's book
 * say    : a word for every frame: the breath or the mantra that goes with the movement
 * breath : seconds for one breath, when it is not the calm one
 * rhythm : 'round' never stops between the frames, 'swing' goes there and back like a pendulum
 */
export const CATEGORIES = [
  'warm',
  'flow',
  'strength',
  'back',
  'flex',
  'balance',
  'inversion',
  'relax',
]

export const EXERCISES = {
  wake: { cat: 'warm', kind: 'move', frames: ['fistsOpen', 'fistsClosed'], beat: 0.7, book: true },
  sideBend: {
    cat: 'warm',
    kind: 'move',
    frames: ['armsUpFront', 'sideBend', 'armsUpFront', 'sideBend2'],
    beat: 2.2,
    book: true,
  },
  standTwist: {
    cat: 'warm',
    kind: 'move',
    frames: ['standTwist', 'standTwist2'],
    beat: 2.2,
    book: true,
  },
  catCow: {
    cat: 'warm',
    kind: 'move',
    frames: ['cow', 'cat'],
    beat: 3.4,
    avoid: ['wrist'],
    alt: ['standTwist'],
  },

  sun: {
    cat: 'flow',
    kind: 'flow',
    frames: ['prayer', 'backbend', 'fold', 'plank', 'cobra', 'downDog'],
    beat: 1.8,
    avoid: ['preg', 'wrist'],
    alt: ['archFold', 'sideBend'],
    book: true,
  },
  archFold: {
    cat: 'flow',
    kind: 'move',
    frames: ['backbend', 'fold'],
    beat: 4,
    avoid: ['bp', 'preg'],
    alt: ['sideBend', 'standTwist'],
    book: true,
  },

  squat: {
    cat: 'strength',
    kind: 'move',
    frames: ['squatUp', 'squat'],
    beat: 1.8,
    avoid: ['knee'],
    alt: ['bridge', 'birdDog'],
  },
  chair: {
    cat: 'strength',
    kind: 'hold',
    frames: ['chair'],
    avoid: ['knee'],
    alt: ['bridge', 'warrior'],
  },
  plank: {
    cat: 'strength',
    kind: 'hold',
    frames: ['plank'],
    factor: 0.8,
    avoid: ['preg', 'wrist', 'bp'],
    alt: ['birdDog', 'bridge', 'chair'],
  },
  boat: {
    cat: 'strength',
    kind: 'hold',
    frames: ['boat'],
    factor: 0.8,
    avoid: ['preg', 'back'],
    alt: ['birdDog', 'bridge', 'chair'],
  },
  bridge: {
    cat: 'strength',
    kind: 'move',
    frames: ['bridgeDown', 'bridge'],
    beat: 3,
    avoid: ['preg'],
    alt: ['chair', 'sideBend'],
  },
  birdDog: {
    cat: 'strength',
    kind: 'hold',
    frames: ['birdDog'],
    sides: true,
    avoid: ['wrist'],
    alt: ['bridge', 'chair'],
  },
  warrior: { cat: 'strength', kind: 'hold', frames: ['warrior'], sides: true },

  sphinx: { cat: 'back', kind: 'hold', frames: ['sphinx'], avoid: ['preg'], alt: ['sideBend'] },
  cobra: {
    cat: 'back',
    kind: 'hold',
    frames: ['cobra'],
    avoid: ['preg', 'wrist', 'back'],
    alt: ['sphinx', 'sideBend'],
    book: true,
  },
  cobraTwist: {
    cat: 'back',
    kind: 'move',
    frames: ['cobraLook', 'cobra'],
    beat: 2.6,
    avoid: ['preg', 'wrist', 'back', 'neck'],
    alt: ['sphinx', 'standTwist'],
    book: true,
  },
  halfLocust: {
    cat: 'back',
    kind: 'hold',
    frames: ['halfLocust'],
    sides: true,
    avoid: ['preg'],
    alt: ['birdDog', 'warrior'],
    book: true,
  },
  locust: {
    cat: 'back',
    kind: 'hold',
    frames: ['locust'],
    factor: 0.7,
    avoid: ['preg', 'back', 'bp'],
    alt: ['halfLocust', 'birdDog', 'chair'],
    book: true,
  },
  superman: {
    cat: 'back',
    kind: 'hold',
    frames: ['superman'],
    factor: 0.7,
    avoid: ['preg', 'back'],
    alt: ['halfLocust', 'birdDog', 'chair'],
    book: true,
  },
  bow: {
    cat: 'back',
    kind: 'hold',
    frames: ['bow'],
    factor: 0.7,
    avoid: ['preg', 'back', 'bp', 'neck'],
    alt: ['sphinx', 'crescent'],
    book: true,
  },

  downDog: {
    cat: 'flex',
    kind: 'hold',
    frames: ['downDog'],
    avoid: ['bp', 'wrist', 'preg'],
    alt: ['child', 'sideBend'],
  },
  child: {
    cat: 'flex',
    kind: 'hold',
    frames: ['child'],
    avoid: ['knee'],
    alt: ['seatedFold', 'savasana'],
  },
  seatedFold: {
    cat: 'flex',
    kind: 'hold',
    frames: ['seatedLong', 'seatedFold'],
    beat: 5,
    avoid: ['preg', 'back'],
    alt: ['child', 'hero', 'sideBend'],
    book: true,
  },
  seatedTwist: {
    cat: 'flex',
    kind: 'hold',
    frames: ['seatedTwist'],
    sides: true,
    avoid: ['preg'],
    alt: ['standTwist'],
    book: true,
  },
  hero: {
    cat: 'flex',
    kind: 'hold',
    frames: ['hero'],
    avoid: ['knee'],
    alt: ['savasana'],
    book: true,
  },
  heroRecline: {
    cat: 'flex',
    kind: 'hold',
    frames: ['heroRecline'],
    avoid: ['knee', 'back', 'preg'],
    alt: ['hero', 'bridge', 'sideBend'],
    book: true,
  },
  crescent: {
    cat: 'flex',
    kind: 'hold',
    frames: ['crescent'],
    sides: true,
    avoid: ['knee'],
    alt: ['warrior'],
    book: true,
  },

  tree: { cat: 'balance', kind: 'hold', frames: ['tree'], sides: true },
  triangle: { cat: 'balance', kind: 'hold', frames: ['triangle'], sides: true, book: true },

  legsUp: {
    cat: 'inversion',
    kind: 'hold',
    frames: ['legsUp'],
    factor: 1.5,
    avoid: ['preg', 'bp'],
    alt: ['hero', 'savasana'],
  },
  halfShoulder: {
    cat: 'inversion',
    kind: 'hold',
    frames: ['halfShoulder'],
    avoid: ['bp', 'neck', 'preg'],
    alt: ['legsUp', 'bridge', 'hero'],
    book: true,
  },
  shoulderStand: {
    cat: 'inversion',
    kind: 'hold',
    frames: ['shoulderStand'],
    avoid: ['bp', 'neck', 'preg'],
    alt: ['legsUp', 'bridge', 'hero'],
    book: true,
  },
  plough: {
    cat: 'inversion',
    kind: 'hold',
    frames: ['plough'],
    factor: 0.8,
    avoid: ['bp', 'neck', 'preg', 'back'],
    alt: ['seatedFold', 'child', 'hero'],
    book: true,
  },
  fish: {
    cat: 'inversion',
    kind: 'hold',
    frames: ['fish'],
    factor: 0.8,
    avoid: ['neck', 'bp', 'preg'],
    alt: ['sphinx', 'bridge', 'sideBend'],
    book: true,
  },

  flashRelax: {
    cat: 'relax',
    kind: 'move',
    frames: ['tense', 'savasana', 'savasana'],
    beat: 3.5,
    avoid: ['bp', 'preg'],
    alt: ['savasana'],
    book: true,
  },
  savasana: { cat: 'relax', kind: 'relax', frames: ['savasana'], book: true },
}

/**
 * Movements of the kriyas (src/data/kriyas.js). Kept apart from the catalogue above, because the
 * 40-day plan does not teach them: they are open from the first day.
 */
const BREATH = ['inhale', 'exhale']
const SAT_NAM = ['sat', 'nam']
export const KRIYA_MOVES = {
  kneesHug: { kind: 'hold', frames: ['kneesHug'], avoid: ['preg'], alt: ['grind'] },
  rocks: {
    kind: 'move',
    frames: ['rockUp', 'kneesHug', 'rockBack'],
    beat: 1.5,
    rhythm: 'swing',
    avoid: ['preg', 'back', 'neck', 'bp'],
    alt: ['grind'],
  },
  fireRays: {
    kind: 'hold',
    frames: ['rays'],
    max: 60,
    breath: 0.9,
    avoid: ['bp', 'preg', 'epi'],
    alt: ['rays'],
  },
  rays: { kind: 'hold', frames: ['rays'] },
  sweep: { kind: 'move', frames: ['raysUp', 'raysLow'], beat: 4, say: BREATH },
  flex: {
    kind: 'move',
    frames: ['flexF', 'flexB'],
    beat: 1.7,
    say: BREATH,
    avoid: ['knee', 'back'],
    alt: ['grind'],
  },
  grind: {
    kind: 'move',
    frames: Array.from({ length: 8 }, (_, i) => `grind${i}`),
    beat: 0.6,
    rhythm: 'round',
  },
  elbowTwist: {
    kind: 'move',
    frames: ['elbowTwist', 'elbowTwist2'],
    beat: 1.8,
    say: BREATH,
    avoid: ['preg', 'back'],
    alt: ['wings'],
  },
  shrugs: { kind: 'move', frames: ['shrug', 'meditate'], beat: 1.5, say: BREATH },
  neckTurn: {
    kind: 'move',
    frames: ['neckTurn', 'neckTurn2'],
    beat: 3.6,
    say: BREATH,
    avoid: ['neck'],
    alt: ['shrugs'],
  },
  push: { kind: 'move', frames: ['push', 'push2'], beat: 1.1 },
  wings: { kind: 'move', frames: ['wingsIn', 'wingsOut'], beat: 1.4, say: BREATH },
  butterfly: {
    kind: 'move',
    frames: ['butterflyUp', 'butterflyDown'],
    beat: 1.2,
    avoid: ['knee'],
    alt: ['grind'],
  },
  laugh: { kind: 'move', frames: ['laughA', 'laughB'], beat: 0.7 },
  heartHands: { kind: 'hold', frames: ['heartHands'] },
  browHands: { kind: 'hold', frames: ['browHands'] },
  yogaMudra: {
    kind: 'hold',
    frames: ['yogaMudra'],
    avoid: ['knee', 'bp', 'preg'],
    alt: ['heartHands'],
  },
  satKriya: {
    kind: 'move',
    frames: ['satB', 'satA'],
    beat: 0.8,
    say: SAT_NAM,
    avoid: ['bp', 'preg', 'knee'],
    alt: ['satNam'],
  },
  satNam: { kind: 'move', frames: ['meditate', 'meditate'], beat: 4, say: SAT_NAM },
}
for (const m of Object.values(KRIYA_MOVES)) m.cat = 'kriya'
/** Everything that can be shown and done, from both lists. */
export const MOVES = { ...EXERCISES, ...KRIYA_MOVES }

/** Breathing techniques: `phases` run in a loop. `side` marks the open nostril. */
export const BREATHS = {
  belly: {
    pose: 'meditateBelly',
    phases: [
      ['in', 4],
      ['out', 4],
    ],
    book: true,
  },
  full: {
    pose: 'meditate',
    phases: [
      ['in', 5],
      ['out', 5],
    ],
    book: true,
  },
  even: {
    pose: 'meditate',
    phases: [
      ['in', 3],
      ['out', 3],
    ],
    grow: 0.75,
    book: true,
  },
  chest: {
    pose: 'shrug',
    phases: [
      ['in', 3],
      ['out', 3],
    ],
    max: 60,
    book: true,
  },
  walk: {
    pose: 'walk',
    phases: [
      ['in', 4],
      ['out', 4],
    ],
    book: true,
  },
  longExhale: {
    pose: 'meditate',
    phases: [
      ['in', 4],
      ['out', 6],
    ],
  },
  nostril: {
    pose: 'meditateNose',
    phases: [
      ['in', 4, 'L'],
      ['out', 4, 'R'],
      ['in', 4, 'R'],
      ['out', 4, 'L'],
    ],
    book: true,
  },
  box: {
    pose: 'meditate',
    phases: [
      ['in', 4],
      ['hold', 4],
      ['out', 4],
      ['hold', 4],
    ],
    avoid: ['bp', 'preg'],
    alt: 'longExhale',
  },
  bellows: {
    pose: 'meditateBelly',
    phases: [
      ['in', 2],
      ['out', 1],
    ],
    max: 60,
    avoid: ['bp', 'preg', 'back', 'epi'],
    alt: 'full',
    book: true,
  },
}

export const CONDITIONS = ['bp', 'neck', 'back', 'knee', 'wrist', 'preg', 'epi']
