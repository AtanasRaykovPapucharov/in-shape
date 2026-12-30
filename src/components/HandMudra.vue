<template>
  <img
    :src="mudraUrl(id)"
    class="hand"
    alt=""
    width="220"
    height="220"
    decoding="async"
    draggable="false"
  />
</template>

<script setup>
import { mudraUrl } from '@/data/worlds'

/** White ink on a clear background: always place it on something dark. */
defineProps({ id: { type: String, required: true } })
</script>

<style scoped>
.hand {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
