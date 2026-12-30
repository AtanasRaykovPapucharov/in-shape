<template>
  <svg :viewBox="box" class="cubes" aria-hidden="true">
    <g v-for="c in list" :key="c.key" :transform="`translate(${c.x} ${c.y})`">
      <path d="M0 -20L17.3 -10L0 0L-17.3 -10Z" class="top" />
      <path d="M-17.3 -10L0 0V20L-17.3 10Z" class="left" />
      <path d="M17.3 -10L0 0V20L17.3 10Z" class="right" />
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

/** `heights[y][x]` cubes on every square; the far corner is 0, 0. */
const props = defineProps({ heights: { type: Array, required: true } })
const list = computed(() =>
  props.heights.flatMap((row, y) =>
    row.flatMap((h, x) =>
      Array.from({ length: h }, (_, z) => ({
        key: `${x} ${y} ${z}`,
        x: (x - y) * 17.3,
        y: (x + y) * 10 - z * 20,
      })),
    ),
  ),
)
const box = computed(() => {
  const n = props.heights.length
  const top = Math.max(...props.heights.flat())
  const w = n * 17.3 + 4
  return `${-w} ${-top * 20 - 4} ${2 * w} ${top * 20 + (n - 1) * 20 + 28}`
})
</script>

<style scoped>
.cubes {
  display: block;
  width: 100%;
  height: 100%;
}
path {
  stroke: var(--bg);
  stroke-width: 1.4;
  stroke-linejoin: round;
}
.top {
  fill: var(--accent);
}
.left {
  fill: color-mix(in srgb, var(--accent) 72%, #1a1030);
}
.right {
  fill: color-mix(in srgb, var(--accent) 48%, #1a1030);
}
</style>
