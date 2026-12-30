import { reactive } from 'vue'
import previews from '@/data/previews'
import { reducedMotion } from './useClock'

/**
 * The way from the home screen into a world: the blurred picture of that world fades in over
 * everything, the page changes behind it, and it fades out again. Drawn by MainLayout.
 */
const PREVIEW = { body: 'cave', spirit: 'nebula', sleep: 'night' }
export const passage = reactive({ id: '', on: false, picture: '' })

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export async function passTo(id, router) {
  if (passage.id) return
  if (reducedMotion()) return router.push(`/${id}`)
  passage.id = id
  passage.picture = previews[PREVIEW[id]] ?? ''
  await wait(140) // the sphere answers the finger first
  passage.on = true
  await wait(460)
  await router.push(`/${id}`)
  await wait(120)
  passage.on = false
  await wait(620)
  passage.id = ''
}
