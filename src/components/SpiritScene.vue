<template>
  <WorldStars id="spirit" :source="source" />
</template>

<script setup>
import WorldStars from './WorldStars.vue'
import { breathAt, poseAt } from '@/figure/animate'

/** `step` is a breathing step; the light opens and closes in its rhythm. */
const props = defineProps({ step: { type: Object, required: true } })
const source = (t) => ({
  pose: poseAt(props.step, t).pose,
  breath: breathAt(props.step.phases, t).level,
})
</script>
