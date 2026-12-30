<template>
  <q-layout view="hhh lpr fff" class="main" :class="world">
    <AppHeader :solid="!world" />
    <nav class="nav" :aria-label="$t('app.name')">
      <router-link class="brand" to="/"><AppLogo /></router-link>
      <router-link
        v-for="l in links"
        :key="l.to"
        :to="l.to"
        class="link"
        :class="{ on: route.path === l.to, wide: l.wide }"
      >
        <q-icon :name="l.icon" size="26px" />
        <span>{{ $t(`nav.${l.key}`) }}</span>
      </router-link>
    </nav>
    <q-page-container class="page-body">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import AppLogo from '@/components/AppLogo.vue'
import { WORLDS } from '@/data/worlds'
import { iBody, iDojo, iHome, iMind, iMoon, iSettings, iTrail } from '@/icons'

const route = useRoute()
/** The home screen and the four worlds bring their own colours. */
const world = computed(() => {
  const id = route.path.slice(1) || 'home'
  return id === 'home' || WORLDS.includes(id) ? `w-${id}` : ''
})
const links = [
  { to: '/', key: 'home', icon: iHome },
  { to: '/trail', key: 'trail', icon: iTrail },
  { to: '/body', key: 'body', icon: iBody },
  { to: '/spirit', key: 'spirit', icon: iDojo },
  { to: '/mind', key: 'mind', icon: iMind },
  { to: '/sleep', key: 'sleep', icon: iMoon },
  { to: '/settings', key: 'settings', icon: iSettings, wide: true }, // phones reach it from the profile
]
</script>

<style lang="scss">
body {
  --nav-h: calc(64px + env(safe-area-inset-bottom));
  --head-h: calc(66px + env(safe-area-inset-top));
}
.nav {
  position: fixed;
  z-index: 50;
  inset: auto 0 0;
  height: var(--nav-h);
  padding-bottom: env(safe-area-inset-bottom);
  display: flex;
  background: var(--nav);
  border-top: 1px solid var(--line);

  .brand {
    display: none;
  }
  .link.wide {
    display: none;
  }
  .link {
    flex: 1;
    min-width: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 1px;
    color: var(--sub);
    text-decoration: none;
    font-size: 13px;
    font-weight: 650;
    line-height: 1.2;
    outline-offset: -4px;

    .q-icon {
      padding: 2px 12px;
      box-sizing: content-box;
      border-radius: 99px;
    }
    &.on {
      color: var(--ink);
      .q-icon {
        background: var(--accent);
        color: var(--on-accent);
      }
    }
  }
}
/* rails measure themselves by the page; the other pages hold fixed parts, so they stay plain */
.main[class*='w-'] .page-body {
  container-type: inline-size;
}
body .main .page-body {
  padding-bottom: var(--nav-h) !important;
}

@media (min-width: 960px) {
  body {
    --nav-w: 232px;
    --nav-h: 0px;
    --head-h: 0px;
  }
  .nav {
    inset: 0 auto 0 0;
    width: var(--nav-w);
    height: auto;
    flex-direction: column;
    gap: 6px;
    padding: 28px 16px;
    border-top: 0;
    border-right: 1px solid var(--line);

    .brand {
      display: block;
      height: 30px;
      margin: 0 8px 28px;
      color: var(--ink);
    }
    .link,
    .link.wide {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 10px;
      min-height: 52px;
      padding-inline: 8px;
      font-size: 17px;
      border-radius: 14px;
      &.on {
        background: var(--wash);
      }
    }
  }
  body .main .page-body {
    padding-left: var(--nav-w) !important;
  }
}
</style>
