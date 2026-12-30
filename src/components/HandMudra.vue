<template>
  <AppPicture :src="mudraUrl(id)" class="hand" lazy />
</template>

<script setup>
import AppPicture from './AppPicture.vue'
import { mudraUrl } from '@/data/worlds'

/** White ink on a clear background: always place it on something dark. */
defineProps({ id: { type: String, required: true } })
</script>

<style scoped>
.hand {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
