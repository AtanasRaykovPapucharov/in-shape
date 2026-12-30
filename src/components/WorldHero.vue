<template>
  <section class="world" :class="id">
    <div v-if="id === 'mind'" class="drawing" aria-hidden="true">
      <AppPicture :src="worldUrl(id)" class="shot" />
    </div>
    <div class="art"><slot /></div>
    <div class="words">
      <h1>{{ $t(`pillars.${id}`) }}</h1>
      <p>{{ $t(`world.${id}`) }}</p>
      <slot name="action" />
    </div>
  </section>
</template>

<script setup>
import AppPicture from './AppPicture.vue'
import { worldUrl } from '@/data/worlds'

/** A full screen: a scene of light in 3D, the name of the world and one thing to do. */
defineProps({ id: { type: String, required: true } })
</script>

<style lang="scss" scoped>
.world {
  position: relative;
  container-type: inline-size;
  height: calc(100svh - var(--nav-h));
  min-height: 520px;
  max-height: 1100px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 0 20px 26px;
  color: #fff;
  overflow: hidden;
  isolation: isolate;
  &::after {
    content: '';
    position: absolute;
    z-index: -1;
    inset: 44% 0 0;
    background: linear-gradient(transparent, var(--shade) 88%);
  }
  // the light of the scene falls on the air around it
  background: radial-gradient(circle at 50% 36%, var(--glow), var(--shade) 70%);
  &.mind {
    background: radial-gradient(circle at 50% 36%, var(--deep-2), var(--shade) 70%);
  }
}
.drawing {
  position: absolute;
  z-index: -3;
  inset: 0;
  overflow: hidden;
  .shot {
    position: absolute;
    left: 50%;
    top: 36%;
    width: min(150cqw, 96%);
    width: min(150cqw, 92svh);
    aspect-ratio: 1;
    translate: -50% -50%;
    opacity: 0.42;
    animation: turn 180s linear infinite;
  }
  .shot :deep(.ring) {
    width: 52%;
    border-width: 3px;
  }
}
@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
.art {
  position: absolute;
  z-index: 0;
  inset: 0 0 34%;
}
.words {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 680px;
  margin-inline: auto;
  :deep(.btn) {
    width: min(100%, 440px);
    min-height: 60px;
    margin-top: 20px;
    font-size: 20px;
  }
}
h1 {
  font-size: clamp(96px, 31vw, 180px);
  line-height: 0.8;
  margin-inline-start: -0.03em;
}
p {
  margin-top: 16px;
  max-width: 34ch;
  font-size: 19px;
  line-height: 1.4;
}
@media (max-height: 640px) {
  h1 {
    font-size: 84px;
  }
}
</style>
