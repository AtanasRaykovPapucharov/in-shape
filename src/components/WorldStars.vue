<template>
  <!-- a figure of stars in the light of its world; „mind“ has its own in StarFigure.vue -->
  <View3D :options="options" live :turn="turn" class="stars">
    <FlatStars :pose="still" :color="`rgb(${light[0].map((x) => Math.round(x * 255))})`" />
  </View3D>
</template>

<script setup>
import { computed } from 'vue'
import FlatStars from './FlatStars.vue'
import View3D from './View3D.vue'
import { useLook3d } from '@/composables/use3d'
import { useSkin } from '@/composables/useSkin'
import { resolveZones } from '@/core/palette'
import { useSettings } from '@/stores/settings'
import P from '@/figure/poses'

const props = defineProps({
  /** body | spirit | sleep */
  id: { type: String, required: true },
  /** (seconds) => { pose, breath } */
  source: { type: Function, required: true },
  turn: { type: Boolean, default: true },
  /** Pose of the flat figure, for browsers without 3D. */
  still: { type: Object, default: () => P.meditate },
})
const SPARKS = { body: [1, 0.95, 0.82], spirit: [1, 0.87, 0.6], sleep: [0.8, 0.88, 1] }

const look = useLook3d()
const settings = useSettings()
const { isNinja } = useSkin()
/** The light has the colour of the buttons of this world, so it follows the colours in the settings. */
const light = computed(() => {
  const { a } = resolveZones(settings.colors, isNinja.value)[props.id]
  const rgb = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) / 255)
  return [rgb.map((v) => v * 0.8 + 0.2), SPARKS[props.id]]
})
const options = computed(() => ({
  kind: 'stars',
  world: props.id,
  look: { ...look.value, ninja: false },
  source: props.source,
  light: light.value,
  pad: props.id === 'spirit' ? 1.5 : 1.08,
}))
</script>

<style scoped>
/* drawings that reach the edge of the picture melt away instead of being cut */
.stars :deep(canvas) {
  mask-image: linear-gradient(#000 82%, transparent);
}
</style>
