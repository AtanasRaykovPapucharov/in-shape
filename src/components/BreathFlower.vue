<template>
  <!-- the "flower of life": seven circles that open on the inhale and close on the exhale -->
  <svg viewBox="-100 -100 200 200" class="flower" aria-hidden="true">
    <circle v-for="(c, i) in circles" :key="i" :cx="c[0]" :cy="c[1]" r="46" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ level: { type: Number, required: true } })
const circles = computed(() => {
  const d = 6 + 40 * props.level
  const turn = props.level * 0.5
  return [
    [0, 0],
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3 + turn
      return [d * Math.cos(a), d * Math.sin(a)]
    }),
  ]
})
</script>

<style scoped>
.flower {
  display: block;
  width: 100%;
  height: 100%;
}
circle {
  fill: var(--accent);
  fill-opacity: 0.07;
  stroke: var(--accent);
  stroke-opacity: 0.6;
  stroke-width: 1.4;
}
</style>
