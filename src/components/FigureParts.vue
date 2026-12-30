<template>
  <path
    v-for="(p, i) in parts"
    :key="i"
    :d="p.d"
    :fill="p.w ? 'none' : colors[p.c]"
    :stroke="p.w ? colors[p.c] : 'none'"
    :stroke-width="p.w || 0"
    stroke-linecap="round"
  />
</template>

<script setup>
import { computed } from 'vue'
import { useFigureColors, useSkin } from '@/composables/useSkin'
import { useGame } from '@/stores/game'

/** The figure without its own <svg>, to place inside a larger drawing. */
const props = defineProps({
  pose: { type: Object, required: true },
  time: { type: Number, default: 0.6 },
})
const game = useGame()
const { skin } = useSkin()
const colors = useFigureColors()
const parts = computed(
  () =>
    skin.value.draw(props.pose, { breath: 0.3, time: props.time, hair: game.profile.hair }).parts,
)
</script>
