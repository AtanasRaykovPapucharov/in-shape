<template>
  <svg
    class="hero-figure"
    :viewBox="box"
    :role="label ? 'img' : null"
    :aria-label="label || null"
    :aria-hidden="label ? null : 'true'"
  >
    <path
      v-for="(p, i) in drawing.parts"
      :key="i"
      :d="p.d"
      :fill="p.w ? 'none' : colors[p.c]"
      :stroke="p.w ? colors[p.c] : 'none'"
      :stroke-width="p.w || 0"
      stroke-linecap="round"
    />
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { useFigureColors, useSkin } from '@/composables/useSkin'
import { useClock } from '@/composables/useClock'
import { useGame } from '@/stores/game'
import { SKINS } from '@/skins'

const props = defineProps({
  pose: { type: Object, default: null },
  breath: { type: Number, default: 0.3 },
  time: { type: Number, default: 0.6 },
  /** Crops the drawing to the figure instead of keeping a constant scale. */
  fit: { type: Boolean, default: false },
  label: { type: String, default: '' },
  /** Breathes and flutters on its own clock, so the page around it stays still. */
  alive: { type: Boolean, default: false },
  /** (seconds) => ({ pose, breath }): plays a movement on the same clock. */
  play: { type: Function, default: null },
  /** Overrides parts of the player's look: { skin, outfit, accent, tone, hair }. */
  look: { type: Object, default: null },
})

const clock = useClock(0.6, { on: props.alive || props.play !== null })
const now = computed(() => {
  if (props.play) return props.play(clock.value)
  if (props.alive) return { pose: props.pose, breath: 0.5 + 0.45 * Math.sin(clock.value * 1.3) }
  return props
})

const game = useGame()
const { skin } = useSkin()
const colors = useFigureColors(() => props.look)
const drawing = computed(() =>
  (SKINS[props.look?.skin] ?? skin.value).draw(now.value.pose, {
    breath: now.value.breath ?? 0.3,
    time: props.alive || props.play ? clock.value : props.time,
    hair: props.look?.hair ?? game.profile.hair,
  }),
)
const box = computed(() => {
  if (!props.fit) return '-114 -214 228 224'
  const w = Math.max(drawing.value.width + 30, 96)
  const h = Math.max(drawing.value.height + 20, 72)
  return `${(-w / 2).toFixed(0)} ${(-h + 6).toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}`
})
</script>

<style scoped>
.hero-figure {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
</style>
