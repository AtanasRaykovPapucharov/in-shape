import { RITUAL_GOAL, validTime } from '@/data/sleep'
import { defineStore } from 'pinia'
import { mergeState, storage } from '@/core/storage'
import { isoDate } from '@/core/dates'
import { hitStreak, settleStreak } from '@/core/streak'
import { GOALS, DAYS, FIRST_DAY, TEST_DAYS, altitude, isGuardian, stageOf } from '@/data/plan'
import {
  BADGES,
  MEMORY_GOAL,
  knownMudra,
  RANKS,
  OUTFITS,
  ACCENTS,
  TRACKS,
  XP,
  pillarOf,
  questsFor,
  rankOf,
  unlocksAt,
} from '@/data/rewards'
import { KRIYA_IDS } from '@/data/kriyas'
import { areaOf, goalFor } from '@/mind/games'
import { reportDays, reportEnding } from '@/hub.js'

const KEY = 'forma.game.v1'
const PILLAR_OF_KIND = {
  day: 'body',
  free: 'body',
  exercise: 'body',
  breath: 'spirit',
  kriya: 'spirit',
  mudra: 'mind',
  sleep: 'sleep',
}
/** Kept from the first name of the app, so older backups still open. */
export const EXPORT_KIND = 'vlez-vav-forma'

const defaults = () => ({
  ready: false,
  profile: {
    name: '',
    goals: [], // any of GOALS
    level: 'normal',
    conditions: [],
    body: 'her',
    tone: 1,
    hair: 'short',
    outfit: 'base',
    accent: 'first',
    mudra: 'mudrakhya',
  },
  xp: 0,
  days: {}, // day -> { date, secs, mood, short }
  log: [], // { date, kind, secs }
  streak: { count: 0, best: 0, last: null, shields: 1 },
  quests: {}, // date -> [ids]
  tests: [], // { date, day, pulse, breaths, balance, reach, energy }
  badges: {}, // id -> date
  totals: { secs: 0, breath: 0, sun: 0, early: 0, night: 0, quests: 0 },
  pillars: { body: 0, spirit: 0, mind: 0, sleep: 0 },
  sleep: {
    wake: '07:00',
    length: 450,
    log: {},
    ritual: { date: null, ids: [], paid: false },
  },
  memory: { best: 0, date: null },
  kriyas: {}, // kriya id -> { days, last }: one bead for every day it was done
  mind: {}, // game id -> { plays, level, best, last, paid }
  mindTests: [], // { date, kind, secs, total, areas }
})

/** One goal was kept as `goal` before several could be chosen. */
const goalsFrom = (profile) => {
  const list = Array.isArray(profile?.goals) ? profile.goals : [profile?.goal]
  return GOALS.filter((g) => list.includes(g))
}

/** Everything worth saving; `today` is always read from the clock. */
const saved = (state) => Object.fromEntries(Object.entries(state).filter(([k]) => k !== 'today'))

