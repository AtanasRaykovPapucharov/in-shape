<template>
  <!-- the five guardians: everyday habits that keep us on the sofa -->
  <View3D
    :options="options"
    :turn="turn"
    :live="live || turn"
    :label="label"
    :class="{ hit, beaten }"
  >
    <FlatFoe :n="n" :beaten="beaten" />
  </View3D>
</template>

<script setup>
import { computed } from 'vue'
import FlatFoe from './FlatFoe.vue'
import View3D from './View3D.vue'

const props = defineProps({
  n: { type: Number, required: true },
  hit: { type: Boolean, default: false },
  beaten: { type: Boolean, default: false },
  label: { type: String, default: '' },
  live: { type: Boolean, default: false },
  turn: { type: Boolean, default: false },
})
const options = computed(() => ({ kind: 'foe', foe: props.n, beaten: props.beaten, sway: 10 }))
</script>

<style scoped>
.beaten {
  filter: saturate(0.75);
}
.hit {
  animation: hit 0.5s;
}
@keyframes hit {
  25% {
    transform: translateX(8px) rotate(7deg);
  }
  60% {
    transform: translateX(-4px) rotate(-3deg);
  }
}
</style>
