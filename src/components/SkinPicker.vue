<template>
  <div class="skins" role="radiogroup" :aria-label="$t('settings.skin')">
    <button
      v-for="s in SKIN_IDS"
      :key="s"
      type="button"
      class="option skin"
      role="radio"
      :aria-checked="settings.skin === s"
      @click="settings.skin = s"
    >
      <span class="pic" :style="{ background: SKINS[s].scene[1].bg }">
        <i :style="{ background: SKINS[s].scene[1].disc }" />
        <HeroFigure :pose="P.tree" fit alive :look="{ skin: s }" />
      </span>
      {{ $t(`settings.skins.${s}`) }}
    </button>
  </div>
</template>

<script setup>
import HeroFigure from './HeroFigure.vue'
import { useSettings } from '@/stores/settings'
import { SKINS, SKIN_IDS } from '@/skins'
import P from '@/figure/poses'

const settings = useSettings()
</script>

<style lang="scss" scoped>
.skins {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.skin {
  flex-direction: column;
  gap: 10px;
  padding: 8px 8px 12px;
  text-align: center;
  border-radius: 18px;
}
.pic {
  position: relative;
  display: block;
  width: 100%;
  height: 170px;
  padding: 14px;
  border-radius: 12px;
  overflow: hidden;
  i {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 132px;
    aspect-ratio: 1;
    border-radius: 50%;
    transform: translate(-50%, -50%);
  }
  svg {
    position: relative;
  }
}
</style>
