import { useI18n } from 'vue-i18n'

/** Turns { key, params } from the puzzles into text; a parameter starting with @ is a key too. */
export function useSay() {
  const { t } = useI18n()
  const value = (v) => (typeof v === 'string' && v.startsWith('@') ? t(v.slice(1)) : v)
  return ({ key, params = {} }) =>
    t(`mind.${key}`, Object.fromEntries(Object.entries(params).map(([k, v]) => [k, value(v)])))
}
