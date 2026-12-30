<template>
  <!-- a typical night, drawn as a landscape: deep valleys first, long dreams near dawn -->
  <figure class="cycles">
    <svg viewBox="0 0 400 190" role="img" :aria-label="$t('sleep.howText')">
      <defs>
        <linearGradient id="dusk" x1="0" x2="1">
          <stop offset="0" stop-color="#18235A" />
          <stop offset="0.75" stop-color="#3C4C8E" />
          <stop offset="1" stop-color="#F0967F" />
        </linearGradient>
      </defs>
      <rect width="400" height="190" rx="18" fill="url(#dusk)" />
      <g class="guides"><path v-for="s in STAGES" :key="s[0]" :d="`M0 ${s[1]}H400`" /></g>
      <path :d="`${curve}L400 190H0Z`" class="fill" />
      <path :d="curve" class="curve" />
      <path v-for="(r, i) in REM" :key="i" :d="`M${r[0]} 62H${r[1]}`" class="rem" />
      <text v-for="s in STAGES" :key="`t${s[0]}`" x="12" :y="s[1] - 5">
        {{ $t(`sleep.stages.${s[0]}`) }}
      </text>
    </svg>
  </figure>
</template>

<script setup>
const STAGES = [
  ['wake', 30],
  ['rem', 62],
  ['light', 104],
  ['deep', 160],
]
// x positions where each of the five dream phases starts and ends: they get longer
const REM = [
  [92, 98],
  [158, 170],
  [226, 246],
  [296, 324],
  [362, 398],
]
/** Lowest point between dream phases: deep at first, then only light sleep. */
const VALLEYS = [160, 158, 132, 106, 104]
const curve = (() => {
  let d = 'M0 30'
  let x = 0
  let y = 30
  REM.forEach(([a, b], i) => {
    const m = (x + a) / 2
    const v = VALLEYS[i]
    const w = (a - x) * 0.22
    d += `C${x + w} ${y} ${m - w * 1.6} ${v} ${m} ${v}C${m + w * 1.6} ${v} ${a - w} 62 ${a} 62L${b} 62`
    x = b
    y = 62
  })
  return `${d}L400 34`
})()
</script>

<style scoped>
.cycles {
  margin: 0;
}
svg {
  display: block;
  width: 100%;
}
.guides {
  stroke: #fff;
  stroke-opacity: 0.16;
  stroke-width: 1;
}
.fill {
  fill: #0b1030;
  fill-opacity: 0.45;
}
.curve {
  fill: none;
  stroke: #cdd5fa;
  stroke-width: 3;
  stroke-linejoin: round;
}
.rem {
  stroke: #ffc93c;
  stroke-width: 7;
  stroke-linecap: round;
}
text {
  fill: #fff;
  font-size: 13px;
  font-weight: 700;
}
</style>
