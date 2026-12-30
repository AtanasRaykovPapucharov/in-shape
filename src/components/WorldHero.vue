<template>
  <section class="world" :class="id">
    <div class="photo" aria-hidden="true">
      <img v-if="id !== 'mind'" :src="worldUrl(id)" alt="" :class="{ pan: id !== 'sleep' }" />
      <img v-else :src="worldUrl(id)" alt="" class="turn" />
      <i v-if="id === 'body'" class="torch" />
    </div>
    <div class="art" aria-hidden="true"><slot /></div>
    <router-link to="/" class="corner" :aria-label="$t('nav.home')"
      ><q-icon :name="iBack" size="26px"
    /></router-link>
    <router-link to="/me" class="corner me" :aria-label="$t('nav.me')"
      ><q-icon :name="iMe" size="26px"
    /></router-link>
    <div class="words">
      <h1>{{ $t(`pillars.${id}`) }}</h1>
      <p>{{ $t(`world.${id}`) }}</p>
      <slot name="action" />
    </div>
  </section>
</template>

<script setup>
import { worldUrl } from '@/data/worlds'
import { iBack, iMe } from '@/icons'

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
    background: linear-gradient(transparent, var(--bg) 88%);
  }
  &.mind {
    background: radial-gradient(circle at 50% 36%, #2b2f86, var(--bg) 70%);
  }
}
.photo {
  position: absolute;
  z-index: -3;
  inset: 0;
  overflow: hidden;
  img {
    position: absolute;
    display: block;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 0;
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
    left: 50%;
    top: 36%;
    translate: -50% -50%;
    opacity: 0.42;
    animation: turn 180s linear infinite;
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
  z-index: -2;
  inset: 0 0 34%;
}
.words {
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
.corner {
  position: absolute;
  z-index: 2;
  top: calc(10px + env(safe-area-inset-top));
  left: 12px;
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: rgb(0 0 0 / 0.38);
  &.me {
    left: auto;
    right: 12px;
  }
}
@media (max-height: 640px) {
  h1 {
    font-size: 84px;
  }
}
</style>
