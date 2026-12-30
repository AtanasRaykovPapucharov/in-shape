import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useLabels } from './useLabels'

/** Shows the XP and the badges that an action earned. */
export function useCheer() {
  const $q = useQuasar()
  const { t } = useI18n()
  const { badge } = useLabels()
  return ({ xp = 0, badges = [] }) => {
    if (xp)
      $q.notify({ message: `+${t('common.xp', { n: xp })}`, color: 'positive', timeout: 1500 })
    for (const b of badges)
      $q.notify({ message: `${t('finish.badges', 1)}: ${badge(b)[0]}`, color: 'secondary' })
  }
}
