<template>
  <!-- a meditating constellation -->
  <svg
    viewBox="-200 -190 400 330"
    preserveAspectRatio="xMidYMid slice"
    class="star"
    :style="{ '--star': color }"
  >
    <g transform="translate(0 62)">
      <polyline
        v-for="(l, i) in bones"
        :key="i"
        :points="l.map((p) => `${p[0]},${-p[1]}`).join(' ')"
        class="bone"
      />
      <circle
        v-for="(p, i) in joints"
        :key="`s${i}`"
        :cx="p[0]"
        :cy="-p[1]"
        :r="2.6 + 1.1 * Math.sin(time * 1.6 + i * 1.9)"
        class="dot"
      />
      <circle :cx="j.head[0]" :cy="-j.head[1]" r="14" class="halo" />
    </g>
  </svg>
</template>

<script setup>
import P from '@/figure/poses'
import { solve } from '@/figure/skeleton'
import { useClock } from '@/composables/useClock'

const time = useClock(4, { on: false })
const props = defineProps({
  pose: { type: Object, default: () => P.meditate },
  color: { type: String, default: '#fff' },
})
const src = solve(props.pose)
const low = src.head[1] < 60 && props.pose !== P.meditate
const size = src.head[1] > 100 ? 1.15 : low ? 1 : 1.5
const scale = (p) => [p[0] * size, p[1] * size - (src.head[1] > 100 ? 30 : low ? 20 : 0)]
const j = { head: scale(src.head) }
const bones = [
  [src.pelvis, src.mid, src.chest, src.head],
  [src.chest, ...src.armN],
  [src.chest, ...src.armF],
  src.legN,
  src.legF,
].map((l) => l.map(scale))
const joints = bones.flat()
</script>

<style scoped>
.star {
  width: 100%;
  height: 100%;
}
.bone {
  fill: none;
  stroke: var(--star);
  stroke-opacity: 0.75;
  stroke-width: 1.6;
}
.dot {
  fill: var(--star);
}
.halo {
  fill: none;
  stroke: #ffe3a3;
  stroke-width: 2;
}
</style>
