<template>
  <div class="dream">
    <img :src="worldUrl('moon')" alt="" class="moon" />
    <svg
      viewBox="-150 -90 300 130"
      class="rest"
      :style="{ transform: `translateY(${6 * Math.sin(time * 0.8)}px)` }"
    >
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
    </svg>
  </div>
</template>

<script setup>
import FigureParts from './FigureParts.vue'
import { useClock } from '@/composables/useClock'
import P from '@/figure/poses'
import { worldUrl } from '@/data/worlds'

const time = useClock(0.6, { fps: 24 })
</script>

<style scoped>
.dream {
  position: absolute;
  inset: 0;
}
.moon {
  position: absolute;
  left: 50%;
  top: 14%;
  width: min(46cqw, 26svh);
  height: auto;
  translate: -50% 0;
  filter: drop-shadow(0 0 34px rgb(255 214 140 / 0.5));
}
.rest {
  position: absolute;
  left: 50%;
  bottom: 2%;
  width: min(92cqw, 520px);
  translate: -50% 0;
}
text {
  fill: #fff;
  font-family: var(--display);
  font-weight: 800;
}
</style>
