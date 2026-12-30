<template>
  <!-- a mala: forty beads on a string and one big bead where the round begins -->
  <svg
    class="mala"
    viewBox="-100 -100 200 206"
    role="img"
    :aria-label="$t('kriya.beads', { n: lit })"
  >
    <circle r="82" class="string" />
    <circle
      v-for="b in beads"
      :key="b.n"
      :cx="b.x"
      :cy="b.y"
      :r="b.n <= lit ? 5.6 : 4.4"
      :class="{ on: b.n <= lit, fresh: fresh && b.n === lit }"
    />
    <circle cy="82" r="9" class="head" :class="{ on: lit === BEADS }" />
    <path d="M0 91V100M-4 101L0 94L4 101" class="string" />
    <text y="20" text-anchor="middle">{{ lit }}</text>
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { BEADS } from '@/data/kriyas'

const props = defineProps({
  days: { type: Number, required: true },
  /** The last bead has just been lit. */
  fresh: { type: Boolean, default: false },
})
const lit = computed(() => Math.min(BEADS, props.days))
/** From the big bead at the bottom, clockwise. */
const beads = Array.from({ length: BEADS }, (_, i) => {
  const a = ((i + 1.5) / (BEADS + 2)) * 2 * Math.PI
  return { n: i + 1, x: +(-82 * Math.sin(a)).toFixed(2), y: +(82 * Math.cos(a)).toFixed(2) }
})
</script>

<style lang="scss" scoped>
.mala {
  display: block;
  width: min(100%, 260px);
  overflow: visible;
}
circle {
  fill: color-mix(in srgb, var(--ink) 24%, var(--bg));
}
.string {
  fill: none;
  stroke: color-mix(in srgb, var(--ink) 24%, transparent);
  stroke-width: 1.2;
}
.on {
  fill: var(--accent);
  filter: drop-shadow(0 0 4px color-mix(in srgb, var(--accent) 80%, transparent));
}
.fresh {
  transform-box: fill-box;
  transform-origin: center;
  animation: light 1.1s 0.3s ease-out backwards;
}
text {
  font-family: var(--display);
  font-weight: 800;
  font-size: 62px;
  fill: var(--ink);
}
@keyframes light {
  from {
    transform: scale(0);
  }
  55% {
    transform: scale(2.4);
  }
}
@media (prefers-reduced-motion: reduce) {
  .fresh {
    animation: none;
  }
}
</style>
