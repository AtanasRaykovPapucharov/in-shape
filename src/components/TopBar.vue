<template>
  <header class="top">
    <q-btn flat round :icon="iBack" :aria-label="$t('common.back')" @click="$emit('back')" />
    <span class="title">{{ title }}</span>
    <slot />
  </header>
</template>

<script setup>
import { iBack } from '@/icons'

defineProps({ title: { type: String, default: '' } })
defineEmits(['back'])
</script>

<style scoped>
.top {
  position: sticky;
  z-index: 20;
  top: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 56px;
  padding: calc(6px + env(safe-area-inset-top)) 12px 6px;
  background: var(--bg);
}
.title {
  flex: 1;
  min-width: 0;
  font-weight: 750;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
