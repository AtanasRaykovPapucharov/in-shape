import { onBeforeUnmount, onMounted } from 'vue'

/** Keeps the screen on during a session, where the browser allows it. */
export function useWakeLock() {
  let lock = null
  let alive = true
  const request = async () => {
    if (document.visibilityState !== 'visible' || !navigator.wakeLock) return
    try {
      const l = await navigator.wakeLock.request('screen')
      if (alive) lock = l
      else l.release()
    } catch {
      // battery saver or unsupported
    }
  }
  onMounted(() => {
    request()
    document.addEventListener('visibilitychange', request)
  })
  onBeforeUnmount(() => {
    alive = false
    document.removeEventListener('visibilitychange', request)
    lock?.release().catch(() => {})
  })
}
