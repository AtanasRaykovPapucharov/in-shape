import { beforeAll, describe, expect, it } from 'vitest'
import { places } from '@/figure/routes'
import { blink, faceAt } from '@/human/face'
import { bendsOf } from '@/human/folds'
import { MUSCLES, bindMuscles, strain, workOf } from '@/human/muscles'
import { bodyOf } from './body'

const SIDE = ['biceps', 'triceps', 'shoulder', 'forearm', 'thigh', 'hamstring', 'seat', 'calf']
const of = (work, name, side = 'L') =>
  name in { chest: 1, belly: 1, back: 1 }
    ? work[16 + ['chest', 'belly', 'back'].indexOf(name)]
    : work[SIDE.indexOf(name) + (side === 'L' ? 0 : 8)]

describe('a body that works', () => {
  let her
  beforeAll(async () => {
    her = await bodyOf('her')
  })
  const work = (id) => workOf(her.place(id), her.rest)
  it('uses the muscles that hold the pose', () => {
    expect(of(work('plank'), 'triceps')).toBeGreaterThan(of(work('mountain'), 'triceps') + 0.3)
    expect(of(work('chair'), 'thigh')).toBeGreaterThan(of(work('mountain'), 'thigh') + 0.2)
    expect(of(work('boat'), 'belly')).toBeGreaterThan(0.5)
    expect(of(work('locust'), 'back')).toBeGreaterThan(0.3)
    expect(of(work('bridge'), 'seat')).toBeGreaterThan(0.4)
    expect(strain(work('savasana'))).toBeLessThan(0.1)
    for (const id of places()) for (const v of work(id)) expect(v >= 0 && v <= 1, id).toBe(true)
  })
  it('knows the muscles of every point and gathers the cloth where it bends', () => {
    const g = her.model.parts.skin
    const names = [...her.model.bones.map((b) => b.name), ...her.model.twist.map((t) => t.name)]
    bindMuscles(g, names, her.rest)
    const { flex } = g.attributes
    for (let i = 0; i < flex.count; i += 5) {
      expect(flex.getX(i)).toBeLessThan(MUSCLES)
      expect(flex.getY(i) + flex.getW(i)).toBeLessThan(1.02)
    }
    expect(bendsOf(her.place('mountain')).every((v) => Math.abs(v) < 0.25)).toBe(true)
    expect(bendsOf(her.place('squat'))[0]).toBeGreaterThan(0.8)
    for (const id of places())
      for (const v of bendsOf(her.place(id))) expect(Math.abs(v) <= 1, id).toBe(true)
  })
  it('has a face for every shape the model knows, and blinks without a jump', () => {
    const { face } = her.model.parts.skin.userData
    const now = faceAt(3, { strain: 0.8, breath: 0.5, was: 0.6, dt: 0.1 })
    for (const n in now) expect(face, n).toHaveProperty(n)
    expect(now.effort).toBeGreaterThan(0.3)
    expect(now.smile).toBeLessThan(0)
    expect(faceAt(3, { laughing: true }).laugh).toBeGreaterThan(0.3)
    let most = 0
    for (let t = 0; t < 60; t += 1 / 60) {
      expect(blink(t) >= 0 && blink(t) <= 1).toBe(true)
      most = Math.max(most, blink(t))
    }
    expect(most).toBeGreaterThan(0.9)
  })
})
