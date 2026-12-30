import { describe, expect, it } from 'vitest'
import {
  ALTITUDES,
  DAYS,
  FIRST_DAY,
  PLAN,
  altitude,
  breathStep,
  buildDay,
  buildFree,
  isGuardian,
  safeExercise,
  totalSecs,
} from '@/data/plan'
import { BREATHS, CONDITIONS, EXERCISES } from '@/data/exercises'
import P, { SUN } from '@/figure/poses'
import { previewAt, poseAt } from '@/figure/animate'
import { solve } from '@/figure/skeleton'
import { drawClassic } from '@/figure/drawClassic'
import { drawNinja } from '@/figure/drawNinja'

const combos = Array.from({ length: 2 ** CONDITIONS.length }, (_, n) =>
  CONDITIONS.filter((_, i) => n & (1 << i)),
)

describe('40-day plan', () => {
  it('has 40 days with a guardian every eighth', () => {
    expect(PLAN).toHaveLength(DAYS)
    for (const d of PLAN) expect(d.type === 'guardian').toBe(isGuardian(d.day))
  })
  it('uses only known exercises and teaches all of them', () => {
    for (const d of PLAN)
      for (const i of d.items) expect(i.id ? EXERCISES[i.id] : BREATHS[i.breath]).toBeTruthy()
    for (const id of Object.keys(EXERCISES)) expect(FIRST_DAY[id], id).toBeGreaterThan(0)
    for (const id of Object.keys(BREATHS)) expect(FIRST_DAY[`~${id}`], id).toBeGreaterThan(0)
  })
  it('never offers an exercise that a health flag rules out', () => {
    for (const c of combos) {
      for (let d = 1; d <= DAYS; d++) {
        const steps = buildDay(d, { conditions: c })
        expect(steps.length, `day ${d} ${c}`).toBeGreaterThan(2)
        for (const s of steps) {
          const avoid = (s.type === 'breath' ? BREATHS : EXERCISES)[s.id].avoid ?? []
          expect(
            avoid.filter((x) => c.includes(x)),
            `day ${d} ${s.id}`,
          ).toEqual([])
          expect(s.secs).toBeGreaterThan(0)
        }
      }
    }
  })
  it('gives every ruled-out exercise a stand-in for each single condition', () => {
    for (const id of Object.keys(EXERCISES))
      for (const c of CONDITIONS) expect(safeExercise(id, [c]), `${id} ${c}`).toBeTruthy()
  })
  it('starts short and stays under 45 minutes', () => {
    expect(totalSecs(buildDay(1, {})) / 60).toBeLessThan(11)
    for (let d = 1; d <= DAYS; d++)
      expect(totalSecs(buildDay(d, { level: 'strong' })) / 60, `day ${d}`).toBeLessThan(45)
  })
  it('climbs from Borovets to Musala', () => {
    expect(altitude(0)).toBe(1350)
    expect(altitude(40)).toBe(ALTITUDES[5])
    for (let d = 1; d <= DAYS; d++) expect(altitude(d)).toBeGreaterThan(altitude(d - 1))
  })
  it('limits strong breathing to a minute', () => {
    for (const id of ['bellows', 'chest']) expect(breathStep(id, 600).secs).toBeLessThanOrEqual(60)
  })
  it('builds free sessions close to the wanted length', () => {
    for (const focus of ['energy', 'strength', 'flex', 'calm']) {
      for (const minutes of [5, 10, 15, 20]) {
        const unlocked = Object.keys(EXERCISES).filter((id) => FIRST_DAY[id] <= 8)
        const s = buildFree({ focus, minutes, unlocked, stage: 2 })
        const m = totalSecs(s) / 60
        expect(m, `${focus} ${minutes}`).toBeGreaterThan(minutes * 0.55)
        expect(m, `${focus} ${minutes}`).toBeLessThan(minutes * 1.35)
      }
    }
  })
})

describe('figure', () => {
  it('draws every pose in both looks without broken numbers', () => {
    for (const [name, pose] of Object.entries(P)) {
      expect(solve(pose).height, name).toBeGreaterThan(10)
      for (const draw of [drawClassic, drawNinja]) {
        for (const p of draw(pose, { time: 3, hair: 'long' }).parts)
          expect(p.d, name).not.toMatch(/NaN|undefined|Infinity/)
      }
    }
  })
  it('animates every step and preview', () => {
    expect(SUN).toHaveLength(12)
    for (let d = 1; d <= DAYS; d++) {
      for (const s of buildDay(d, {}))
        for (const t of [0, 0.7, 3.3, s.secs - 0.01, s.secs])
          expect(poseAt(s, t).pose, s.id).toBeTruthy()
    }
    for (const id of Object.keys(EXERCISES))
      for (const t of [0, 1.3, 9.9, 60]) expect(previewAt(id, t), id).toBeTruthy()
  })
})
