<template>
  <div class="dream">
    <AppPicture :src="worldUrl('moon')" class="moon" />
    <div class="rest">
      <View3D :options="sleeper" live class="bed"
        ><svg viewBox="-150 -90 300 130"><FigureParts :pose="P.savasana" /></svg
      ></View3D>
      <!-- moved by the graphics card alone, so it never stutters -->
      <b v-for="i in 3" :key="i" class="z" :style="{ animationDelay: `${(i - 4) * 2}s` }">z</b>
    </div>
  </div>
</template>

<script setup>
import AppPicture from './AppPicture.vue'
import { computed } from 'vue'
import FigureParts from './FigureParts.vue'
import View3D from './View3D.vue'
import { useLook3d } from '@/composables/use3d'
import P from '@/figure/poses'
import { worldUrl } from '@/data/worlds'

const look = useLook3d()
const sleeper = computed(() => ({
  kind: 'person',
  look: look.value,
  source: (t) => ({ pose: { id: 'asleep' }, breath: 0.5 + 0.5 * Math.sin(t * 0.9) }),
  bed: true,
  mat: false,
  pad: 1.02,
}))
</script>

<style scoped>
.dream {
  position: absolute;
  inset: 0;
}
.moon {
  position: absolute;
  left: 50%;
  top: 14%;
  width: min(46cqw, 26svh);
  aspect-ratio: 1;
  translate: -50% 0;
  overflow: visible;
  filter: drop-shadow(0 0 34px rgb(255 214 140 / 0.5));
}
.rest {
  position: absolute;
  left: 50%;
  bottom: 2%;
  width: min(92cqw, 520px);
  translate: -50% 0;
  animation: float 8s ease-in-out infinite alternate;
}
svg {
  display: block;
  width: 100%;
}
.bed {
  height: auto;
  aspect-ratio: 1.9;
}
.z {
  position: absolute;
  left: 21%;
  bottom: 48%;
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
@keyframes float {
  from {
    transform: translateY(6px);
  }
  to {
    transform: translateY(-6px);
  }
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
  .rest,
  .z {
    animation: none;
  }
  .z:nth-of-type(2) {
    opacity: 0.8;
    transform: translate(-6px, -20px) scale(0.6);
  }
}
</style>
