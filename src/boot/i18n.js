import { watch } from 'vue'
import { defineBoot } from '#q-app'
import { createI18n } from 'vue-i18n'
import { LANGS, loadMessages } from '@/i18n'
import { useSettings } from '@/stores/settings'

const guess = () => ((navigator.language ?? 'bg').toLowerCase().startsWith('en') ? 'en' : 'bg')

export default defineBoot(async ({ app, store }) => {
  const settings = useSettings(store)
  if (!LANGS.includes(settings.lang)) settings.lang = guess()

  const i18n = createI18n({
    legacy: false,
    globalInjection: true,
    locale: settings.lang,
    messages: { [settings.lang]: await loadMessages(settings.lang, settings.skin) },
  })
  app.use(i18n)

  // language and look can change at any time; the text switches once it has arrived
  watch(
    () => [settings.lang, settings.skin],
    async ([lang, skin]) => {
      try {
        const messages = await loadMessages(lang, skin)
        if (settings.lang !== lang || settings.skin !== skin) return
        i18n.global.setLocaleMessage(lang, messages)
        i18n.global.locale.value = lang
      } catch {
        settings.lang = i18n.global.locale.value // offline and never loaded: keep the current one
      }
    },
  )
})
