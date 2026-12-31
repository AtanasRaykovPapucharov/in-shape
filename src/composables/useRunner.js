import { computed, onBeforeUnmount, ref } from 'vue'
import { prepFor } from '@/data/plan'

/** A gap longer than this means the phone slept, so we pause instead of skipping ahead. */
const SLEEP_GAP = 4

/**
 * Runs a list of steps: a short preparation, then the work itself.
 * `on(event, step)` receives: prep, work, second, done.
 */
export function useRunner(steps, on) {
  const index = ref(0)
  const phase = ref('prep')
  const elapsed = ref(0)
  const paused = ref(true)
  const finished = ref(false)
  const worked = ref(steps.map(() => 0))
  let timer = 0
  let last = 0

  const step = computed(() => steps[index.value])
  const length = computed(() =>
    phase.value === 'prep' ? prepFor(steps, index.value) : step.value.secs,
  )
  const left = computed(() => Math.max(0, Math.ceil(length.value - elapsed.value - 0.001)))
  const progress = computed(() => (length.value ? Math.min(1, elapsed.value / length.value) : 1))
  const secsWorked = computed(() => Math.round(worked.value.reduce((a, b) => a + b, 0)))
  /** Share of the session behind us, by completed steps. */
  const overall = computed(
    () =>
      (index.value + (finished.value ? 1 : phase.value === 'work' ? progress.value : 0)) /
      steps.length,
  )

  function enter(i, ph = 'prep') {
    index.value = i
    elapsed.value = 0
    phase.value = ph === 'prep' && prepFor(steps, i) === 0 ? 'work' : ph
    on?.(phase.value, steps[i])
  }

  function advance() {
    if (phase.value === 'prep') {
      phase.value = 'work'
      elapsed.value = 0
      on?.('work', step.value)
    } else next()
  }

  function next() {
    if (finished.value) return
    if (index.value + 1 < steps.length) enter(index.value + 1)
    else {
      finished.value = true
      pause()
      on?.('done', step.value)
    }
  }

  function prev() {
    if (finished.value) return
    enter(Math.max(0, index.value - 1))
  }

  function tick() {
    const now = performance.now()
    const dt = (now - last) / 1000
    last = now
    if (dt > SLEEP_GAP) return pause()
    const before = left.value
    elapsed.value += dt
    if (phase.value === 'work')
      worked.value[index.value] = Math.max(worked.value[index.value], elapsed.value)
    if (elapsed.value >= length.value) advance()
    else if (left.value !== before) on?.('second', step.value)
  }

  function play() {
    if (finished.value || !paused.value) return
    paused.value = false
    last = performance.now()
    timer = setInterval(tick, 33)
  }
  function pause() {
    paused.value = true
    clearInterval(timer)
  }
  const toggle = () => (paused.value ? play() : pause())

  onBeforeUnmount(pause)

  return {
    index,
    phase,
    elapsed,
    paused,
    finished,
    worked,
    step,
    length,
    left,
    progress,
    overall,
    secsWorked,
    enter,
    next,
    prev,
    /** Ends the preparation: straight to work. */
    ready: () => phase.value === 'prep' && !finished.value && advance(),
    play,
    pause,
    toggle,
  }
}
