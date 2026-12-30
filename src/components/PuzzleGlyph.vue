<template>
  <svg viewBox="-50 -50 100 100" class="glyph" aria-hidden="true">
    <g v-for="(p, i) in PLACES[count - 1]" :key="i" :transform="p">
      <path
        :d="PATHS[shape]"
        :transform="`rotate(${turn})`"
        :fill-opacity="[0, 0.38, 1][fill]"
        :stroke-width="count > 1 ? 8 : 5"
      />
    </g>
  </svg>
</template>

<script setup>
defineProps({
  shape: { type: String, required: true },
  fill: { type: Number, default: 2 },
  count: { type: Number, default: 1 },
  turn: { type: Number, default: 0 },
})
const ring = (n, r, r2 = r, from = -Math.PI / 2) =>
  `M${Array.from({ length: n }, (_, i) => {
    const a = from + (i * 2 * Math.PI) / n
    const k = i % 2 ? r2 : r
    return `${(k * Math.cos(a)).toFixed(1)} ${(k * Math.sin(a)).toFixed(1)}`
  }).join('L')}Z`
const PATHS = {
  circle: 'M-29 0A29 29 0 1 0 29 0A29 29 0 1 0 -29 0Z',
  square: 'M-26 -26H26V26H-26Z',
  triangle: 'M0 -31L32 25H-32Z',
  diamond: 'M0 -36L25 0L0 36L-25 0Z',
  star: ring(10, 36, 15),
  hexagon: ring(6, 32),
  arrow: 'M0 -36L25 -4H10V34H-10V-4H-25Z',
}
const PLACES = [
  ['scale(1)'],
  ['translate(-23 0) scale(0.58)', 'translate(23 0) scale(0.58)'],
  ['translate(0 -22) scale(0.54)', 'translate(-23 20) scale(0.54)', 'translate(23 20) scale(0.54)'],
]
</script>

<style scoped>
.glyph {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  fill: currentcolor;
  stroke: currentcolor;
  stroke-linejoin: round;
}
</style>
