import { describe, expect, it } from 'vitest'
import {
  ALTITUDES,
  DAYS,
  FIRST_DAY,
  GOALS,
  GOAL_PLAN,
  PLAN,
  altitude,
  breathStep,
  buildDay,
  buildFree,
  buildShort,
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
      expect(
        totalSecs(buildDay(d, { level: 'strong', goals: ['strong'] })) / 60,
        `day ${d}`,
      ).toBeLessThan(45)
  })
  it('bends towards the goals without growing much, forgetting an exercise or breaking a health rule', () => {
    const sets = Array.from({ length: 2 ** GOALS.length }, (_, n) =>
      GOALS.filter((_, i) => n & (1 << i)),
    )
    for (let d = 1; d <= DAYS; d++) {
      const plain = buildDay(d)
      for (const goals of sets) {
        const steps = buildDay(d, { goals })
        const ids = steps.map((s) => s.id)
        for (const s of plain) expect(ids, `day ${d} ${goals}`).toContain(s.id)
        expect(totalSecs(steps) / totalSecs(plain), `day ${d} ${goals}`).toBeLessThan(1.35)
        expect(totalSecs(steps) / totalSecs(plain), `day ${d} ${goals}`).toBeGreaterThan(0.9)
        const more = new Set(steps.filter((s) => s.goal).map((s) => s.id))
        expect(more.size).toBeLessThanOrEqual(goals.length && !isGuardian(d) ? 1 : 0)
        for (const s of steps) if (s.goal) expect(goals).toContain(s.goal)
        expect(steps.at(-1).id).toBe('savasana')
        expect(steps[0].type).toBe('breath')
      }
      expect(buildDay(d, { goals: [] })).toEqual(plain)
    }
    for (const c of combos)
      for (let d = 1; d <= DAYS; d++)
        for (const g of GOALS)
          for (const s of buildDay(d, { conditions: c, goals: [g] })) {
            const avoid = (s.type === 'breath' ? BREATHS : EXERCISES)[s.id].avoid ?? []
            expect(
              avoid.filter((x) => c.includes(x)),
              `day ${d} ${s.id}`,
            ).toEqual([])
          }
  })
  it('has a short version of every day: about five minutes, safe, with what is new', () => {
    for (let d = 1; d <= DAYS; d++) {
      const whole = new Set(buildDay(d).map((s) => s.id))
      for (const level of ['gentle', 'normal', 'strong'])
        for (const conditions of combos) {
          const steps = buildShort(d, { level, conditions, goals: ['back'] })
          const min = totalSecs(steps) / 60
          const what = `day ${d} ${level} ${conditions}`
          expect(min, what).toBeLessThan(5.5)
          expect(min, what).toBeGreaterThan(conditions.length > 1 ? 1.9 : 3)
          expect(steps[0].type, what).toBe('breath')
          expect(steps.at(-1).id, what).toBe('savasana')
          for (const s of steps) {
            const avoid = (s.type === 'breath' ? BREATHS : EXERCISES)[s.id].avoid ?? []
            expect(avoid.filter((x) => conditions.includes(x))).toEqual([])
          }
        }
      const steps = buildShort(d)
      for (const s of steps.slice(1)) expect(whole, `day ${d}`).toContain(s.id)
      const fresh = PLAN[d - 1].items.filter((i) => i.id && FIRST_DAY[i.id] === d)
      if (fresh.length) expect(fresh.some((i) => steps.some((s) => s.id === i.id))).toBe(true)
    }
  })
  it('gives each goal something of its own on most days', () => {
    for (const g of GOALS) {
      const { extra } = GOAL_PLAN[g]
      for (const key of extra) expect(FIRST_DAY[key], key).toBeGreaterThan(0)
      const days = PLAN.filter((d) => buildDay(d.day, { goals: [g] }).some((s) => s.goal === g))
      expect(days.length, g).toBeGreaterThanOrEqual(30)
    }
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
