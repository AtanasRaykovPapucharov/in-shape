<template>
  <div class="tasks">
    <button
      v-for="q in game.todayQuests"
      :key="q.id"
      type="button"
      class="task"
      :class="pillarOf(q.id)"
      role="checkbox"
      :aria-checked="q.done"
      @click="toggle(q.id)"
    >
      <span class="ball"><q-icon v-if="q.done" :name="iCheck" size="26px" /></span>
      <span>
        <strong>{{ $t(`quests.${q.id}.name`) }}</strong>
        <span>{{ $t(`quests.${q.id}.text`) }}</span>
      </span>
    </button>
  </div>
</template>

<script setup>
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useGame } from '@/stores/game'
import { useLabels } from '@/composables/useLabels'
import { XP, pillarOf } from '@/data/rewards'
import { iCheck } from '@/icons'

const $q = useQuasar()
const { t } = useI18n()
const { badge } = useLabels()
const game = useGame()

function toggle(id) {
  const { added, badges } = game.toggleQuest(id)
  if (added)
    $q.notify({ message: `+${t('common.xp', { n: XP.quest })}`, color: 'positive', timeout: 1200 })
  for (const b of badges)
    $q.notify({ message: `${t('finish.badges', 1)}: ${badge(b)[0]}`, color: 'secondary' })
}
</script>

<style lang="scss" scoped>
.task {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  min-height: 84px;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: inherit;
  font: inherit;
  line-height: 1.35;
  text-align: start;
  cursor: pointer;
  &:last-child {
    border-bottom: 0;
  }
  &.body {
    --tint: #ffb04a;
  }
  &.mind {
    --tint: #8fb2ff;
  }
  &.spirit {
    --tint: #ff7fae;
  }
  strong {
    display: block;
    font-family: var(--display);
    font-size: 32px;
    line-height: 1;
  }
  &[aria-checked='true'] {
    .ball {
      background: var(--tint);
      color: #16161f;
    }
    strong {
      opacity: 0.6;
    }
  }
}
.ball {
  flex: none;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  box-shadow: inset 0 0 0 3px var(--tint);
  transition: background 0.2s;
}
</style>
