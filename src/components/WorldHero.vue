<template>
  <section class="world" :class="id">
    <div class="photo" aria-hidden="true">
      <AppPicture
        :src="worldUrl(id)"
        :preview="previewOf(id)"
        class="shot"
        :class="{ pan: ['body', 'spirit'].includes(id), turn: id === 'mind' }"
      />
      <i v-if="id === 'body'" class="torch" />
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
import { previewOf, worldUrl } from '@/data/worlds'

/** A full screen: the picture, the name of the world and one thing to do. */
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
  &.mind {
    background: radial-gradient(circle at 50% 36%, var(--deep-2), var(--shade) 70%);
  }
}
.photo {
  position: absolute;
  z-index: -3;
  inset: 0;
  overflow: hidden;
  .shot {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 0;
  }
  // the waiting ring keeps clear of the figure
  .shot :deep(.ring) {
    top: calc(var(--head-h) + 14px);
    width: 28px;
    border-width: 3px;
  }
  // the camera slides along the picture and back
  .pan {
    width: auto;
    min-width: 100%;
    max-width: none;
    aspect-ratio: 1.5;
    animation: pan 80s ease-in-out infinite alternate;
  }
  .turn {
    width: min(150cqw, 96%);
    width: min(150cqw, 92svh);
    height: auto;
    aspect-ratio: 1;
    left: 50%;
    top: 36%;
    translate: -50% -50%;
    opacity: 0.42;
    animation: turn 180s linear infinite;
    :deep(.ring) {
      top: 50%;
      width: 52%;
    }
  }
}
@keyframes pan {
  from {
    transform: translateX(-12%);
  }
  to {
    transform: translateX(calc(100cqw - 100%));
  }
}
@media (min-width: 760px) {
  .photo .pan {
    animation: none;
    width: 100%;
  }
}
@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
// firelight wandering over the rock
.torch {
  position: absolute;
  inset: -60%;
  background: radial-gradient(
    circle,
    rgb(255 170 80 / 0.2) 0,
    rgb(40 16 0 / 0.1) 14%,
    rgb(16 6 0 / 0.72) 34%
  );
  animation:
    wander 17s ease-in-out infinite alternate,
    flicker 1.7s steps(5) infinite;
}
@keyframes wander {
  0% {
    transform: translate(-9%, -9%);
  }
  50% {
    transform: translate(8%, -3%);
  }
  100% {
    transform: translate(-4%, 3%);
  }
}
@keyframes flicker {
  30% {
    opacity: 0.93;
  }
  55% {
    opacity: 1;
  }
  80% {
    opacity: 0.96;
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
