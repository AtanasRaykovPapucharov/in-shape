<template>
  <div class="show">
    <BreathFlower :level="level" class="flower" />
    <HeroFigure
      :pose="pose"
      :breath="level"
      :time="time"
      alive
      driven
      turn
      :sway="10"
      :pad="1.3"
      :shift="-0.02"
      class="figure"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import BreathFlower from './BreathFlower.vue'
import HeroFigure from './HeroFigure.vue'
import { useClock } from '@/composables/useClock'
import { breathAt, poseAt } from '@/figure/animate'

/** `step` is a breathing step; the scene keeps breathing in its rhythm. */
const props = defineProps({ step: { type: Object, required: true } })
const time = useClock(1.5)
const level = computed(() => breathAt(props.step.phases, time.value).level)
const pose = computed(() => poseAt(props.step, time.value).pose)
</script>

<style scoped>
.show {
  position: absolute;
  inset: 40px 0 0;
  display: grid;
  place-items: center;
}
.flower {
  position: absolute;
  height: min(100%, 100vw);
  width: auto;
  aspect-ratio: 1;
}
.figure {
  position: absolute;
  inset: 6% 0 2%;
  height: auto;
}
</style>
