<template>
  <!-- the name and the way to the profile stay on screen while the page moves -->
  <header class="app-head" :class="{ solid: solid || scrolled }">
    <!-- обратно към Game Book Hub (блокът „Apps“; на телефон – само кръглият знак) -->
    <gbh-hub-link to="apps" class="hub"></gbh-hub-link>
    <router-link to="/" class="name"><AppLogo /></router-link>
    <router-link to="/me" class="me" :aria-label="$t('nav.me')">
      <img v-if="face" :src="face" alt="" />
      <View3D v-else :key="key" :options="options" calm @shown="keep">
        <template #default="{ failed }">
          <FlatFigure v-if="failed" :pose="P.standFront" fit /><q-icon
            v-else
            :name="iBody"
            size="34px"
          />
        </template>
      </View3D>
    </router-link>
  </header>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppLogo from './AppLogo.vue'
import FlatFigure from './FlatFigure.vue'
import View3D from './View3D.vue'
import P from '@/figure/poses'
import { useLook3d } from '@/composables/use3d'
import { storage } from '@/core/storage'
import { iBody } from '@/icons'

/** `solid`: for pages without a picture under the header. */
defineProps({ solid: Boolean })

/** The portrait is drawn once for every look and kept, so the first screen needs no 3D for it. */
const KEY = 'forma.face.v2'
const look3d = useLook3d()
const options = computed(() => ({
  kind: 'person',
  look: look3d.value,
  source: () => ({ pose: P.standFront, breath: 0.3 }),
  focus: 'bust',
  angle: [14, 4],
  mat: false,
  pad: 1.12,
}))
const key = computed(() => JSON.stringify(look3d.value))
const kept = ref(storage.get(KEY))
const face = computed(() => (kept.value?.key === key.value ? kept.value.url : ''))
function keep(canvas) {
  // the picture is copied into the canvas right after this call
  setTimeout(() => {
    try {
      kept.value = { key: key.value, url: canvas.toDataURL('image/webp', 0.9) }
      storage.set(KEY, kept.value)
    } catch {
      // drawn again next time
    }
  }, 60)
}

const scrolled = ref(false)
const look = () => (scrolled.value = window.scrollY > 24)
onMounted(() => {
  look()
  window.addEventListener('scroll', look, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', look))
</script>

<style lang="scss" scoped>
.app-head {
  position: fixed;
  z-index: 40;
  inset: 0 0 auto;
  height: var(--head-h);
  padding: env(safe-area-inset-top) 16px 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #fff;
  pointer-events: none;
  /* the veil fades in on its own layer, so the logo never blurs */
  &::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: 0;
    background: color-mix(in srgb, var(--bg) 92%, transparent);
    backdrop-filter: blur(14px);
    opacity: 0;
    transition: opacity 0.25s;
  }
  &.solid {
    color: var(--ink);
    &::before {
      opacity: 1;
    }
  }
  a {
    pointer-events: auto;
  }
}
.name {
  height: min(10.4vw, 44px);
  color: inherit;
  transition: color 0.25s;
}
/* dark letters on the bright morning sky, white ones at night */
.skin-classic.body--light .w-home .app-head:not(.solid) .name {
  color: #33200a;
  --accent: #d9432f;
}
.me {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #fff;
  overflow: hidden;
  display: grid;
  place-items: center;
  color: #7b8a92;
  // a plain sign until the portrait is drawn
  :deep(.wait:not(.failed)) {
    filter: none;
    opacity: 0.8;
    animation: none;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
  }
  box-shadow: 0 2px 10px rgb(0 0 0 / 0.22);
  &.router-link-active {
    box-shadow: 0 0 0 3px var(--accent);
  }
}
@media (min-width: 960px) {
  /* the side menu already carries the name */
  .app-head {
    left: auto;
    height: 76px;
    &::before {
      display: none;
    }
  }
  .name {
    display: none;
  }
}
</style>
