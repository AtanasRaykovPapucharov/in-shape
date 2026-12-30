<template>
  <article class="tip">
    <h3>{{ $t(`scrolls[${n - 1}].title`) }}</h3>
    <p>{{ $t(`scrolls[${n - 1}].text`) }}</p>
    <a v-if="src" :href="src.url" target="_blank" rel="noopener">{{ $t('common.source') }}</a>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { SOURCES } from '@/data/sources'

const props = defineProps({ n: { type: Number, required: true } })
const { t, te } = useI18n()
const src = computed(() => {
  const key = `scrolls[${props.n - 1}].src`
  return te(key) ? SOURCES.find((s) => s.id === t(key)) : null
})
</script>

<style scoped>
.tip {
  display: grid;
  gap: 8px;
  padding: 18px 20px;
  border-radius: 14px;
  background: var(--wash);
}
a {
  color: inherit;
  font-weight: 700;
  justify-self: start;
  padding-block: 6px;
}
</style>
