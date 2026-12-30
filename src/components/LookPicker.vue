<template>
  <div class="stack looks">
    <div>
      <h3>{{ $t('me.body') }}</h3>
      <div class="hairs two" role="radiogroup" :aria-label="$t('me.body')">
        <button
          v-for="b in BODIES"
          :key="b"
          type="button"
          class="option"
          role="radio"
          :aria-checked="game.profile.body === b"
          @click="game.profile.body = b"
        >
          {{ $t(`me.bodies.${b}`) }}
        </button>
      </div>
    </div>
    <div>
      <h3>{{ $t('me.outfit') }}</h3>
      <div class="dots" role="radiogroup" :aria-label="$t('me.outfit')">
        <button
          v-for="(day, id) in OUTFITS"
          :key="id"
          type="button"
          class="dot"
          role="radio"
          :aria-checked="game.profile.outfit === id"
          :aria-label="label('outfits', id, day)"
          :disabled="!game.isOpen.outfit(id)"
          :style="{ '--c': skin.outfits[id].top ?? skin.outfits[id].suit }"
          @click="game.profile.outfit = id"
        >
          <span class="swatch"
            ><q-icon v-if="!game.isOpen.outfit(id)" :name="iLock" size="20px"
          /></span>
          <span class="cap">{{
            game.isOpen.outfit(id) ? $t(`outfits.${id}`) : $t('common.day', { n: day })
          }}</span>
        </button>
      </div>
    </div>
    <div>
      <h3>{{ $t('me.accent') }}</h3>
      <div class="dots" role="radiogroup" :aria-label="$t('me.accent')">
        <button
          v-for="(day, id) in ACCENTS"
          :key="id"
          type="button"
          class="dot"
          role="radio"
          :aria-checked="game.profile.accent === id"
          :aria-label="label('accents', id, day)"
          :disabled="!game.isOpen.accent(id)"
          :style="{ '--c': skin.accents[id].pants ?? skin.accents[id].sash }"
          @click="game.profile.accent = id"
        >
          <span class="swatch"
            ><q-icon v-if="!game.isOpen.accent(id)" :name="iLock" size="20px"
          /></span>
          <span class="cap">{{
            game.isOpen.accent(id) ? $t(`accents.${id}`) : $t('common.day', { n: day })
          }}</span>
        </button>
      </div>
    </div>
    <div>
      <h3>{{ $t('me.tone') }}</h3>
      <div class="dots" role="radiogroup" :aria-label="$t('me.tone')">
        <button
          v-for="(c, i) in TONES"
          :key="c"
          type="button"
          class="dot"
          role="radio"
          :aria-checked="game.profile.tone === i"
          :aria-label="`${$t('me.tone')} ${i + 1}`"
          :style="{ '--c': c }"
          @click="game.profile.tone = i"
        >
          <span class="swatch" />
        </button>
      </div>
    </div>
    <div v-if="!isNinja">
      <h3>{{ $t('me.hair') }}</h3>
      <div class="hairs" role="radiogroup" :aria-label="$t('me.hair')">
        <button
          v-for="h in HAIRS"
          :key="h"
          type="button"
          class="option"
          role="radio"
          :aria-checked="game.profile.hair === h"
          @click="game.profile.hair = h"
        >
          {{ $t(`me.hairs.${h}`) }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { useGame } from '@/stores/game'
import { useSkin } from '@/composables/useSkin'
import { ACCENTS, OUTFITS } from '@/data/rewards'
import { BODIES, HAIRS, TONES } from '@/skins'
import { iLock } from '@/icons'

const { t } = useI18n()
const game = useGame()
const { skin, isNinja } = useSkin()
const label = (group, id, day) =>
  `${t(`${group}.${id}`)}${day > game.done ? `, ${t('common.opensDay', { n: day })}` : ''}`
</script>

<style lang="scss" scoped>
.looks {
  gap: 20px;
}
.dots {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 6px;
  margin-top: 8px;
}
.dot {
  width: 72px;
  display: grid;
  justify-items: center;
  gap: 5px;
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 14px;
  line-height: 1.15;
  cursor: pointer;
  border-radius: 12px;
  .swatch {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--c);
    color: #fff;
    display: grid;
    place-items: center;
    outline: 1px solid var(--line);
  }
  &[aria-checked='true'] .swatch {
    box-shadow:
      0 0 0 3px var(--bg),
      0 0 0 6px var(--accent);
  }
  &:disabled {
    color: var(--sub);
    cursor: default;
    .swatch {
      opacity: 0.55;
    }
  }
}
.hairs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
  &.two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .option {
    justify-content: center;
    padding: 8px 4px;
    font-size: 15px;
    text-align: center;
  }
}
</style>
