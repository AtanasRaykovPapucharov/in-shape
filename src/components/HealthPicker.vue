<template>
  <div class="stack">
    <button
      v-for="c in CONDITIONS"
      :key="c"
      type="button"
      class="option"
      role="checkbox"
      :aria-checked="has(c)"
      @click="toggle(c)"
    >
      <span class="tick"><q-icon v-if="has(c)" :name="iCheck" size="20px" /></span>
      {{ $t(`health.${c}`) }}
    </button>
  </div>
</template>

<script setup>
import { CONDITIONS } from '@/data/exercises'
import { useGame } from '@/stores/game'
import { iCheck } from '@/icons'

const game = useGame()
const has = (c) => game.profile.conditions.includes(c)
const toggle = (c) => {
  const now = game.profile.conditions
  game.profile.conditions = has(c) ? now.filter((x) => x !== c) : [...now, c]
}
</script>

<style scoped>
.tick {
  flex: none;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  box-shadow: inset 0 0 0 2px var(--sub);
  display: grid;
  place-items: center;
}
</style>
