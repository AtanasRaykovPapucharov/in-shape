<template>
  <q-layout view="hhh lpr fff" class="plain" :class="route.meta.world && `w-${route.meta.world}`">
    <q-page-container>
      <!-- another game or exercise starts afresh --><router-view :key="route.path" />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()
</script>
