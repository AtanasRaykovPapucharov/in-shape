<template>
  <!-- a meditating constellation: thousands of stars on the body of the player -->
  <View3D :options="options" live turn class="stars"><FlatStars /></View3D>
</template>

<script setup>
import { computed } from 'vue'
import FlatStars from './FlatStars.vue'
import View3D from './View3D.vue'
import { useLook3d } from '@/composables/use3d'

const look = useLook3d()
const options = computed(() => ({
  kind: 'stars',
  look: { ...look.value, ninja: false },
  pad: 1.16,
}))
</script>
