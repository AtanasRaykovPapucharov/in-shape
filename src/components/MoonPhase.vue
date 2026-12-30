<template>
  <svg viewBox="-50 -50 100 100" class="moon" aria-hidden="true">
    <circle r="46" class="dark" />
    <path v-if="k > 0" :d="lit" class="lit" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

/** `k` is the lit share, 0 (new moon) to 1 (full moon). */
const props = defineProps({ k: { type: Number, required: true } })
const lit = computed(() => {
  const k = Math.max(0, Math.min(1, props.k))
  if (k >= 0.99) return 'M0 -46A46 46 0 1 1 0 46A46 46 0 1 1 0 -46Z'
  const rx = Math.abs(46 * (1 - 2 * k)).toFixed(1)
  return `M0 -46A46 46 0 0 1 0 46A${rx} 46 0 0 ${k > 0.5 ? 1 : 0} 0 -46Z`
})
</script>

<style scoped>
.moon {
  display: block;
  width: 100%;
}
.dark {
  fill: currentcolor;
  fill-opacity: 0.14;
}
.lit {
  fill: #eeb64a;
}
.body--dark .lit {
  fill: #ffefc4;
}
</style>
