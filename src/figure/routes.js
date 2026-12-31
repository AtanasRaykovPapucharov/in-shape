/**
 * How a body really gets from one pose to another. Poses are places on a map; a line joins two of them
 * only when a person can move straight between them, with the seconds it takes at an easy pace.
 * Everything else goes through the places in between: from lying on the belly to sitting
 * leads over all fours, not through the floor.
 *
 * Names with a capital in the middle that are not exercises (halfFold, sideUp, …) are
 * passing places, described with the rest in src/human/poses.js.
 */
const LINES = `
mountain prayer .8 | mountain standFront .7 | mountain backbend 1.1 | mountain squatUp .6 | mountain walkA .9
mountain halfFold .9 | mountain chair 1 | mountain crescent 1.6 | mountain tree 1.2 | prayer backbend 1.2 | backbend halfFold 1.5
halfFold fold .7 | fold lungeLow 1.9 | prayer standFront .9 | chair squat .8 | chair halfFold .8 | squatUp squat .9
standFront armsUpFront 1.1 | armsUpFront sideBend 1 | standFront standTwist .9 | standTwist standTwist2 1.3
standFront tree 1.1 | armsUpFront tree 1 | standFront wide 1.1 | wide warrior .9 | wide triangle 1.6
crescent lungeLow 1.7 | lungeLow plank 1.9 | lungeLow downDog 1.9 | lungeLow allFours 1.4 | plank downDog 1 | plank low .9
plank allFours .8 | low cobra 1 | low proneHands .8 | cobra downDog 1.5 | cobra pushUp 1 | proneHands pushUp 1.1 | sphinx pushUp 1 | pushUp allFours 1 | pushUp downDog 1.1 | allFours downDog 1.1
allFours cat .9 | allFours cow .9 | cat cow 1.2 | allFours birdDog 1 | allFours child 1.1 | allFours hero 1 | child hero 1.5
prone proneHands .7 | proneHands cobra 1 | sphinx cobra .7 | cobra cobraLook .8 | cobra cobraLook2 .8 | prone halfLocust .8 | prone locust .8
prone proneWide .8 | proneWide superman .8 | proneWide proneHands .9 | prone bowGrip 1 | bowGrip bow .9 | bow bowGrip .9
hero kneeling .7 | kneeling sideUp 2.2 | hero heroLean 1 | heroLean heroElbows 1.1 | heroElbows heroFlat 1 | heroFlat heroRecline 1.3
kneeling allFours .9 | kneeling halfKneel 1.5 | halfKneel mountain 1.3 | halfKneel crescent 1.3
sideUp seatedKnees .9 | seatedKnees feetPass 1.5 | feetPass meditate .7 | seatedKnees seatedLong 1.4 | seatedKnees rollBack .8
seatedKnees squatDeep .9 | squatDeep squat .8 | squatDeep halfFold .9
seatedLong seatedFold 1.2 | seatedLong seatedTwist 1.6 | seatedKnees boat .9 | seatedLong rollBack .9
meditate shrug .7 | meditate fistsOpen .9 | meditate fistsClosed .8 | fistsOpen fistsClosed .5
meditate meditateNose .9 | meditate meditateBelly .8
rollBack bridgeDown 1 | bridgeDown bridge 1.2 | bridgeDown savasana 1 | bridgeDown kneesIn 1 | bridgeDown tense .9
savasana tense .8 | savasana fish 1.1 | kneesIn legsUp .9 | legsUp halfShoulder 1.2 | halfShoulder shoulderStand 1
shoulderStand plough 1.5 | halfShoulder plough 1.2
meditate rays .9 | rays raysUp .8 | rays raysLow 1 | raysUp raysLow 1.4 | meditate raysLow .8 | meditate elbowTwist .9
meditate push .8 | push push2 .7 | meditate wingsIn .8 | wingsIn wingsOut .7 | wingsIn elbowTwist .7
meditate heartHands 1 | heartHands browHands .9 | meditate browHands 1 | meditate neckTurn .8 | neckTurn neckTurn2 1
elbowTwist elbowTwist2 1 | meditateBelly laughA .6 | meditateBelly laughB .5 | laughA laughB .4
feetPass butterflyDown 1 | butterflyDown butterflyUp .7
hero flexF .6 | hero flexB .6 | flexF flexB .8 | hero satA 1.1 | satA satB .4 | hero heroAside .6 | heroAside heroClasp 1 | heroClasp yogaMudra 1.4
kneesIn kneesReach .8 | kneesReach kneesHug .7 | seatedKnees rockUp .9 | rockUp kneesHug .8 | kneesHug rockBack .8
`

const twin = (id) => (id.endsWith('2') ? id.slice(0, -1) : `${id}2`)
/** Poses with a left and a right version. */
const SIDED = new Set([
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
  'halfKneel',
  'cobraLook',
  'walkA',
  'elbowTwist',
  'push',
  'neckTurn',
])
const map = {}
const join = (a, b, secs) => {
  ;(map[a] ??= {})[b] = secs
  ;(map[b] ??= {})[a] = secs
}
for (const line of LINES.trim().split(/[|\n]/)) {
  const [a, b, s] = line.trim().split(' ')
  join(a, b, Number(s))
  const other = (id) => (SIDED.has(id) ? twin(id) : id)
  if (SIDED.has(a) || SIDED.has(b))
    if (!a.endsWith('2') && !b.endsWith('2')) join(other(a), other(b), Number(s))
}
join('walkA', 'walkA2', 1)
join('sideBend', 'armsUpFront', 1)
for (let i = 0; i < 8; i++) {
  join(`grind${i}`, `grind${(i + 1) % 8}`, 0.5)
  join('meditate', `grind${i}`, 0.6)
}

const known = {}
/** The way from `a` to `b`: `{ stops: [a, …, b], at: [0, …, secs], secs }`. */
export function routeOf(a, b) {
  const key = `${a}>${b}`
  if (known[key]) return known[key]
  const best = { [a]: 0 }
  const from = {}
  const open = new Set([a])
  while (open.size) {
    let here = null
    for (const n of open) if (here === null || best[n] < best[here]) here = n
    open.delete(here)
    if (here === b) break
    for (const n in map[here]) {
      // a stop costs a little by itself: fewer, clearer movements
      const cost = best[here] + map[here][n] + 0.15
      if (cost < (best[n] ?? Infinity)) {
        best[n] = cost
        from[n] = here
        open.add(n)
      }
    }
  }
  const stops = [b]
  while (stops[0] !== a && from[stops[0]]) stops.unshift(from[stops[0]])
  if (stops[0] !== a) stops.splice(0, stops.length, a, b)
  const at = [0]
  for (let i = 1; i < stops.length; i++) at.push(at[i - 1] + (map[stops[i - 1]]?.[stops[i]] ?? 1.2))
  return (known[key] = { stops, at, secs: at[at.length - 1] })
}
export const places = () => Object.keys(map)
