<template>
  <!--
    The word is the picture. Classic: the О in ФОРМА is the sun and the А is the peak.
    Ninja: the О (or the dots of the i in English) is a throwing star.
  -->
  <svg class="logo" :viewBox="mark.box.join(' ')" role="img" :aria-label="$t('app.name')">
    <path :d="mark.d" fill="currentColor" />
    <template v-for="([type, x, y, r, h], i) in mark.marks" :key="i">
      <circle v-if="type === 'sun'" :cx="x" :cy="y" :r="r" class="accent" />
      <g v-else-if="type === 'peak'" :transform="`translate(${x} ${y})`">
        <path :d="`M${-r} 0L0 ${-h}L${r} 0Z`" fill="currentColor" />
        <path :d="snow(r, h)" class="accent" />
      </g>
      <g v-else :transform="`translate(${x} ${y}) scale(${r / 50})`">
        <path :d="type === 'six' ? SIX : FOUR" class="accent" fill-rule="evenodd" />
      </g>
    </template>
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSkin } from '@/composables/useSkin'
import paths from './logo-paths'
import { FOUR, SIX } from './stars'

const props = defineProps({ skin: { type: String, default: '' } })
const { locale } = useI18n()
const { id } = useSkin()
const mark = computed(() => {
  const set = paths[props.skin || id.value]
  return set[locale.value] ?? set.bg
})
/** Snow cap with a jagged lower edge. */
const snow = (r, h) => {
  const p = (k, x) => `${(x * r).toFixed(1)} ${(-h + h * k).toFixed(1)}`
  return `M0 ${-h}L${p(0.4, 0.4)}L${p(0.31, 0.17)}L${p(0.46, 0)}L${p(0.31, -0.17)}L${p(0.4, -0.4)}Z`
}
</script>

<style scoped>
.logo {
  display: block;
  height: 100%;
  overflow: visible;
}
.accent {
  fill: var(--accent);
}
</style>
