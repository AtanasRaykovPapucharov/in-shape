<template>
  <svg viewBox="-200 -170 400 330" preserveAspectRatio="xMidYMid slice" class="float">
    <g :transform="`translate(0 ${96 + 5 * Math.sin(time * 0.8)}) scale(1.15)`">
      <ellipse cx="0" cy="8" rx="112" ry="13" fill="#CDD5FA" opacity="0.5" />
      <path
        d="M-112 6c-14-4-12-20 2-20 4-14 26-16 34-5 12-8 30-6 38 3 12-9 34-8 42 2 12-7 30-5 36 5 14-7 34-4 38 9 16 0 18 18 4 22-30 8-164 8-194-16z"
        fill="#E4E9FF"
        transform="translate(-22 16) scale(1.05 1)"
      />
      <FigureParts :pose="P.savasana" :time="time" />
      <text
        v-for="i in 3"
        :key="i"
        :x="-78 - i * 9 + 4 * Math.sin(time + i)"
        :y="-26 - i * 19 - ((time * 6) % 12)"
        :font-size="12 + i * 5"
        :opacity="0.95 - i * 0.2"
      >
        z
      </text>
    </g>
  </svg>
</template>

<script setup>
import FigureParts from './FigureParts.vue'
import { useClock } from '@/composables/useClock'
import P from '@/figure/poses'

const time = useClock(0.6, { fps: 24 })
</script>

<style scoped>
.float {
  width: 100%;
  height: 100%;
}
text {
  fill: #fff;
  font-family: var(--display);
  font-weight: 800;
}
</style>
