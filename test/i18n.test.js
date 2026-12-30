import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { loadMessages } from '@/i18n'
import { BREATHS, CATEGORIES, CONDITIONS, EXERCISES } from '@/data/exercises'
import {
  ACCENTS,
  BADGES,
  FOES,
  MUDRAS,
  OUTFITS,
  QUESTS,
  RANKS,
  SCROLLS,
  TRACKS,
} from '@/data/rewards'
import { AWAKE, DAY_HABITS, RITUAL } from '@/data/sleep'
import { SOURCES } from '@/data/sources'

const keys = (o, p = '') =>
  Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`],
  )
const get = (o, path) => path.split('.').reduce((a, k) => a?.[k], o)

const BASE = { bg: await loadMessages('bg', 'classic'), en: await loadMessages('en', 'classic') }
const NINJA = { bg: await loadMessages('bg', 'ninja'), en: await loadMessages('en', 'ninja') }
const messagesFor = (lang, skin) => (skin === 'ninja' ? NINJA : BASE)[lang]

describe('texts', () => {
  it('has the same keys in Bulgarian and English, in both looks', () => {
    for (const skin of ['classic', 'ninja']) {
      expect(keys(messagesFor('en', skin)).sort()).toEqual(keys(messagesFor('bg', skin)).sort())
    }
    expect(keys(messagesFor('bg', 'ninja')).sort()).toEqual(keys(BASE.bg).sort())
  })
  it('keeps the placeholders in translation', () => {
    const slots = (s) => [...new Set(String(s).match(/\{\w+\}/g) ?? [])].sort()
    for (const k of keys(BASE.bg)) expect(slots(get(BASE.en, k)), k).toEqual(slots(get(BASE.bg, k)))
  })
  it('covers all content', () => {
    for (const m of [BASE.bg, BASE.en]) {
      for (const id of Object.keys(EXERCISES)) expect(m.ex[id]?.steps.length, id).toBeGreaterThan(2)
      const groups = {
        breaths: Object.keys(BREATHS),
        mudras: MUDRAS,
        quests: Object.values(QUESTS).flat(),
        foes: FOES,
        badges: BADGES.map((b) => b.id),
        outfits: Object.keys(OUTFITS),
        accents: Object.keys(ACCENTS),
        tracks: Object.keys(TRACKS),
        health: CONDITIONS,
        ritual: RITUAL.map((r) => r.id),
        sleepDay: DAY_HABITS,
        sleepAwake: AWAKE,
        sources: SOURCES.map((s) => s.id),
      }
      for (const [g, ids] of Object.entries(groups))
        for (const id of ids) expect(m[g][id], `${g}.${id}`).toBeTruthy()
      for (const c of CATEGORIES) expect(m.dojo.cats[c]).toBeTruthy()
      expect(m.ranks).toHaveLength(RANKS.length)
      expect(m.scrolls).toHaveLength(SCROLLS)
      for (const s of m.scrolls)
        if (s.src)
          expect(
            SOURCES.some((x) => x.id === s.src),
            s.src,
          ).toBe(true)
    }
  })
  it('says what every mudra is for and has its drawing', () => {
    expect(new Set(MUDRAS).size).toBe(24)
    for (const id of MUDRAS) {
      expect(readFileSync(`public/mudras/${id}.svg`, 'utf8'), id).toContain('<svg')
      for (const m of [BASE.bg, BASE.en])
        for (const k of ['name', 'sub', 'use', 'says', 'how'])
          expect(m.mudras[id][k], `${id}.${k}`).toBeTruthy()
    }
  })
  it('mentions ninjas only in the ninja look', () => {
    const { settings: _s, ...rest } = BASE.bg
    expect(JSON.stringify(rest)).not.toMatch(/нинджа/i)
  })
  it('defines every key used in the components', () => {
    const files = ['pages', 'components', 'layouts', 'composables']
      .flatMap((d) => readdirSync(`src/${d}`).map((f) => `src/${d}/${f}`))
      .concat('src/App.vue')
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      for (const [, k] of src.matchAll(/\bt[em]?\(\s*'([\w.]+)'/g))
        expect(get(BASE.bg, k), `${f}: ${k}`).toBeDefined()
    }
  })
})
