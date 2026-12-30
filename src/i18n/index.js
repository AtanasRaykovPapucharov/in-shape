import { overlay } from './overlay'

export const LANGS = ['bg', 'en']

// each language and the ninja texts are separate files, fetched only when needed
const BASE = { bg: () => import('./bg'), en: () => import('./en') }
const NINJA = { bg: () => import('./bg/ninja'), en: () => import('./en/ninja') }

export async function loadMessages(lang, skin) {
  const base = (await BASE[lang]()).default
  return skin === 'ninja' ? overlay(base, (await NINJA[lang]()).default) : base
}
