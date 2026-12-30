<template>
  <q-page>
    <WorldHero id="mind">
      <StarFigure />
      <template #action>
        <q-btn no-caps unelevated class="btn" to="/mind-test" :label="$t('mind.test.title')" />
      </template>
    </WorldHero>
    <MindGames />
    <MudraCarousel all />
    <section class="wrap">
      <h2 class="big">{{ $t('me.scrolls') }}</h2>
      <p class="sub num">{{ $t('me.scrollsText', { n: found, total: SCROLLS }) }}</p>
      <div v-if="found" class="rail tips">
        <TipCard v-for="n in found" :key="n" :n="found - n + 1" />
      </div>
      <p v-else>{{ $t('common.opensDay', { n: 2 }) }}</p>
    </section>
  </q-page>
</template>

<script setup>
import { computed } from 'vue'
import MindGames from '@/components/MindGames.vue'
import MudraCarousel from '@/components/MudraCarousel.vue'
import StarFigure from '@/components/StarFigure.vue'
import TipCard from '@/components/TipCard.vue'
import WorldHero from '@/components/WorldHero.vue'
import { useGame } from '@/stores/game'
import { SCROLLS } from '@/data/rewards'

const game = useGame()
const found = computed(() => Math.floor(game.done / 2))
</script>

<style lang="scss" scoped>
.big {
  font-size: clamp(48px, 13vw, 64px);
  line-height: 0.95;
}
.tips {
  margin-top: 18px;
  align-items: stretch;
  > * {
    width: min(300px, 80cqw);
  }
}
</style>
