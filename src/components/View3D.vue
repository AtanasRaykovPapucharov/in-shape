<template>
  <div
    ref="box"
    class="view3d"
    :class="{ shown, free, row }"
    :role="label ? 'img' : null"
    :aria-label="label || null"
    :aria-hidden="label || turn ? null : 'true'"
  >
    <div v-if="!shown || failed" class="wait" :class="{ failed }"><slot :failed="failed" /></div>
    <canvas
      v-if="!failed"
      ref="canvas"
      :tabindex="free ? 0 : null"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @wheel="wheel"
      @keydown="keys"
      @dragstart.prevent
    />
    <template v-if="turn && shown && !failed">
      <button
        type="button"
        class="key"
        :class="{ nudge }"
        :aria-pressed="free"
        @click="free ? lock() : unlock()"
      >
        <q-icon :name="free ? iUnlock : iLock" size="20px" />
        <span>{{ $t(free ? 'view3d.lock' : 'view3d.unlock') }}</span>
      </button>
      <p v-if="free && hint" class="tip" aria-live="polite">{{ $t('view3d.hint') }}</p>
    </template>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { iLock, iUnlock } from '@/icons'
import { buzz } from '@/audio/engine'
import { useSettings } from '@/stores/settings'
import { reducedMotion } from '@/composables/useClock'
import { can3d } from '@/composables/use3d'
import { saveData, whenCalm } from '@/core/calm'

/**
 * A picture drawn by the shared 3D stage (src/human/stage.js). The slot waits in its place.
 * With `turn` it can be rotated. A finger always scrolls the page until the visitor unlocks the
 * figure with the button; a mouse can simply drag it.
 */
const props = defineProps({
  options: { type: Object, required: true },
  live: { type: Boolean, default: false },
  turn: { type: Boolean, default: false },
  label: { type: String, default: '' },
  /** Lies in a row that is moved sideways with a finger. */
  row: { type: Boolean, default: false },
  /** Not important enough to slow the page down: waits until everything else is there. */
  calm: { type: Boolean, default: false },
})
const emit = defineEmits(['free', 'shown'])
const settings = useSettings()

const box = ref(null)
const canvas = ref(null)
const shown = ref(false)
const failed = ref(!can3d())
const free = ref(false)
const hint = ref(false)
const nudge = ref(false)
const view = shallowRef(null)
/** Shared with the stage, which reads it on every frame. */
const state = { az: 0, el: 0, zoom: 1, spin: 0, held: false, free: false }
let gone = false
let asked = false
let sight
let seen
let sized
let rest = 0

const all = () => ({ ...props.options, live: props.live && !reducedMotion() })
const give = () => {
  failed.value = true
  shown.value = false
  lock()
}
async function start() {
  if (asked || failed.value) return
  asked = true
  try {
    const { addView } = await import('@/human/stage')
    if (gone) return
    const v = await addView(canvas.value, all(), {
      onShow: () => {
        shown.value = true
        emit('shown', canvas.value)
      },
      onLost: give,
    })
    if (gone) return v.close()
    view.value = v
    v.turn(state)
    sized.observe(box.value)
  } catch {
    if (!gone) give()
  }
}
watch(
  () => [props.options, props.live],
  () => view.value?.update(all()),
  { deep: true },
)

onMounted(() => {
  if (failed.value) return
  sized = new ResizeObserver(([e]) => view.value?.resize(e.target.getBoundingClientRect()))
  sight = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        if (!props.calm) start()
        else if (!saveData()) whenCalm(() => gone || start(), 3500)
      }
      view.value?.near(e.isIntersecting)
    },
    { rootMargin: '160px' },
  )
  sight.observe(box.value)
  // scrolled mostly out of sight: the next swipe over it should move the page again
  seen = new IntersectionObserver(([e]) => e.intersectionRatio < 0.4 && lock(), { threshold: 0.4 })
  seen.observe(box.value)
})
onBeforeUnmount(() => {
  gone = true
  clearTimeout(rest)
  sight?.disconnect()
  seen?.disconnect()
  sized?.disconnect()
  view.value?.close()
})

// ---- turning
const fingers = new Map()
let spread = 0
let moved = 0
let at = 0

