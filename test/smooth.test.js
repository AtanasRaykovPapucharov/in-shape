import { expect, it } from 'vitest'
import { MOVES } from '@/data/exercises'
import { poseAt, previewAt } from '@/figure/animate'
import { routeOf } from '@/figure/routes'
import { alive, between, inert, stateOf } from '@/human/travel'
import { bodyOf } from './body'

const JOINTS = ['Hips', 'Head', 'LeftHand', 'RightHand', 'LeftLeg', 'RightLeg', 'LeftFoot']

it('shows every movement as a smooth line, picture after picture', async () => {
  const { rest, probes, place } = await bodyOf('her')
  const state = ({ id, way }) => {
    if (!way) return place(id)
    const { stops, at } = way.path.stops ? way.path : routeOf(way.path.from.id, way.path.to.id)
    return between(stops.map(place), at, way.k * at.at(-1), rest, probes)
  }
  for (const id in MOVES) {
    let last = null
    let before = null
    let speed = null
    // half of the usual pictures: what is smooth at 30 is smooth at 60
    for (let i = 0; i < 30 * 14; i++) {
      const t = i / 30
      last = inert(last, alive(state(previewAt(id, t)), rest, t, 0.5), 1 / 30, rest, probes)
      const { at } = stateOf({ ...last, pins: {} }, rest)
      const now = before && JOINTS.map((j) => at[j].distanceTo(before[j]) * 30)
      if (speed)
        now.forEach((v, k) =>
          expect(Math.abs(v - speed[k]), `${id} at ${t.toFixed(2)}: ${JOINTS[k]}`).toBeLessThan(2),
        )
      speed = now
      before = at
    }
  }
}, 120000)

it('never shows a picture from the next repetition', () => {
  // 22 / 2.2 is 10, but 22 % 2.2 is almost 2.2
  for (const id in MOVES) {
    if (MOVES[id].kind !== 'move' || MOVES[id].rhythm) continue
    const step = { type: 'move', id, secs: 60 }
    for (let n = 1; n < 25; n++) {
      const { pose } = poseAt(step, n * MOVES[id].beat)
      expect(pose.way ? pose.way.k : 0, `${id} ${n}`).toBeLessThan(0.01)
    }
  }
})
