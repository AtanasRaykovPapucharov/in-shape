<template>
  <View3D
    v-if="settings.mudras3d"
    :options="options"
    :live="live"
    :turn="turn"
    row
    @free="$emit('free', $event)"
  >
    <template #default="{ failed }"><FlatHand :id="id" :class="{ ink: !failed }" /></template>
  </View3D>
  <FlatHand v-else :id="id" />
</template>

<script setup>
import { computed } from 'vue'
import FlatHand from './FlatHand.vue'
import View3D from './View3D.vue'
import { useLook3d } from '@/composables/use3d'
import { useSettings } from '@/stores/settings'

/** One of the 24 hands: the drawing, or in 3D in the skin colour of the player. */
const props = defineProps({
  id: { type: String, required: true },
  live: { type: Boolean, default: false },
  turn: { type: Boolean, default: false },
  sway: { type: Number, default: 7 },
})
defineEmits(['free'])
const settings = useSettings()
const look = useLook3d()
const options = computed(() => ({
  kind: 'hand',
  hand: props.id,
  look: { tone: look.value.tone },
  sway: props.sway,
  pad: 0.94,
}))
</script>
