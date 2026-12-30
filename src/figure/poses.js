import { mirror, pose } from './skeleton.js'

const STAND = [-90, -90, 0]
const LYING_LEGS = [180, 180, 180]
const FRONT_FEET = { legN: [-87, -90, -50], legF: [-93, -90, -130] }

/** Every still pose used by the app, authored from the anatomy of the movement. */
const P = {
  mountain: pose({ t: [90, 90, 90], arm: [-94, -86], leg: STAND }),
  prayer: pose({ t: [90, 90, 90], arm: [-100, 42, 60], leg: STAND }),
  backbend: pose({ t: [100, 118, 128], arm: [112, 116], leg: [-97, -95, 0] }),
  fold: pose({ t: [2, -64, -88], arm: [-94, -92, -50], leg: [-88, -91, 0] }),
  lungeLow: pose({
    t: [17, 24, 46],
    arm: [-92, -90, -20],
    legN: [-4, -92, 0],
    legF: [-154, -170, -110],
  }),
  plank: pose({ t: [15, 16, 14], arm: [-91, -89, 0], leg: [-163, -163, -80] }),
  downDog: pose({ t: [-50, -48, -62], arm: [-47, -46, 0], leg: [-112, -112, -4] }),
  low: pose({ t: [2, 5, 14], arm: [152, -84, 0], leg: [-179, -179, -120] }),
  cobra: pose({ t: [32, 68, 86], arm: [-98, -72, 0], leg: LYING_LEGS }),
  cobraLook: pose({ t: [32, 68, 94], look: -1, arm: [-98, -72, 0], leg: LYING_LEGS }),
  sphinx: pose({ t: [14, 38, 62], arm: [-92, 0, 0], leg: LYING_LEGS }),

  standFront: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [-80, -86],
    armF: [-100, -94],
    ...FRONT_FEET,
  }),
  sideBend: pose({
    front: 1,
    t: [78, 52, 44],
    armN: [30, 71, 36],
    armF: [30, 15, 30],
    ...FRONT_FEET,
  }),
  armsUpFront: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [74, 121, 108],
    armF: [106, 59, 72],
    ...FRONT_FEET,
  }),
  standTwist: pose({
    front: 1,
    look: 1,
    t: [90, 88, 88],
    armN: [-4, 2],
    armF: [-14, 6],
    ...FRONT_FEET,
  }),
  tree: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [74, 121, 108],
    armF: [106, 59, 72],
    legN: [-38, -172, -110],
    legF: [-86, -90, -130],
  }),
  triangle: pose({
    front: 1,
    t: [40, 16, 10],
    armN: [-92, -90],
    armF: [92, 90],
    legN: [-62, -64, -10],
    legF: [-118, -116, -130],
  }),
  warrior: pose({
    front: 1,
    look: 1,
    t: [90, 90, 90],
    armN: [0, 0],
    armF: [180, 180],
    legN: [-14, -90, 0],
    legF: [-142, -144, -150],
  }),
  meditate: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [-68, -40, -10],
    armF: [-112, -140, -170],
    legN: [4, -170, 180],
    legF: [176, -10, 0],
  }),
  meditateNose: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [30, 168, 160],
    armF: [-112, -140, -170],
    legN: [4, -170, 180],
    legF: [176, -10, 0],
  }),
  meditateBelly: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [-74, 168, 180],
    armF: [-106, 12, 0],
    legN: [4, -170, 180],
    legF: [176, -10, 0],
  }),
  shrug: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [-60, -52, -20],
    armF: [-120, -128, -160],
    legN: [4, -170, 180],
    legF: [176, -10, 0],
    lift: 0,
  }),
  fistsOpen: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [-20, 72, 72],
    armF: [-160, 108, 108],
    legN: [4, -170, 180],
    legF: [176, -10, 0],
  }),
  fistsClosed: pose({
    front: 1,
    t: [90, 90, 90],
    armN: [-52, 84, 84],
    armF: [-128, 96, 96],
    legN: [4, -170, 180],
    legF: [176, -10, 0],
  }),

  seatedTwist: pose({
    t: [92, 90, 90],
    look: -1,
    armN: [-122, -100, -140],
    armF: [-18, -64],
    legN: [48, -112, -10],
    legF: [0, 0, 70],
  }),
  seatedLong: pose({ t: [90, 90, 90], arm: [70, 72], leg: [0, 0, 78] }),
  seatedFold: pose({ t: [42, 2, -14], arm: [-14, -8, 0], leg: [0, 0, 72] }),
  hero: pose({ t: [90, 90, 90], arm: [-74, -28, 0], leg: [-10, 180, 180] }),
  heroRecline: pose({ t: [158, 184, 192], arm: [172, 190], leg: [-6, 182, 182] }),
  child: pose({ t: [16, -14, -24], arm: [-10, 0], leg: [-12, 180, 180] }),

  legsUp: pose({ t: [180, 180, 178], arm: [-14, 2], leg: [88, 90, 50] }),
  halfShoulder: pose({
    t: [-118, -130, 176],
    arm: [4, 98, 120],
    leg: [138, 142, 140],
  }),
  shoulderStand: pose({ t: [-82, -98, 178], arm: [2, 112, 100], leg: [92, 92, 88] }),
  plough: pose({ t: [-72, -106, 178], arm: [-6, 0], leg: [-150, -152, -100] }),
  fish: pose({ t: [150, 190, 222], arm: [-32, -4], leg: [0, 0, 50] }),
  bridge: pose({ t: [-146, -158, 180], arm: [-4, 0], leg: [8, -92, 0] }),
  bridgeDown: pose({ t: [180, 180, 178], arm: [-14, 2], leg: [46, -68, 0] }),
  savasana: pose({ t: [180, 180, 178], arm: [-14, 2], leg: [-2, -2, 56] }),
  tense: pose({ t: [178, 182, 174], arm: [-6, 6], leg: [2, 2, 70] }),

  prone: pose({ t: [0, 0, 6], arm: [-172, 180], leg: LYING_LEGS }),
  halfLocust: pose({
    t: [0, 0, 4],
    arm: [-172, 180],
    legN: [152, 150, 150],
    legF: LYING_LEGS,
  }),
  locust: pose({ t: [0, 0, 4], arm: [-172, 180], leg: [154, 150, 150] }),
  superman: pose({ t: [12, 32, 36], arm: [22, 14], leg: [166, 162, 165] }),
  bow: pose({ t: [28, 58, 74], arm: [168, 168], leg: [158, 56, 110] }),

  crescent: pose({
    t: [88, 98, 94],
    arm: [96, 92],
    legN: [-6, -90, 0],
    legF: [-152, -170, -110],
  }),
  allFours: pose({ t: [6, 6, 8], arm: [-92, -90, 0], leg: [-90, 180, 180] }),
  cat: pose({ t: [34, -18, -66], arm: [-92, -90, 0], leg: [-88, 180, 180] }),
  cow: pose({ t: [-16, 30, 56], arm: [-92, -90, 0], leg: [-88, 180, 180] }),
  birdDog: pose({
    t: [6, 6, 8],
    armN: [-92, -90, 0],
    armF: [8, 6],
    legN: [178, 176, 200],
    legF: [-90, 180, 180],
  }),
  chair: pose({ t: [62, 66, 74], arm: [70, 72], leg: [-28, -114, 0] }),
  squat: pose({ t: [50, 58, 74], arm: [8, 4], leg: [-6, -118, 0] }),
  squatUp: pose({ t: [90, 90, 90], arm: [-90, -80], leg: STAND }),
  boat: pose({ t: [120, 116, 104], arm: [2, 0], leg: [38, 38, 50] }),
  walkA: pose({
    t: [87, 87, 90],
    armN: [-112, -86],
    armF: [-62, -34],
    legN: [-68, -78, 14],
    legF: [-104, -124, -40],
  }),
}
P.walkA2 = P.walkB = mirror(P.walkA)

