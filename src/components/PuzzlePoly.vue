<template>
  <svg viewBox="-50 -50 100 100" class="poly" aria-hidden="true">
    <g :transform="`rotate(${turn}) scale(${size}) translate(${-mid[0]} ${-mid[1]})`">
      <rect v-for="([x, y], i) in cells" :key="i" :x="x + 0.04" :y="y + 0.04" />
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  cells: { type: Array, required: true },
  turn: { type: Number, default: 0 },
})
const span = (k) => {
  const v = props.cells.map((c) => c[k])
  return [Math.min(...v), Math.max(...v) + 1]
}
const mid = computed(() => [0, 1].map((k) => (span(k)[0] + span(k)[1]) / 2))
/** Fits at any angle, and equally for the shape and its mirror image. */
const size = computed(() => {
  const [w, h] = [0, 1].map((k) => span(k)[1] - span(k)[0])
  return 94 / Math.hypot(w, h)
})
</script>

<style scoped>
.poly {
  display: block;
  width: 100%;
  height: 100%;
}
rect {
  width: 0.92px;
  height: 0.92px;
  rx: 0.12px;
  fill: currentcolor;
}
</style>
