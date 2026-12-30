<template>
  <router-view />
</template>

<script setup>
import { onBeforeUnmount, onMounted, watchEffect } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSettings } from '@/stores/settings'
import { useGame } from '@/stores/game'
import { MUDRAS } from '@/data/rewards'
import { mudraUrl, pictures } from '@/data/worlds'
import { filesFor } from '@/human/files'
import { useLook3d } from '@/composables/use3d'
import { saveData, whenCalm } from '@/core/calm'
import { themeCss } from '@/core/palette'
import { useSkin } from '@/composables/useSkin'

const $q = useQuasar()
const router = useRouter()
const { t } = useI18n()
const settings = useSettings()
const game = useGame()
const { id: skin } = useSkin()
const player = useLook3d()

watchEffect(() => $q.dark.set(settings.theme === 'auto' ? 'auto' : settings.theme === 'dark'))
const sheet = document.head.appendChild(document.createElement('style'))
watchEffect(() => {
  const look = { dark: $q.dark.isActive, ninja: skin.value === 'ninja' }
  sheet.textContent = themeCss(settings.colors, look)
})
watchEffect(() => {
  document.documentElement.lang = settings.lang
  document.title = t('app.name')
  document.body.classList.toggle('skin-ninja', skin.value === 'ninja')
  document.body.classList.toggle('skin-classic', skin.value !== 'ninja')
  const icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]')
  if (icon) icon.href = `icons/icon${skin.value === 'ninja' ? '-ninja' : ''}.svg`
})

/** The date may have changed while the app was asleep. */
function wake() {
  if (document.visibilityState !== 'visible') return
  const { used, lost } = game.refresh()
  if (used) $q.notify({ message: t('trail.shieldUsed', { n: used }, used), color: 'secondary' })
  else if (lost && game.done) $q.notify({ message: t('trail.streakLost'), color: 'dark' })
}
/** After the first visit, quietly store all pages and pictures for offline use. */
function goOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || window.self !== window.top) return
  // Game Book Hub: на *.vercel.app без service worker – иначе пазачът не може да пренасочи към хъба
  if (/\.vercel\.app$/.test(location.hostname)) return
  navigator.serviceWorker
    .register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(async () => {
      if (saveData()) return
      const sw = navigator.serviceWorker
      if (!sw.controller) await new Promise((r) => sw.addEventListener('controllerchange', r))
      // what was loaded before the worker took over has to pass through it once more
      for (const { name } of performance.getEntriesByType('resource'))
        if (/\/assets\//.test(name)) fetch(name, { priority: 'low' }).catch(() => {})
      for (const u of [...pictures(), ...MUDRAS.map(mudraUrl), ...filesFor(player.value)])
        fetch(u, { priority: 'low' }).catch(() => {})
      // every alphabet of the typeface, not only the letters seen so far
      for (const f of document.fonts) f.load().catch(() => {})
      for (const r of router.getRoutes()) r.components?.default?.call?.()
      for (const part of [
        () => import('./human/stage'),
        () => import('./human/hand'),
        () => import('./human/foes'),
        () => import('./human/bed'),
        () => import('./human/stars'),
      ])
        part().catch(() => {})
    })
    .catch(() => {})
}

let timer = 0
onMounted(() => {
  // first the visitor's own screen, then the rest
  whenCalm(goOffline, 6000)
  wake()
  document.addEventListener('visibilitychange', wake)
  timer = setInterval(wake, 60_000)
})
onBeforeUnmount(() => {
  sheet.remove()
  document.removeEventListener('visibilitychange', wake)
  clearInterval(timer)
})
</script>
