/** Ranks by experience. */
export const RANKS = [0, 300, 800, 1500, 2500, 3800, 5400, 7200]
export const rankOf = (xp) => RANKS.findLastIndex((min) => xp >= min)

export const XP = {
  day: 100,
  short: 50,
  stage: 10,
  guardian: 150,
  perMinute: 2,
  replay: 40,
  quest: 15,
  test: 40,
  memory: 20,
  puzzle: 15,
  mindTest: 40,
  sleep: 10,
  ritual: 20,
}

/** Outfits and accents (sash or leggings, depending on the look): id -> finished days needed. */
export const OUTFITS = { base: 0, forest: 8, ice: 16, shadow: 24, ember: 32, sunrise: 40 }
export const ACCENTS = { first: 0, moon: 6, jade: 18, violet: 28 }

export const TRACKS = { dawn: 0, rain: 0, forest: 4, lake: 12, bowls: 20, summit: 30 }

/** Features that open while climbing. */
export const FEATURES = { free: 8 }

/** Everything (except exercises) that finishing `day` opens. */
export function unlocksAt(day) {
  const pick = (obj, type) =>
    Object.entries(obj)
      .filter(([, v]) => v === day)
      .map(([id]) => ({ type, id }))
  return [
    ...pick(FEATURES, 'feature'),
    ...pick(OUTFITS, 'outfit'),
    ...pick(ACCENTS, 'accent'),
    ...pick(TRACKS, 'track'),
  ]
}

/** Badges. `test` receives the statistics object from the progress store. */
export const BADGES = [
  { id: 'first', test: (s) => s.days >= 1 },
  { id: 'streak3', test: (s) => s.best >= 3 },
  { id: 'streak7', test: (s) => s.best >= 7 },
  { id: 'streak21', test: (s) => s.best >= 21 },
  { id: 'foe1', test: (s) => s.days >= 8 },
  { id: 'foe2', test: (s) => s.days >= 16 },
  { id: 'foe3', test: (s) => s.days >= 24 },
  { id: 'foe4', test: (s) => s.days >= 32 },
  { id: 'foe5', test: (s) => s.days >= 40 },
  { id: 'early', test: (s) => s.early >= 3 },
  { id: 'night', test: (s) => s.night >= 3 },
  { id: 'breath', test: (s) => s.breathMin >= 60 },
  { id: 'sun', test: (s) => s.sun >= 108 },
  { id: 'quests', test: (s) => s.quests >= 30 },
  { id: 'tests', test: (s) => s.tests >= 4 },
  { id: 'hours', test: (s) => s.minutes >= 300 },
  { id: 'kriyas', test: (s) => s.kriyas >= 7 },
  { id: 'mala', test: (s) => s.beads >= 40 },
  { id: 'mindTest', test: (s) => s.mindTests >= 1 },
  { id: 'allAreas', test: (s) => s.areas >= 5 },
]

/** Daily tasks: one for the body, one for the mind, one for the spirit. */
export const QUESTS = {
  body: ['walk', 'stairs', 'silent', 'flamingo', 'greens', 'stretch', 'floor', 'water'],
  mind: ['screen', 'puzzle', 'memory', 'learn', 'single', 'sleep'],
  spirit: ['see', 'smile', 'play', 'love', 'be'],
}
export const PILLARS = Object.keys(QUESTS)
export const pillarOf = (id) => PILLARS.find((p) => QUESTS[p].includes(id))

/** The same three tasks all day long. */
export function questsFor(date) {
  let h = 0
  for (const c of date) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PILLARS.map((p) => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0
    return QUESTS[p][h % QUESTS[p].length]
  })
}

/** Sequence length that counts as a won memory challenge. */
export const MEMORY_GOAL = 5

/** The 24 basic hand gestures of the classical dance of Kerala, in their traditional order. */
export const MUDRAS = [
  'pataka',
  'mudrakhya',
  'kataka',
  'mushti',
  'kartarimukha',
  'shukatunda',
  'kapitthaka',
  'hamsapaksha',
  'shikhara',
  'hamsasya',
  'anjali',
  'ardhachandra',
  'mukura',
  'bhramara',
  'suchimukha',
  'pallava',
  'tripataka',
  'mrigashirsha',
  'sarpashiras',
  'vardhamana',
  'arala',
  'urnanabha',
  'mukula',
  'katakamukha',
]
/** Older saves may hold one of the first seven finger mudras. */
export const knownMudra = (id) => (MUDRAS.includes(id) ? id : 'mudrakhya')

/** Tips (scrolls in the ninja look): a new one on every even day. */
export const SCROLLS = 20
export const scrollFor = (day) => (day % 2 === 0 ? day / 2 : null)

export const FOES = ['couch', 'snooze', 'phone', 'tomorrow', 'shadow']
