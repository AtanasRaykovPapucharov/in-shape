<template>
  <svg viewBox="-50 -50 100 100" aria-hidden="true" class="shuriken" :class="{ spin }">
    <path :d="FOUR" fill="currentColor" fill-rule="evenodd" />
  </svg>
</template>

<script setup>
import { FOUR } from './stars'

defineProps({ spin: { type: Boolean, default: false } })
</script>

<style scoped>
.shuriken {
  display: block;
  width: 100%;
  height: 100%;
}
.spin {
  animation: spin 1.1s cubic-bezier(0.2, 0.8, 0.2, 1);
}
@keyframes spin {
  from {
    transform: rotate(-540deg) scale(0.4);
  }
}
</style>