export const useGame = defineStore('game', {
  state: () => {
    const kept = storage.get(KEY)
    const state = { ...mergeState(defaults(), kept), today: isoDate() }
    state.profile.goals = goalsFrom(kept?.profile)
    state.profile.mudra = knownMudra(state.profile.mudra)
    state.mindTests = state.mindTests.filter((t) => t?.areas)
    return state
  },

  getters: {
    done: (s) => Object.keys(s.days).length,
    current() {
      return Math.min(DAYS, this.done + 1)
    },
    finished() {
      return this.done >= DAYS
    },
    /** The next day opens on the next calendar morning. */
    waiting() {
      return !this.finished && this.done > 0 && this.days[this.done]?.date === this.today
    },
    stage() {
      return stageOf(this.current)
    },
    altitude() {
      return altitude(this.done)
    },
    rank: (s) => rankOf(s.xp),
    rankSpan() {
      const from = RANKS[this.rank]
      const to = RANKS[this.rank + 1] ?? null
      return { from, to, k: to ? (this.xp - from) / (to - from) : 1 }
    },
    todayQuests() {
      return questsFor(this.today).map((id) => ({
        id,
        done: (this.quests[this.today] ?? []).includes(id),
      }))
    },
    /** Pillars that already got some care today. */
    caredToday(s) {
      const out = {
        body: false,
        mind:
          s.memory.date === s.today ||
          Object.values(s.mind).some((g) => g.last === s.today) ||
          s.mindTests.at(-1)?.date === s.today,
        spirit: false,
        sleep: Boolean(s.sleep.log[s.today]),
      }
      for (const l of s.log) if (l.date === s.today) out[PILLAR_OF_KIND[l.kind]] = true
      for (const id of s.quests[s.today] ?? []) out[pillarOf(id)] = true
      return out
    },
    stats(s) {
      return {
        days: this.done,
        best: s.streak.best,
        early: s.totals.early,
        night: s.totals.night,
        breathMin: s.totals.breath / 60,
        sun: s.totals.sun,
        quests: s.totals.quests,
        tests: s.tests.length,
        minutes: s.totals.secs / 60,
        mindTests: s.mindTests.length,
        kriyas: KRIYA_IDS.filter((id) => s.kriyas[id]).length,
        beads: Math.max(0, ...Object.values(s.kriyas).map((k) => k.days)),
        areas: new Set([...Object.keys(s.mind).map(areaOf), ...(s.memory.best ? ['memory'] : [])])
          .size,
      }
    },
    isOpen() {
      const at = (day) => this.done >= day
      return {
        exercise: (id) => at(FIRST_DAY[id] ?? 99),
        breath: (id) => id === 'belly' || at(FIRST_DAY[`~${id}`] ?? 99),
        outfit: (id) => at(OUTFITS[id]),
        accent: (id) => at(ACCENTS[id]),
        track: (id) => at(TRACKS[id]),
        free: () => at(8),
      }
    },
    /** A test is due on checkpoint days that have no test yet. */
    testDue(s) {
      const due = TEST_DAYS.filter((d) => d <= this.current).pop()
      return !s.tests.some((t) => t.day >= due)
    },
  },

  actions: {
    persist() {
      this.$subscribe(
        (_, state) => {
          storage.set(KEY, saved(state))
        },
        { detached: true, flush: 'sync' },
      )
    },

    /** Called on start and whenever the app returns to the foreground. */
    refresh(now = new Date()) {
      this.today = isoDate(now)
      const s = settleStreak(this.streak, this.today)
      const { used, ...streak } = s
      const lost = this.streak.count > 0 && streak.count === 0
      if (used || lost) this.streak = streak
      return { used, lost }
    },

    canStart(day, freePace = false) {
      if (day < 1 || day > DAYS || !Number.isInteger(day)) return false
      if (this.days[day]) return true
      return day === this.done + 1 && (freePace || !this.waiting)
    },

    /** Records a finished session and returns everything worth celebrating. */
    finishSession(
      { kind, day = null, short = false, kriya = null, secs, breathSecs = 0, sunRounds = 0 },
      now = new Date(),
    ) {
      this.today = isoDate(now)
      const rankBefore = this.rank
      const minutes = Math.max(1, Math.round(secs / 60))
      const firstTime = kind === 'day' && day === this.done + 1
      const before = this.altitude

      let xp = minutes * XP.perMinute
      if (kind === 'day') {
        xp += firstTime
          ? short
            ? XP.short
            : XP.day + XP.stage * stageOf(day) + (isGuardian(day) ? XP.guardian : 0)
          : XP.replay
      }
      if (firstTime)
        this.days = {
          ...this.days,
          [day]: { date: this.today, secs, mood: null, ...(short && { short }) },
        }
      // done once more, this time whole
      else if (kind === 'day' && !short && this.days[day]?.short)
        this.days = { ...this.days, [day]: { ...this.days[day], short: false } }

      const old = this.kriyas[kriya] ?? { days: 0, last: null }
      const lit = Boolean(kriya) && old.last !== this.today
      if (lit) this.kriyas = { ...this.kriyas, [kriya]: { days: old.days + 1, last: this.today } }

      this.totals.secs += secs
      this.totals.breath += breathSecs
      this.totals.sun += sunRounds
      if (kind === 'day') {
        if (now.getHours() < 8 && now.getHours() >= 3) this.totals.early++
        if (now.getHours() >= 21) this.totals.night++
      }
      if (firstTime || kind !== 'day') this.pillars[PILLAR_OF_KIND[kind]]++
      this.log = [...this.log, { date: this.today, kind, secs }].slice(-400)

      const { used, earned, ...streak } = hitStreak(this.streak, this.today)
      this.streak = streak
      this.xp += xp

      const exercises = firstTime
        ? Object.keys(FIRST_DAY).filter((id) => FIRST_DAY[id] === day && id !== '~belly')
        : []
      return {
        xp,
        minutes,
        firstTime,
        lit,
        climbed: this.altitude - before,
        shieldEarned: earned,
        shieldUsed: used,
        unlocks: firstTime ? unlocksAt(day) : [],
        exercises,
        badges: this.checkBadges(),
        rankUp: this.rank > rankBefore ? this.rank : null,
      }
    },

    setMood(day, mood) {
      if (this.days[day]) this.days[day].mood = mood
    },

    toggleQuest(id) {
      const list = this.quests[this.today] ?? []
      const has = list.includes(id)
      this.quests = {
        [this.today]: has ? list.filter((x) => x !== id) : [...list, id],
      }
      const sign = has ? -1 : 1
      this.totals.quests += sign
      const pillar = pillarOf(id)
      this.pillars[pillar] = Math.max(0, this.pillars[pillar] + sign)
      this.xp = Math.max(0, this.xp + sign * XP.quest)
      return { added: !has, badges: this.checkBadges() }
    },

    /** Stores a memory round; the first win of the day earns XP and ticks the daily task. */
    saveMemory(length) {
      const won = length >= MEMORY_GOAL && this.memory.date !== this.today
      this.memory = {
        best: Math.max(this.memory.best, length),
        date: won ? this.today : this.memory.date,
      }
      if (!won) return { xp: 0, badges: [] }
      this.xp += XP.memory
      const quest = this.todayQuests.find((q) => q.id === 'memory' && !q.done)
      if (quest) return { xp: XP.memory + XP.quest, badges: this.toggleQuest('memory').badges }
      this.pillars.mind++
      return { xp: XP.memory, badges: this.checkBadges() }
    },

    /** Where the next round of a mind game starts. */
    startLevel(id) {
      return Math.max(1, (this.mind[id]?.level ?? 1) - 1)
    },
    /** Stores a round of a mind game; the first win of the day earns XP. */
    saveGame(id, { right, level }) {
      const old = this.mind[id] ?? { plays: 0, level: 1, best: 0, paid: null }
      const won = right >= goalFor(id)
      const pays = won && old.paid !== this.today
      this.mind = {
        ...this.mind,
        [id]: {
          plays: old.plays + 1,
          level,
          best: Math.max(old.best, right),
          last: this.today,
          paid: pays ? this.today : old.paid,
        },
      }
      return this.rewardMind(pays ? XP.puzzle : 0)
    },
    saveMindTest(result) {
      const first = this.mindTests.at(-1)?.date !== this.today
      this.mindTests = [...this.mindTests, { date: this.today, ...result }].slice(-40)
      return this.rewardMind(first ? XP.mindTest : 0)
    },
    rewardMind(xp) {
      if (!xp) return { xp: 0, badges: this.checkBadges() }
      this.xp += xp
      const quest = this.todayQuests.find((q) => q.id === 'puzzle' && !q.done)
      if (quest) return { xp: xp + XP.quest, badges: this.toggleQuest('puzzle').badges }
      this.pillars.mind++
      return { xp, badges: this.checkBadges() }
    },

    /** Last night, noted in the morning: hours slept and how it felt (1 to 5). */
    logSleep(hours, quality) {
      const isNew = !this.sleep.log[this.today]
      const log = { ...this.sleep.log, [this.today]: { hours, quality } }
      const keep = Object.keys(log).sort().slice(-120)
      this.sleep.log = Object.fromEntries(keep.map((d) => [d, log[d]]))
      if (!isNew) return 0
      this.pillars.sleep++
      this.xp += XP.sleep
      return XP.sleep
    },

    /** Ticks a step of tonight's ritual; reaching the goal earns XP once. */
    toggleRitual(id) {
      const old =
        this.sleep.ritual.date === this.today ? this.sleep.ritual : { ids: [], paid: false }
      const ids = old.ids.includes(id) ? old.ids.filter((x) => x !== id) : [...old.ids, id]
      const pay = !old.paid && ids.length >= RITUAL_GOAL
      this.sleep.ritual = { date: this.today, ids, paid: old.paid || pay }
      if (!pay) return 0
      this.pillars.sleep++
      this.xp += XP.ritual
      return XP.ritual
    },

    saveTest(values) {
      const day = this.current
      const isNew = !this.tests.some((t) => t.day === day)
      this.tests = [
        ...this.tests.filter((t) => t.day !== day),
        { ...values, date: this.today, day },
      ].sort((a, b) => a.day - b.day)
      if (isNew) this.xp += XP.test
      return { xp: isNew ? XP.test : 0, badges: this.checkBadges() }
    },

    checkBadges() {
      const fresh = BADGES.filter((b) => !this.badges[b.id] && b.test(this.stats)).map((b) => b.id)
      if (fresh.length) {
        this.badges = { ...this.badges, ...Object.fromEntries(fresh.map((id) => [id, this.today])) }
        fresh.forEach((id) => reportEnding(id)) // Game Book Hub: новите значки → трофеи в профила
      }
      reportDays(this.done) // Game Book Hub: „Ден N от 40“
      return fresh
    },

    exportJson() {
      return JSON.stringify({ kind: EXPORT_KIND, version: 1, state: saved(this.$state) }, null, 2)
    },

    /** Returns false when the text is not one of our backups. */
    importJson(text) {
      try {
        const data = JSON.parse(text)
        if (data?.kind !== EXPORT_KIND || !data.state) return false
        const next = mergeState(defaults(), data.state)
        next.profile.mudra = knownMudra(next.profile.mudra)
        next.profile.goals = goalsFrom(data.state.profile)
        next.mindTests = next.mindTests.filter((t) => t?.areas)
        const count = Object.keys(next.days).length
        for (let d = 1; d <= count; d++) if (!next.days[d]?.date) return false
        if (
          count > DAYS ||
          !(next.profile.outfit in OUTFITS) ||
          !(next.profile.accent in ACCENTS) ||
          !validTime(next.sleep.wake)
        )
          return false
        this.$patch((s) => Object.assign(s, next))
        this.refresh()
        return true
      } catch {
        return false
      }
    },

    reset() {
      this.$patch((s) => Object.assign(s, defaults()))
    },
  },
})
