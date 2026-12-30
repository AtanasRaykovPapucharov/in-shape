import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { addDays, daysBetween, isoDate } from '@/core/dates'
import { hitStreak, settleStreak } from '@/core/streak'
import { mergeState } from '@/core/storage'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { questsFor, pillarOf } from '@/data/rewards'
import { SLEEP_LENGTHS, bedtime, toTime, validTime } from '@/data/sleep'

const empty = { count: 0, best: 0, last: null, shields: 1 }

describe('dates', () => {
  it('counts days across daylight saving changes and new year', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(isoDate(new Date(2027, 0, 5, 0, 5))).toBe('2027-01-05')
  })
})

describe('streak', () => {
  it('grows once a day and earns a shield every fifth day', () => {
    let s = empty
    for (let i = 0; i < 5; i++) {
      const day = addDays('2026-12-28', i)
      s = hitStreak(s, day)
      expect(hitStreak(s, day).count).toBe(i + 1)
    }
    expect(s).toMatchObject({ count: 5, best: 5, shields: 2, earned: true })
  })
  it('spends shields on missed days, then breaks', () => {
    const s = { count: 4, best: 4, last: '2026-12-01', shields: 1 }
    expect(settleStreak(s, '2026-12-02')).toMatchObject({ count: 4, used: 0 })
    expect(settleStreak(s, '2026-12-03')).toMatchObject({
      count: 4,
      shields: 0,
      used: 1,
      last: '2026-12-02',
    })
    expect(settleStreak(s, '2026-12-04')).toMatchObject({ count: 0, best: 4, shields: 1 })
  })
})

describe('storage', () => {
  it('keeps the shape of the defaults', () => {
    const base = { a: 1, list: [], map: {}, deep: { x: 'y' }, n: null }
    expect(
      mergeState(base, {
        a: 'bad',
        list: {},
        map: { k: 2 },
        deep: { x: 'z', q: 1 },
        n: 'ok',
        extra: 1,
      }),
    ).toEqual({
      a: 1,
      list: [],
      map: { k: 2 },
      deep: { x: 'z' },
      n: 'ok',
    })
    expect(mergeState(base, null)).toBe(base)
  })
})

describe('game', () => {
  let game
  beforeEach(() => {
    setActivePinia(createPinia())
    game = useGame()
    game.reset()
  })
  const at = (i, h = 9) => new Date(2027, 0, 1 + i, h)

  it('plays all 40 days in order', () => {
    for (let d = 1; d <= 40; d++) {
      game.refresh(at(d))
      expect(game.canStart(d), `day ${d}`).toBe(true)
      expect(game.canStart(d + 1)).toBe(false)
      const r = game.finishSession(
        { kind: 'day', day: d, secs: 700, breathSecs: 120, sunRounds: 3 },
        at(d),
      )
      expect(r.firstTime).toBe(true)
      expect(r.climbed).toBeGreaterThan(0)
      if (d < 40) {
        expect(game.waiting).toBe(true)
        expect(game.canStart(d + 1)).toBe(false)
        expect(game.canStart(d + 1, true)).toBe(true)
      }
    }
    expect(game.finished).toBe(true)
    expect(game.altitude).toBe(2925)
    expect(game.streak.count).toBe(40)
    expect(Object.keys(game.badges)).toEqual(
      expect.arrayContaining(['first', 'streak21', 'foe5', 'breath', 'sun', 'hours']),
    )
    expect(game.isOpen.outfit('sunrise')).toBe(true)
    expect(Number.isFinite(game.xp)).toBe(true)
    expect(game.pillars.body).toBe(40)
  })
  it('does not count a replay as a new day', () => {
    game.finishSession({ kind: 'day', day: 1, secs: 500 }, at(1))
    const r = game.finishSession({ kind: 'day', day: 1, secs: 500 }, at(1))
    expect(r).toMatchObject({ firstTime: false, climbed: 0, unlocks: [] })
    expect(game.done).toBe(1)
  })
  it('offers one task per pillar and can undo it', () => {
    for (let i = 0; i < 60; i++)
      expect(questsFor(addDays('2027-01-01', i)).map(pillarOf)).toEqual(['body', 'mind', 'spirit'])
    game.refresh(at(1))
    const { id } = game.todayQuests[0]
    game.toggleQuest(id)
    expect(game.xp).toBe(15)
    expect(game.caredToday.body).toBe(true)
    game.toggleQuest(id)
    expect([game.xp, game.totals.quests, game.pillars.body]).toEqual([0, 0, 0])
  })
  it('rewards memory, sleep and ritual once a day', () => {
    game.refresh(at(1))
    expect(game.saveMemory(4).xp).toBe(0)
    expect(game.saveMemory(6).xp).toBeGreaterThan(0)
    expect(game.saveMemory(7).xp).toBe(0)
    expect(game.logSleep(7.5, 4)).toBe(10)
    expect(game.logSleep(8, 5)).toBe(0)
    expect(['coffee', 'dinner', 'shower', 'dim', 'phone'].map((x) => game.toggleRitual(x))).toEqual(
      [0, 0, 0, 20, 0],
    )
    game.toggleRitual('dim')
    expect(game.toggleRitual('dim')).toBe(0)
    expect(game.pillars.sleep).toBe(2)
    expect(Number.isFinite(game.xp)).toBe(true)
  })
  it('exports and restores a backup and rejects anything else', () => {
    game.finishSession({ kind: 'day', day: 1, secs: 500 }, at(1))
    const text = game.exportJson()
    game.reset()
    expect(game.importJson(text)).toBe(true)
    // a backup from the time when only one goal could be chosen
    const old = JSON.parse(text)
    old.state.profile.goal = 'calm'
    delete old.state.profile.goals
    expect(game.importJson(JSON.stringify(old))).toBe(true)
    expect(game.profile.goals).toEqual(['calm'])
    expect(game.done).toBe(1)
    for (const bad of ['', '{}', 'null', '{"kind":"vlez-vav-forma"}', text.replace('"1":', '"7":')])
      expect(game.importJson(bad), bad).toBe(false)
    expect(game.done).toBe(1)
  })
  it('opens in the classic look', () => expect(useSettings().skin).toBe('classic'))
})

describe('sleep', () => {
  it('counts back from the alarm and never suggests less than 7 hours', () => {
    expect(bedtime('07:00', 450)).toBe('23:15')
    expect(bedtime('06:30', 540)).toBe('21:15')
    expect(toTime(-15)).toBe('23:45')
    for (const l of SLEEP_LENGTHS) expect(l).toBeGreaterThanOrEqual(420)
    expect(['7:00', '24:00', '', null].some(validTime)).toBe(false)
  })
})
