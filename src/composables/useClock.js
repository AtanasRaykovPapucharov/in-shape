import { onBeforeUnmount, onMounted, ref } from 'vue'

export const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

// every animated drawing shares one frame loop, and none runs when nothing needs it
const listeners = new Set()
let raf = 0
const loop = (now) => {
  raf = listeners.size ? requestAnimationFrame(loop) : 0
  for (const fn of listeners) fn(now)
}
const add = (fn) => {
  listeners.add(fn)
  if (!raf) raf = requestAnimationFrame(loop)
}

/**
 * Seconds since mount, updated about `fps` times a second.
 * Stays at `still` for reduced motion or when `on` is false.
 */
export function useClock(still = 0, { fps = 30, on = true } = {}) {
  const time = ref(still)
  let start = 0
  let last = 0
  const tick = (now) => {
    if (!start) start = now
    if (now - last < 1000 / fps - 4) return
    last = now
    time.value = still + (now - start) / 1000
  }
  onMounted(() => {
    if (on && !reducedMotion()) add(tick)
  })
  onBeforeUnmount(() => listeners.delete(tick))
  return time
}
