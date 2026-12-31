<template>
  <View3D :options="options" :live="alive || play !== null" :turn="turn" :label="label">
    <FlatFigure
      :pose="shape"
      :breath="breath"
      :time="time"
      :fit="fit || play !== null"
      :look="look"
    />
  </View3D>
</template>

<script setup>
import { computed } from 'vue'
import FlatFigure from './FlatFigure.vue'
import View3D from './View3D.vue'
import { useLook3d } from '@/composables/use3d'

/** The player in 3D. A flat drawing of the same pose waits underneath, or stays without WebGL. */
const props = defineProps({
  pose: { type: Object, default: null },
  breath: { type: Number, default: 0.3 },
  /** The little fire below the navel, 0..1. */
  glow: { type: Number, default: 0 },
  time: { type: Number, default: 0.6 },
  fit: { type: Boolean, default: false },
  label: { type: String, default: '' },
  /** Breathes on its own clock. */
  alive: { type: Boolean, default: false },
  /** (seconds) => ({ pose, breath }): plays a movement. */
  play: { type: Function, default: null },
  /** `pose` and `breath` are changed from outside many times a second. */
  driven: { type: Boolean, default: false },
  /** Overrides parts of the player's look: { skin, outfit, accent, tone, hair, body }. */
  look: { type: Object, default: null },
  /** Can be rotated once unlocked. */
  turn: { type: Boolean, default: false },
  mat: { type: Boolean, default: false },
  matColor: { type: String, default: undefined },
  sway: { type: Number, default: 0 },
  /** 'bust': head and shoulders. */
  focus: { type: String, default: '' },
  angle: { type: Array, default: undefined },
  pad: { type: Number, default: undefined },
  shift: { type: Number, default: undefined },
})
const dressed = useLook3d(() => props.look)
const shape = computed(() => (props.play ? props.play(0).pose : props.pose))
const source = (t) => {
  if (props.play) return props.play(t)
  if (props.alive && !props.driven)
    return { pose: props.pose, breath: 0.5 + 0.45 * Math.sin(t * 1.3), glow: props.glow }
  return { pose: props.pose, breath: props.breath, glow: props.glow }
}
// a still picture is drawn again when its pose changes, a live one reads it by itself
const still = computed(() => (props.alive || props.play ? '' : (props.pose?.id ?? '')))
const options = computed(() => ({
  kind: 'person',
  look: dressed.value,
  source,
  still: still.value,
  mat: props.mat,
  matColor: props.matColor,
  sway: props.sway,
  focus: props.focus,
  angle: props.angle,
  pad: props.pad,
  shift: props.shift,
}))
</script>
