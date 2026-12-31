<template>
  <div class="two" role="group" :aria-label="$t('welcome.goal')">
    <button
      v-for="g in GOALS"
      :key="g"
      type="button"
      class="option"
      role="checkbox"
      :aria-checked="goals.includes(g)"
      @click="toggle(g)"
    >
      <q-icon :name="GOAL_ICONS[g]" size="24px" />{{ $t(`welcome.goals.${g}`) }}
    </button>
    <button
      type="button"
      class="option every"
      role="checkbox"
      :aria-checked="all"
      @click="game.profile.goals = all ? [] : [...GOALS]"
    >
      {{ $t('welcome.goalAll') }}
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useGame } from '@/stores/game'
import { GOALS } from '@/data/plan'
import { GOAL_ICONS } from '@/icons'

const game = useGame()
const goals = computed(() => game.profile.goals)
const all = computed(() => goals.value.length === GOALS.length)
const toggle = (g) =>
  (game.profile.goals = GOALS.filter((x) => goals.value.includes(x) !== (x === g)))
</script>

<style lang="scss" scoped>
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  .option {
    line-height: 1.25;
  }
  .every {
    grid-column: 1 / -1;
    justify-content: center;
  }
}
</style>