function unlock() {
  free.value = state.free = true
  hint.value = true
  nudge.value = false
  if (settings.haptics) buzz(20)
  emit('free', true)
  relax()
}
function lock() {
  clearTimeout(rest)
  if (!free.value) return
  free.value = state.free = false
  state.spin = 0
  fingers.clear()
  state.held = false
  emit('free', false)
  view.value?.turn(state)
}
/** Locks itself again when nobody touches it for a while. */
function relax() {
  clearTimeout(rest)
  rest = setTimeout(lock, 9000)
}
const mayTurn = (e) => props.turn && (free.value || e.pointerType === 'mouse')
let began = null
function down(e) {
  if (!props.turn) return
  if (!mayTurn(e)) {
    began = [e.clientX, e.clientY]
    return
  }
  if (e.button) return
  canvas.value.setPointerCapture?.(e.pointerId)
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  state.held = true
  state.free = true
  state.spin = 0
  moved = 0
  at = performance.now()
  clearTimeout(rest)
  view.value?.turn(state)
}
function move(e) {
  // somebody tries to turn it while it is locked: point at the button
  if (began && !free.value && !props.row) {
    const dx = Math.abs(e.clientX - began[0])
    if (dx > 24 && dx > Math.abs(e.clientY - began[1]) * 1.6) {
      began = null
      nudge.value = false
      requestAnimationFrame(() => (nudge.value = true))
    }
    return
  }
  const last = fingers.get(e.pointerId)
  if (!last) return
  const dx = e.clientX - last[0]
  const dy = e.clientY - last[1]
  fingers.set(e.pointerId, [e.clientX, e.clientY])
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()]
    const d = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (spread) state.zoom = Math.max(0.8, Math.min(2.6, (state.zoom * d) / spread))
    spread = d
    return
  }
  const now = performance.now()
  const k = 220 / Math.max(260, box.value.clientWidth)
  state.az -= dx * k
  state.el = Math.max(-40, Math.min(75, state.el + dy * k * 0.7))
  state.spin = state.spin * 0.6 + ((-dx * k) / Math.max(8, now - at)) * 1000 * 0.4
  at = now
  moved += Math.abs(dx) + Math.abs(dy)
  if (moved > 30) hint.value = false
}
function up(e) {
  began = null
  if (!fingers.delete(e.pointerId)) return
  spread = 0
  if (fingers.size) return
  state.held = false
  if (performance.now() - at > 80) state.spin = 0
  if (free.value) relax()
  else rest = setTimeout(() => (state.free = false), 1600) // a mouse lets go: back to the best side
}
function wheel(e) {
  if (!free.value) return
  e.preventDefault()
  state.zoom = Math.max(0.8, Math.min(2.6, state.zoom * Math.exp(-e.deltaY * 0.0012)))
  relax()
}
function keys(e) {
  const step = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[
    e.key
  ]
  if (e.key === 'Escape') return lock()
  if (!free.value || !step) return
  e.preventDefault()
  e.stopPropagation()
  state.az += step[0]
  state.el += step[1]
  relax()
}
defineExpose({ lock, free })
</script>

<style lang="scss" scoped>
.view3d {
  position: relative;
  width: 100%;
  height: 100%;
  container-type: size;
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.35s;
  touch-action: pan-y pinch-zoom;
  user-select: none;
  -webkit-user-select: none;
  outline: 0;
  .shown > & {
    opacity: 1;
  }
  .row > & {
    touch-action: pan-x pan-y pinch-zoom;
  }
  .free > & {
    touch-action: none;
    cursor: grab;
    &:active {
      cursor: grabbing;
    }
  }
}
.wait {
  position: absolute;
  inset: 0;
  /* the outline of the same pose, breathing until the real one is there */
  &:not(.failed) {
    filter: brightness(0);
    opacity: 0.12;
    animation: wait 1.4s ease-in-out infinite alternate;
  }
}
:slotted(.q-icon) {
  position: absolute;
  inset: 0;
  margin: auto;
}
@keyframes wait {
  to {
    opacity: 0.05;
  }
}
.key {
  position: absolute;
  z-index: 3;
  right: 12px;
  bottom: 12px;
  min-height: 44px;
  padding: 0 16px 0 13px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: 0;
  border-radius: 22px;
  background: rgb(255 255 255 / 0.92);
  color: #14232b;
  font: inherit;
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 12px rgb(0 0 0 / 0.22);
  &[aria-pressed='true'] {
    background: var(--accent);
    color: var(--on-accent);
  }
  &.nudge {
    animation: nudge 0.5s;
  }
}
/* little pictures get a round button without words on it */
@container (max-width: 280px) {
  .key {
    right: 0;
    bottom: 0;
    width: 44px;
    padding: 0;
    justify-content: center;
    span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }
}
@keyframes nudge {
  25% {
    transform: scale(1.12) rotate(-3deg);
  }
  60% {
    transform: scale(1.06) rotate(3deg);
  }
}
.tip {
  position: absolute;
  z-index: 3;
  left: 12px;
  right: 12px;
  top: 12px;
  width: fit-content;
  max-width: 100%;
  margin: 0 auto;
  padding: 8px 14px;
  border-radius: 14px;
  background: rgb(10 20 28 / 0.72);
  color: #fff;
  font-size: 15px;
  line-height: 1.3;
  text-align: center;
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .wait,
  .key {
    animation: none !important;
  }
}
</style>
