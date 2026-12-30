<template>
  <!-- a blurred preview and a turning ring until the real picture is here, then a soft change -->
  <span class="pic" :class="state">
    <img v-if="preview" :src="preview" alt="" class="preview" aria-hidden="true" />
    <img
      ref="img"
      :src="src"
      alt=""
      class="real"
      :loading="lazy ? 'lazy' : 'eager'"
      :fetchpriority="lazy ? 'auto' : 'high'"
      decoding="async"
      draggable="false"
      @load="state = 'ready'"
      @error="state = 'failed'"
    />
    <i v-if="state === 'wait'" class="ring" aria-hidden="true" />
  </span>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'

const props = defineProps({
  src: { type: String, required: true },
  /** A tiny blurred version from src/data/previews.js. */
  preview: { type: String, default: '' },
  lazy: { type: Boolean, default: false },
})
const img = ref(null)
const state = ref('wait') // wait | ready | failed

const look = () => {
  if (img.value?.complete && img.value.naturalWidth) state.value = 'ready'
}
onMounted(look)
watch(
  () => props.src,
  () => {
    state.value = 'wait'
    look()
  },
  { flush: 'post' },
)
defineExpose({ img })
</script>

<style lang="scss" scoped>
.pic {
  position: relative;
  display: block;
  overflow: hidden;
}
img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: inherit;
  object-position: inherit;
}
.preview {
  position: absolute;
  inset: 0;
  transform: scale(1.06);
}
.real {
  position: relative;
  opacity: 0;
  transition: opacity 0.45s;
  .ready > & {
    opacity: 1;
  }
}
.failed > .real {
  visibility: hidden;
}
.ring {
  position: absolute;
  left: 50%;
  top: 50%;
  width: min(44px, 40%);
  aspect-ratio: 1;
  translate: -50% -50%;
  border: 4px solid rgb(255 255 255 / 0.28);
  border-top-color: #fff;
  border-radius: 50%;
  // fast connections never see it
  animation:
    show 0.2s 0.25s both,
    turn 0.9s linear infinite;
}
@keyframes show {
  from {
    opacity: 0;
  }
}
@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
</style>
