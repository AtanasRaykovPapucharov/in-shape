<template>
  <section class="wrap games">
    <h2 class="big">{{ $t('mind.title') }}</h2>
    <p class="sub">{{ $t('mind.text') }}</p>
    <div v-for="(ids, area) in AREAS" :key="area" class="area">
      <h3>{{ $t(`mind.areas.${area}.name`) }}</h3>
      <p class="sub">{{ $t(`mind.areas.${area}.text`) }}</p>
      <div class="tiles">
        <router-link v-for="id in ids" :key="id" :to="id === 'poses' ? '/memory' : `/play/${id}`">
          <GameArt :id="id" />
          <strong>{{ $t(`mind.games.${id}.name`) }}</strong>
          <span v-if="note(id)" class="sub num">{{ note(id) }}</span>
        </router-link>
      </div>
    </div>
  </section>
  <section class="wrap test">
    <h2 class="big">{{ $t('mind.test.title') }}</h2>
    <template v-if="last">
      <MindRadar :areas="last.areas" :before="previous?.areas" />
      <p class="center num">{{ $t('mind.test.last', { n: last.total }) }}</p>
    </template>
    <p v-else>{{ $t('mind.test.text') }}</p>
    <q-btn
      no-caps
      unelevated
      class="btn"
      to="/mind-test"
      :label="$t(last ? 'mind.test.again' : 'mind.test.start')"
    />
    <p class="sub">{{ $t('mind.test.honest') }}</p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import GameArt from './GameArt.vue'
import MindRadar from './MindRadar.vue'
import { useGame } from '@/stores/game'
import { AREAS } from '@/mind/games'

const { t } = useI18n()
const game = useGame()
const last = computed(() => game.mindTests.at(-1))
const previous = computed(() =>
  game.mindTests.slice(0, -1).findLast((x) => x.kind === last.value.kind),
)
const note = (id) => {
  if (id === 'poses') return game.memory.best ? t('mind.long', { n: game.memory.best }) : ''
  return game.mind[id] ? t('mind.level', { n: game.mind[id].level }) : ''
}
</script>

<style lang="scss" scoped>
.big {
  font-size: clamp(48px, 13vw, 64px);
  line-height: 0.95;
}
.area {
  margin-top: 32px;
  h3 {
    font-family: var(--display);
    font-weight: 800;
    font-size: 32px;
    line-height: 1.05;
  }
}
.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
  a {
    display: grid;
    align-content: start;
    gap: 2px;
    color: inherit;
    text-decoration: none;
    line-height: 1.25;
  }
  strong {
    margin-top: 6px;
  }
  .sub {
    font-size: 15px;
  }
}
.test {
  display: grid;
  gap: 16px;
}
.center {
  text-align: center;
}
</style>
