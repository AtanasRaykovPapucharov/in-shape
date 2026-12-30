<template>
  <div class="dream">
    <WorldStars id="sleep" :source="source" :still="P.savasana" />
    <!-- moved by the graphics card alone, so it never stutters -->
    <b v-for="i in 3" :key="i" class="z" :style="{ animationDelay: `${(i - 4) * 2}s` }">z</b>
  </div>
</template>

<script setup>
import WorldStars from './WorldStars.vue'
import P from '@/figure/poses'

const source = (t) => ({ pose: { id: 'asleep' }, breath: 0.5 + 0.5 * Math.sin(t * 0.9) })
</script>

<style scoped>
.dream {
  position: absolute;
  inset: 0;
}
.z {
  position: absolute;
  /* over the head, whatever the shape of the screen */
  left: calc(50% - 0.38 * min(100cqw, 78svh));
  bottom: 44%;
  color: #fff;
  font-family: var(--display);
  font-weight: 800;
  font-size: 44px;
  line-height: 1;
  opacity: 0;
  will-change: transform, translate, opacity;
  animation:
    rise 6s linear infinite,
    sway 1.8s ease-in-out infinite alternate;
}
@keyframes rise {
  0% {
    opacity: 0;
    transform: translateY(0) scale(0.3);
  }
  20% {
    opacity: 0.95;
  }
  70% {
    opacity: 0.85;
  }
  100% {
    opacity: 0;
    transform: translateY(-84px) scale(1);
  }
}
@keyframes sway {
  from {
    translate: 4px 0;
  }
  to {
    translate: -9px 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .z {
    animation: none;
  }
  .z:nth-of-type(2) {
    opacity: 0.8;
    transform: translate(-6px, -20px) scale(0.6);
  }
}
</style>
