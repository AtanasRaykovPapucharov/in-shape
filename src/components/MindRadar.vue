<template>
  <svg viewBox="-150 -132 300 262" class="radar" role="img" :aria-label="label">
    <polygon v-for="k in [1, 0.66, 0.33]" :key="k" :points="ring(k)" class="net" />
    <line v-for="(a, i) in ids" :key="a" :x2="at(i, 1)[0]" :y2="at(i, 1)[1]" class="net" />
    <polygon v-if="before" :points="shape(before)" class="before" />
    <polygon :points="shape(areas)" class="now" />
    <circle
      v-for="(a, i) in ids"
      :key="`c${a}`"
      :cx="spot(areas, i)[0]"
      :cy="spot(areas, i)[1]"
      r="4.5"
    />
    <text v-for="(a, i) in ids" :key="`t${a}`" :x="at(i, 1.2)[0]" :y="at(i, 1.2)[1]">
      <tspan>{{ $t(`mind.areas.${a}.name`) }}</tspan>
      <tspan :x="at(i, 1.2)[0]" dy="17" class="num">{{ areas[a] }}</tspan>
    </text>
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { AREAS } from '@/mind/games'

/** Results by area, 0 to 100; `before` draws the previous test behind them. */
const props = defineProps({
  areas: { type: Object, required: true },
  before: { type: Object, default: null },
})
const { t } = useI18n()
const ids = Object.keys(AREAS)
const at = (i, k) => {
  const a = (i / ids.length) * 2 * Math.PI - Math.PI / 2
  return [96 * k * Math.cos(a), 96 * k * Math.sin(a)].map((v) => Number(v.toFixed(1)))
}
const spot = (areas, i) => at(i, Math.max(0.05, (areas[ids[i]] ?? 0) / 100))
const ring = (k) => ids.map((_, i) => at(i, k).join()).join(' ')
const shape = (areas) => ids.map((_, i) => spot(areas, i).join()).join(' ')
const label = computed(() =>
  ids.map((a) => `${t(`mind.areas.${a}.name`)}: ${props.areas[a]}`).join(', '),
)
</script>

<style scoped>
.radar {
  display: block;
  width: 100%;
  max-width: 420px;
  margin-inline: auto;
  overflow: visible;
}
.net {
  fill: none;
  stroke: var(--line);
  stroke-width: 1.5;
}
.now {
  fill: var(--accent);
  fill-opacity: 0.35;
  stroke: var(--mark);
  stroke-width: 3;
  stroke-linejoin: round;
}
.before {
  fill: none;
  stroke: var(--sub);
  stroke-width: 2;
  stroke-dasharray: 4 5;
}
circle {
  fill: var(--mark);
}
text {
  fill: var(--ink);
  font-size: 14px;
  font-weight: 700;
  text-anchor: middle;
}
.num {
  fill: var(--sub);
}
</style>
