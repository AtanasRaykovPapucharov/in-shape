<template>
  <!-- the name and the way to the profile stay on screen while the page moves -->
  <header class="app-head" :class="{ solid: solid || scrolled }">
    <router-link to="/" class="name"><AppLogo /></router-link>
    <router-link to="/me" class="me" :aria-label="$t('nav.me')">
      <HeroFigure :pose="P.standFront" fit alive />
    </router-link>
  </header>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AppLogo from './AppLogo.vue'
import HeroFigure from './HeroFigure.vue'
import P from '@/figure/poses'

/** `solid`: for pages without a picture under the header. */
defineProps({ solid: Boolean })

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
  padding: 5px 0 0;
  border-radius: 50%;
  background: #fff;
  overflow: hidden;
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
