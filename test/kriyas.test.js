import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { BREATHS, CONDITIONS, KRIYA_MOVES, MOVES } from '@/data/exercises'
import { BEADS, KRIYAS, KRIYA_IDS, KRIYA_POSE, LENGTHS, buildKriya } from '@/data/kriyas'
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
    for (const id of KRIYA_IDS)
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
