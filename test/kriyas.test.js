import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { BREATHS, CONDITIONS, KRIYA_MOVES, MOVES } from '@/data/exercises'
import { BEADS, KRIYAS, KRIYA_IDS, KRIYA_POSE, LENGTHS, SETS, buildKriya } from '@/data/kriyas'
import { safeExercise, totalSecs } from '@/data/plan'
import { keyPose, poseAt, wordAt } from '@/figure/animate'
import P from '@/figure/poses'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'

const combos = Array.from({ length: 2 ** CONDITIONS.length }, (_, n) =>
  CONDITIONS.filter((_, i) => n & (1 << i)),
)

describe('kriyas', () => {
  it('are made of known movements and use every new one', () => {
    const used = new Set()
    for (const id of KRIYA_IDS) {
      expect(P[KRIYA_POSE[id]], id).toBeTruthy()
      for (const it of KRIYAS[id]) {
        expect(it.breath ? BREATHS[it.breath] : MOVES[it.id], `${id} ${it.id}`).toBeTruthy()
        used.add(it.id)
        if (it.id) used.add(MOVES[it.id].alt?.[0])
      }
    }
    for (const id in KRIYA_MOVES) {
      expect(used, id).toContain(id)
      expect(keyPose(id), id).toBeTruthy()
    }
  })
  it('respect every mix of health flags and always end lying down', () => {
    for (const id of Object.keys(SETS))
      for (const conditions of combos)
        for (const length of Object.keys(LENGTHS)) {
          const steps = buildKriya(id, { length, conditions })
          expect(steps.length, `${id} ${conditions}`).toBeGreaterThan(2)
          expect(steps.at(-1).id).toBe('savasana')
          for (const s of steps) {
            const avoid = (s.type === 'breath' ? BREATHS : MOVES)[s.id].avoid ?? []
            expect(
              avoid.filter((x) => conditions.includes(x)),
              `${id} ${s.id}`,
            ).toEqual([])
            expect(s.secs).toBeGreaterThan(9)
          }
        }
    for (const id in KRIYA_MOVES)
      for (const c of CONDITIONS) expect(safeExercise(id, [c]), `${id} ${c}`).toBeTruthy()
  })
  it('stay short, and the breath of fire never lasts over a minute', () => {
    for (const id of KRIYA_IDS) {
      expect(totalSecs(buildKriya(id, { length: 'short' })) / 60, id).toBeGreaterThan(2)
      expect(totalSecs(buildKriya(id, { length: 'long' })) / 60, id).toBeLessThan(17)
      for (const s of buildKriya(id, { length: 'long' }))
        if (s.id === 'fireRays') expect(s.secs).toBeLessThanOrEqual(60)
    }
  })
  it('light the inner fire gently: slow breath, no holds, brightest in the middle', () => {
    for (const length of Object.keys(LENGTHS)) {
      const steps = buildKriya('fire', { length })
      const breaths = steps.filter((s) => s.type === 'breath')
      expect(breaths.length).toBe(4)
      for (const s of breaths) {
        expect(s.phases.some((p) => p.k === 'hold')).toBe(false)
        expect(s.cycle).toBeGreaterThanOrEqual(8)
      }
      expect(Math.max(...steps.map((s) => s.glow ?? 0))).toBe(1)
      expect(steps.at(-1).glow).toBeLessThan(0.5)
      expect(totalSecs(steps) / 60).toBeLessThan(12)
    }
  })
  it('move without a jump, circles too when they turn back', () => {
    const angles = (p) => [p.t1, p.t2, ...p.armN, ...p.legN]
    for (const id in KRIYA_MOVES) {
      const step = { type: MOVES[id].kind, id, secs: 40 }
      let last = null
      for (let t = 0; t <= 40; t += 1 / 60) {
        const now = angles(poseAt(step, t).pose)
        if (last)
          now.forEach((a, i) => {
            const d = Math.abs(((a - last[i] + 540) % 360) - 180)
            expect(d, `${id} at ${t.toFixed(2)}`).toBeLessThan(14)
          })
        last = now
      }
    }
  })
  it('say the word that goes with the movement', () => {
    expect(wordAt('satKriya', 0).word).toBe('sat')
    expect(wordAt('satKriya', 0.9).word).toBe('nam')
    expect(wordAt('flex', 0).word).toBe('inhale')
    expect(wordAt('push', 1)).toBeNull()
  })
})

describe('the mala', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  it('lights one bead a day and gives a badge at forty', () => {
    const game = useGame()
    const done = (day) =>
      game.finishSession({ kind: 'kriya', kriya: 'sat', secs: 400 }, new Date(2027, 0, day, 12))
    expect(done(1).lit).toBe(true)
    expect(done(1).lit).toBe(false)
    expect(game.kriyas.sat.days).toBe(1)
    expect(game.caredToday.spirit).toBe(true)
    expect(done(5).lit).toBe(true)
    let last
    for (let d = 6; d <= 43; d++) last = done(d)
    expect(game.kriyas.sat.days).toBe(BEADS)
    expect(last.badges).toContain('mala')
    expect(game.done).toBe(0)
  })
  it('does not count the inner fire among the seven kriyas', () => {
    const game = useGame()
    game.finishSession({ kind: 'kriya', kriya: 'fire', secs: 400 })
    expect(game.kriyas.fire.days).toBe(1)
    expect(game.stats.kriyas).toBe(0)
    game.finishSession({ kind: 'kriya', kriya: 'dawn', secs: 400 })
    expect(game.stats.kriyas).toBe(1)
  })
  it('is not touched by other sessions', () => {
    const game = useGame()
    expect(game.finishSession({ kind: 'breath', secs: 60 }).lit).toBe(false)
    expect(game.kriyas).toEqual({})
    useSession().startKriya('dawn', 'short')
    expect(useSession().kriya).toBe('dawn')
    useSession().breath('belly', 60)
    expect(useSession().kriya).toBeNull()
  })
  it('survives a backup', () => {
    const game = useGame()
    game.finishSession({ kind: 'kriya', kriya: 'dusk', secs: 400 })
    const text = game.exportJson()
    game.reset()
    expect(game.kriyas).toEqual({})
    expect(game.importJson(text)).toBe(true)
    expect(game.kriyas.dusk.days).toBe(1)
  })
})

describe('the short day', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  it('counts as the day and for the streak, earns less and can be done whole later', () => {
    const game = useGame()
    const now = new Date(2027, 0, 1, 12)
    const r = game.finishSession({ kind: 'day', day: 1, short: true, secs: 240 }, now)
    expect(r.firstTime).toBe(true)
    expect(game.done).toBe(1)
    expect(game.streak.count).toBe(1)
    expect(r.xp).toBeLessThan(100)
    expect(game.days[1].short).toBe(true)
    const text = game.exportJson()
    expect(game.importJson(text)).toBe(true)
    expect(game.days[1].short).toBe(true)
    game.finishSession({ kind: 'day', day: 1, secs: 500 }, now)
    expect(game.days[1].short).toBe(false)
    expect(game.done).toBe(1)
  })
  it('is what the session plays only when asked for', () => {
    const session = useSession()
    session.startDay(5, true)
    const few = session.steps.length
    expect(session.short).toBe(true)
    session.startDay(5)
    expect(session.short).toBe(false)
    expect(session.steps.length).toBeGreaterThan(few)
    session.startDay(5, true)
    session.startKriya('fire', 'usual')
    expect(session.short).toBe(false)
  })
})