// ---- for the kriyas: sitting cross-legged, on the heels and lying with the knees hugged
const SIT = { front: 1, legN: [4, -170, 180], legF: [176, -10, 0] }
/** Both arms alike, written for the right of the picture. */
const both = (a) => ({ armN: a, armF: a.map((v) => 180 - v) })
const ON_KNEES = both([-68, -40, -10])
const UP = [90, 90, 90]
Object.assign(P, {
  rays: pose({ ...SIT, t: UP, ...both([52, 52, 60]) }),
  raysUp: pose({ ...SIT, t: UP, ...both([72, 112, 100]) }),
  raysLow: pose({ ...SIT, t: UP, ...both([-28, -34, -30]) }),
  elbowTwist: pose({ ...SIT, look: 1, t: [90, 88, 88], ...both([2, 168, 160]) }),
  push: pose({ ...SIT, look: 1, t: [90, 88, 88], armN: [58, 60, 60], armF: [-112, 84, 84] }),
  wingsIn: pose({ ...SIT, t: UP, ...both([0, 162, 150]) }),
  wingsOut: pose({ ...SIT, t: UP, ...both([0, 0, 0]) }),
  heartHands: pose({ ...SIT, t: UP, ...both([-62, 142, 150]) }),
  browHands: pose({ ...SIT, t: UP, ...both([28, 132, 140]) }),
  neckTurn: pose({ ...SIT, look: 1, t: UP, ...ON_KNEES }),
  laughA: pose({ ...SIT, t: [92, 95, 100], armN: [-74, 168, 180], armF: [-106, 12, 0] }),
  laughB: pose({ ...SIT, t: [89, 87, 84], armN: [-74, 168, 180], armF: [-106, 12, 0] }),
  butterflyDown: pose({
    ...SIT,
    t: UP,
    ...both([-64, -122, -120]),
    legN: [6, -176, -150],
    legF: [174, -4, -30],
  }),
  butterflyUp: pose({
    ...SIT,
    t: UP,
    ...both([-64, -122, -120]),
    legN: [46, -134, -110],
    legF: [134, -46, -70],
  }),
  flexF: pose({ t: [74, 106, 94], arm: [-78, -30, 0], leg: [-10, 180, 180] }),
  flexB: pose({ t: [112, 74, 78], arm: [-60, -34, 0], leg: [-10, 180, 180] }),
  satA: pose({ t: [91, 90, 90], arm: [90, 90], leg: [-10, 180, 180] }),
  satB: pose({ t: [95, 87, 90], arm: [90, 90], leg: [-10, 180, 180] }),
  yogaMudra: pose({ t: [16, -14, -24], arm: [128, 122], leg: [-12, 180, 180] }),
  kneesHug: pose({ t: [180, 164, 138], arm: [30, 22, 0], leg: [126, -6, 30] }),
  rockUp: pose({ t: [130, 114, 88], arm: [-20, -28, -50], leg: [76, -56, -20] }),
  rockBack: pose({ t: [218, 202, 176], arm: [68, 60, 38], leg: [164, 32, 68] }),
})
/** One round of the hips over the floor in eight places. */
export const GRIND = Array.from({ length: 8 }, (_, i) => `grind${i}`)
GRIND.forEach((name, i) => {
  const side = Math.sin((i * Math.PI) / 4)
  P[name] = pose({ ...SIT, t: [90 - 13 * side, 90 - 9 * side, 90 + 4 * side], ...ON_KNEES })
})

for (const name of [
  'sideBend',
  'standTwist',
  'tree',
  'triangle',
  'warrior',
  'crescent',
  'halfLocust',
  'birdDog',
  'lungeLow',
  'seatedTwist',
  'elbowTwist',
  'push',
  'neckTurn',
]) {
  P[`${name}2`] = mirror(P[name])
}
for (const name in P) P[name].id = name === 'walkB' ? 'walkA2' : name

export default P

/** The classic twelve-step sun salutation, one breath cue per step. */
export const SUN = [
  ['prayer', 'exhale'],
  ['backbend', 'inhale'],
  ['fold', 'exhale'],
  ['lungeLow', 'inhale'],
  ['plank', 'hold'],
  ['low', 'exhale'],
  ['cobra', 'inhale'],
  ['downDog', 'exhale'],
  ['lungeLow2', 'inhale'],
  ['fold', 'exhale'],
  ['backbend', 'inhale'],
  ['prayer', 'exhale'],
]
