<template>
  <q-page>
    <TopBar :title="$t('about.title')" @back="back" />
    <div class="wrap">
      <section class="stack">
        <h2>{{ $t('about.safety') }}</h2>
        <p v-for="(s, i) in list('about.safetyText')" :key="i">{{ s }}</p>
      </section>
      <section class="section">
        <h2>{{ $t('about.book') }}</h2>
        <p>{{ $t('about.bookText') }}</p>
      </section>
      <section class="section">
        <h2>{{ $t('about.kriyas') }}</h2>
        <p>{{ $t('about.kriyasText') }}</p>
      </section>
      <section class="section">
        <h2>{{ $t('about.fire') }}</h2>
        <p>{{ $t('about.fireText') }}</p>
      </section>
      <section class="section">
        <h2>{{ $t('about.sources') }}</h2>
        <ul>
          <li v-for="s in SOURCES" :key="s.id">
            {{ $t(`sources.${s.id}`) }}
            <a :href="s.url" target="_blank" rel="noopener">{{ host(s.url) }}</a>
          </li>
        </ul>
      </section>
      <section class="section">
        <h2>{{ $t('about.credits') }}</h2>
        <p>{{ $t('about.creditsText') }}</p>
      </section>
    </div>
  </q-page>
</template>

<script setup>
import { useRouter } from 'vue-router'
import TopBar from '@/components/TopBar.vue'
import { goBack } from '@/router/back'
import { useLabels } from '@/composables/useLabels'
import { SOURCES } from '@/data/sources'

const { list } = useLabels()
const router = useRouter()
/** To where the visitor came from; opened by a link it leads to the profile. */
const back = () => goBack(router, '/me')
const host = (u) => new URL(u).hostname.replace('www.', '')
</script>

<style scoped>
ul {
  margin: 0;
  padding-inline-start: 20px;
  display: grid;
  gap: 12px;
}
a {
  color: inherit;
  font-weight: 700;
}
</style>
