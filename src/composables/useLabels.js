import { useI18n } from 'vue-i18n'

/** Shared readable names for steps and rewards. */
export function useLabels() {
  const { t, tm, rt } = useI18n()
  const list = (key) => Object.values(tm(key)).map((m) => rt(m))
  return {
    list,
    stepName: (s) =>
      s.part
        ? t(`fire.parts.${s.part}.name`)
        : t(s.type === 'breath' ? `breaths.${s.id}.name` : `ex.${s.id}.name`),
    keyName: (id) => t(id[0] === '~' ? `breaths.${id.slice(1)}.name` : `ex.${id}.name`),
    unlockName: ({ type, id }) => {
      if (type === 'feature') return t(`features.${id}`)
      if (type === 'track') return `${t('settings.track')}: ${t(`tracks.${id}`)}`
      return `${t(`me.${type}`)}: ${t(`${type}s.${id}`)}`
    },
    badge: (id) => list(`badges.${id}`),
  }
}
