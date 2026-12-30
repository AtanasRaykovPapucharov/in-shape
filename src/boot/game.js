import { defineBoot } from '#q-app'
import { useSettings } from '@/stores/settings'
import { useGame } from '@/stores/game'

export default defineBoot(({ store, router }) => {
  const settings = useSettings(store)
  const game = useGame(store)
  settings.persist()
  game.persist()

  router.beforeEach((to) => {
    if (!game.ready && to.path !== '/welcome') return '/welcome'
    if (game.ready && to.path === '/welcome') return '/'
  })
})
