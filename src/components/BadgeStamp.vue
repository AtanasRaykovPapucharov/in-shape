<template>
  <!-- badges look like the rubber stamps hikers collect in their booklets -->
  <figure class="badge" :class="{ earned }">
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="46" fill="none" stroke="currentColor" stroke-width="3" />
      <circle r="39" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 4" />
      <path v-if="art.d" :d="art.d" fill="currentColor" fill-rule="evenodd" />
      <text v-else y="14" text-anchor="middle">{{ art.text }}</text>
    </svg>
    <figcaption>
      <strong>{{ text[0] }}</strong>
      <span class="sub">{{ text[1] }}</span>
    </figcaption>
  </figure>
</template>

<script setup>
import { computed } from 'vue'
import { useLabels } from '@/composables/useLabels'
import { FOUR } from './stars'

const props = defineProps({
  id: { type: String, required: true },
  earned: { type: Boolean, default: false },
})
const { badge } = useLabels()
const text = computed(() => badge(props.id))

const peak = 'M-32 22L-4 -24L8 -4L14 -12L34 22ZM-4 -24L-14 -8L-7 -11L-2 -5L3 -12Z'
const moon = 'M10 -26A27 27 0 1 0 24 14A22 22 0 0 1 10 -26Z'
const rays = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4
  const p = (r, d) => `${(r * Math.cos(a + d)).toFixed(1)} ${(r * Math.sin(a + d)).toFixed(1)}`
  return `M${p(20, -0.14)}L${p(31, 0)}L${p(20, 0.14)}Z`
}).join('')
const sun = `M-15 0A15 15 0 1 0 15 0A15 15 0 1 0 -15 0Z${rays}`
const beads = Array.from({ length: 14 }, (_, i) => {
  const a = (i * Math.PI) / 7
  const [x, y] = [27 * Math.sin(a), 27 * Math.cos(a)].map((v) => +v.toFixed(1))
  const r = i ? 4.6 : 7
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
}).join('')
const lotus =
  'M0 -28Q15 -8 0 18Q-15 -8 0 -28ZM-15 -17Q-19 6 -4 20Q-26 14 -15 -17ZM15 -17Q19 6 4 20Q26 14 15 -17ZM-33 -3Q-23 18 -6 24Q-29 26 -33 -3ZM33 -3Q23 18 6 24Q29 26 33 -3Z'
const ART = {
  kriyas: { d: lotus },
  mala: { d: beads },
  first: { text: '1' },
  streak3: { text: '3' },
  streak7: { text: '7' },
  streak21: { text: '21' },
  foe1: { text: '8' },
  foe2: { text: '16' },
  foe3: { text: '24' },
  foe4: { text: '32' },
  foe5: { d: peak },
  early: { d: sun },
  night: { d: moon },
  breath: { text: '60′' },
  sun: { text: '108' },
  quests: { text: '30' },
  tests: { d: 'M-28 20V4H-14V20ZM-7 20V-8H7V20ZM14 20V-22H28V20Z' },
  hours: { d: FOUR },
  mindTest: { text: '?!' },
  allAreas: { d: 'M0 -30L28 -9L18 24H-18L-28 -9ZM0 -15L-14 -5L-9 12H9L14 -5Z' },
}
const art = computed(() => ART[props.id])
</script>

<style lang="scss" scoped>
.badge {
  margin: 0;
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 6px;
  text-align: center;
  color: var(--sub);
  svg {
    width: 86px;
    opacity: 0.45;
  }
  text {
    font-family: var(--display);
    font-weight: 800;
    font-size: 40px;
    fill: currentColor;
  }
  figcaption {
    display: grid;
    line-height: 1.25;
    font-size: 15px;
  }
  .sub {
    font-size: 14px;
  }
}
.earned {
  strong {
    color: var(--ink);
  }
  svg {
    opacity: 1;
    color: var(--mark);
    transform: rotate(-7deg);
  }
  &:nth-child(even) svg {
    transform: rotate(5deg);
  }
}
</style>
