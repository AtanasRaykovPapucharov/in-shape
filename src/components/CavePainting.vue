<template>
  <svg viewBox="0 0 400 330" preserveAspectRatio="xMidYMid slice" class="cave">
    <defs>
      <filter id="rough" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="5" />
      </filter>
    </defs>
    <g filter="url(#rough)" class="ink">
      <g transform="translate(296 84)">
        <circle r="17" />
        <path v-for="a in 12" :key="a" :transform="`rotate(${a * 30})`" d="M-2 -24L0 -40L2 -24Z" />
      </g>
      <g v-for="(d, i) in dancers" :key="i" :transform="`translate(${d.x} ${d.y}) scale(${d.s})`">
        <path v-for="(p, k) in cavePaths(d.pose)" :key="k" :d="p" />
      </g>
      <!-- a deer, because every cave has one -->
      <path
        transform="translate(30 -6)"
        d="M56 116q16-10 42-5l12-12 3 2-4 12 11 3-2 5-14 1-7 9 3 24h-4l-8-22-22-1-8 23h-4l3-27-9-6zM111 100l4-16 2 7 6-6-4 13 7-3-9 8z"
      />
    </g>
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import P from '@/figure/poses'
import { mix } from '@/figure/skeleton'
import { ease } from '@/figure/animate'
import { cavePaths } from '@/figure/cave'
import { useClock } from '@/composables/useClock'

const time = useClock(0, { fps: 8 })
/** Redrawn a few times a second, like stop motion by firelight. */
const beat = computed(() => Math.floor(time.value * 7) / 7)
const CAST = [
  { x: 98, y: 272, s: 0.62, dance: ['warrior', 'armsUpFront', 'warrior2', 'armsUpFront'] },
  { x: 172, y: 232, s: 0.7, dance: ['armsUpFront', 'sideBend', 'armsUpFront', 'sideBend2'] },
  { x: 246, y: 282, s: 0.6, dance: ['crescent', 'squat', 'squatUp', 'squat'] },
  { x: 314, y: 244, s: 0.62, dance: ['tree', 'triangle', 'tree2', 'triangle2'] },
]
const dancers = computed(() =>
  CAST.map((c, i) => {
    const t = beat.value / 1.9 + i * 0.37
    const n = Math.floor(t)
    const a = P[c.dance[n % 4]]
    const b = P[c.dance[(n + 1) % 4]]
    return { ...c, pose: mix(a, b, ease((t - n) * 1.7)) }
  }),
)
</script>

<style scoped>
.cave {
  width: 100%;
  height: 100%;
}
.ink {
  fill: #2b140a;
  fill-opacity: 0.86;
}
</style>
