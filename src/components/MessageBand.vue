<template>
  <!-- See, Smile, Play, Love, Be -->
  <section class="band" :class="{ stars }">
    <div v-if="stars" class="tree">
      <WorldStars id="spirit" :source="tree" :still="P.tree" :turn="false" />
    </div>
    <AppPicture v-else :src="worldUrl('tree')" :preview="previewOf('tree')" lazy class="tree" />
    <div class="words" role="tablist" :aria-label="$t('home.messages')">
      <button
        v-for="m in QUESTS.spirit"
        :key="m"
        type="button"
        role="tab"
        :aria-selected="on === m"
        aria-controls="message"
        @click="on = m"
      >
        {{ $t(`quests.${m}.name`) }}
      </button>
    </div>
    <p id="message" role="tabpanel">{{ $t(`quests.${on}.text`) }}</p>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { useGame } from '@/stores/game'
import { QUESTS } from '@/data/rewards'
import AppPicture from './AppPicture.vue'
import WorldStars from './WorldStars.vue'
import P from '@/figure/poses'
import { previewOf, worldUrl } from '@/data/worlds'

/** `stars`: a tree of light in 3D instead of the picture. */
defineProps({ stars: Boolean })
const tree = (t) => ({ pose: P.tree, breath: 0.5 + 0.5 * Math.sin(t * 0.9) })

const game = useGame()
const on = ref(game.todayQuests.find((q) => QUESTS.spirit.includes(q.id))?.id ?? 'see')
</script>

<style lang="scss" scoped>
.band {
  position: relative;
  min-height: min(92svh, 720px);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 0 20px 44px;
  color: #fff;
  text-align: center;
  isolation: isolate;
  &::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: 0;
    background: linear-gradient(transparent 30%, rgb(24 8 2 / 0.9) 78%);
  }
}
.band.stars {
  background: radial-gradient(circle at 50% 34%, var(--glow), var(--shade) 70%);
  &::before {
    background: linear-gradient(transparent 44%, var(--shade) 86%);
    pointer-events: none;
  }
  .tree {
    z-index: 0;
    inset: 0 0 41%;
  }
  .words,
  p {
    position: relative;
    z-index: 1;
  }
}
.tree {
  position: absolute;
  z-index: -2;
  inset: 0;
  object-fit: cover;
  object-position: 50% 0;
}
.words {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 16px;
  button {
    padding: 4px 6px;
    border: 0;
    background: none;
    color: #fff;
    font-family: var(--display);
    font-weight: 800;
    font-size: clamp(48px, 14vw, 84px);
    line-height: 1;
    opacity: 0.6;
    cursor: pointer;
    transition:
      opacity 0.2s,
      color 0.2s;
    &[aria-selected='true'] {
      opacity: 1;
      color: #ffc95c;
    }
  }
}
p {
  margin: 16px auto 0;
  max-width: 34ch;
  min-height: 3em;
  font-size: 19px;
}
</style>
