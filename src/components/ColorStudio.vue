<template>
  <div class="studio">
    <p class="sub">{{ $t('colors.text') }}</p>
    <div class="presets" role="radiogroup" :aria-label="$t('colors.title')">
      <button
        v-for="(zones, id) in PRESETS"
        :key="id"
        type="button"
        class="option"
        role="radio"
        :aria-checked="colors.preset === id"
        @click="choose(id)"
      >
        <span class="strip" aria-hidden="true"
          ><i v-for="z in ZONES.slice(1)" :key="z" :style="{ background: tone(zones[z]) }" /><i
            class="dot"
            :style="{ background: zones.home.a }"
        /></span>
        {{ $t(`colors.presets.${id}`) }}
      </button>
    </div>

    <h3 id="where">{{ $t('colors.where') }}</h3>
    <div class="where" role="radiogroup" aria-labelledby="where">
      <button
        v-for="z in ['all', ...ZONES]"
        :key="z"
        type="button"
        class="option"
        role="radio"
        :aria-checked="zone === z"
        @click="zone = z"
      >
        {{ label(z) }}
      </button>
    </div>

    <label class="line">
      <span>{{ $t('colors.hue') }}</span>
      <input
        type="range"
        class="hue"
        min="0"
        max="360"
        step="2"
        :value="now.h"
        :style="{ '--track': rainbow }"
        @input="set('h', $event)"
      />
    </label>
    <label class="line">
      <span>{{ $t('colors.sat') }}</span>
      <input
        type="range"
        min="0"
        max="2"
        step="0.05"
        :value="now.s"
        :style="{ '--track': ramp((k) => ({ ...now, s: k * 2 })) }"
        @input="set('s', $event)"
      />
    </label>
    <label class="line">
      <span>{{ $t('colors.shade') }}</span>
      <input
        type="range"
        min="-1"
        max="1"
        step="0.05"
        :value="now.l"
        :style="{ '--track': ramp((k) => ({ ...now, l: k * 2 - 1 })) }"
        @input="set('l', $event)"
      />
    </label>

    <h3 id="button">{{ $t('colors.button') }}</h3>
    <div class="swatches" role="radiogroup" aria-labelledby="button">
      <button
        v-for="c in SWATCHES"
        :key="c"
        type="button"
        role="radio"
        :aria-checked="now.a === c"
        :aria-label="c"
        :style="{ background: c }"
        @click="put({ a: c })"
      />
      <label class="own" :class="{ on: !SWATCHES.includes(now.a) }">
        <input
          type="color"
          :value="now.a"
          :aria-label="$t('colors.own')"
          @input="put({ a: $event.target.value })"
        />
      </label>
    </div>

    <div class="sample" :class="{ [`w-${shownZone}`]: shownZone !== 'app' }">
      <strong class="display">{{ $t('colors.sample') }}</strong>
      <p>
        {{ $t('colors.sampleText').split(' ').slice(0, 2).join(' ') }}
        <span class="sub">{{ $t('colors.sampleText').split(' ').slice(2).join(' ') }}</span>
      </p>
      <span class="btn fake">{{ $t('common.start') }}</span>
    </div>

    <q-btn
      v-if="Object.keys(colors.custom).length"
      no-caps
      unelevated
      class="btn quiet"
      :label="$t('colors.reset')"
      @click="colors.custom = {}"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useSettings } from '@/stores/settings'
import { useSkin } from '@/composables/useSkin'
import { PRESETS, ZONES, hex, palette, resolveZones } from '@/core/palette'

const SWATCHES = [
  '#ff6b5e',
  '#ff8456',
  '#ffc95c',
  '#9ad06b',
  '#3fc7a0',
  '#45c4ec',
  '#7fa2ff',
  '#bda2ff',
  '#ff7fae',
]
const { t } = useI18n()
const $q = useQuasar()
const { isNinja } = useSkin()
const colors = useSettings().colors
const zone = ref('all')

const zones = computed(() => resolveZones(colors, isNinja.value))
const shownZone = computed(() => (zone.value === 'all' ? 'home' : zone.value))
const now = computed(() => zones.value[shownZone.value])
const label = (z) =>
  z === 'all' || z === 'app' ? t(`colors.${z}`) : t(z === 'home' ? 'nav.home' : `pillars.${z}`)

/** What a zone looks like: its panels in the current mode. */
const tone = (z) => {
  const p = palette(z, $q.dark.isActive)
  return $q.dark.isActive ? p.line : hex(0.82, 0.05 * z.s + 0.012, z.h)
}
const ramp = (at) =>
  `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map((k) => tone(at(k))).join(', ')})`
const rainbow = `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => hex(0.72, 0.12, i * 30)).join(', ')})`

function choose(id) {
  colors.preset = id
  colors.custom = {}
}
function put(change) {
  const where = zone.value === 'all' ? ZONES : [zone.value]
  colors.custom = {
    ...colors.custom,
    ...Object.fromEntries(where.map((z) => [z, { ...colors.custom[z], ...change }])),
  }
}
const set = (key, e) => put({ [key]: Number(e.target.value) })
</script>

<style lang="scss" scoped>
.studio {
  display: grid;
  gap: 16px;
}
h3 {
  margin-top: 8px;
}
.presets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
  .option {
    display: grid;
    gap: 10px;
    padding: 12px;
  }
}
.strip {
  position: relative;
  display: flex;
  height: 40px;
  border-radius: 10px;
  overflow: hidden;
  i {
    flex: 1;
  }
  .dot {
    position: absolute;
    right: 8px;
    top: 8px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
  }
}
.where {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  .option {
    width: auto;
    min-height: 46px;
    padding: 8px 14px;
  }
}
.line {
  display: grid;
  gap: 2px;
  font-weight: 650;
}
input[type='range'] {
  appearance: none;
  width: 100%;
  height: 44px;
  margin: 0;
  background: none;
  cursor: pointer;
  &::-webkit-slider-runnable-track {
    height: 22px;
    border-radius: 99px;
    background: var(--track);
  }
  &::-moz-range-track {
    height: 22px;
    border-radius: 99px;
    background: var(--track);
  }
  &::-webkit-slider-thumb {
    appearance: none;
    width: 34px;
    height: 34px;
    margin-top: -6px;
    border: 4px solid #fff;
    border-radius: 50%;
    background: var(--ink);
    box-shadow: 0 1px 6px rgb(0 0 0 / 0.4);
  }
  &::-moz-range-thumb {
    width: 26px;
    height: 26px;
    border: 4px solid #fff;
    border-radius: 50%;
    background: var(--ink);
    box-shadow: 0 1px 6px rgb(0 0 0 / 0.4);
  }
}
.swatches {
  display: grid;
  grid-template-columns: repeat(5, 48px);
  gap: 12px;
  button,
  .own {
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
  }
  [aria-checked='true'],
  .on {
    box-shadow:
      0 0 0 3px var(--bg),
      0 0 0 6px var(--ink);
  }
  .own {
    position: relative;
    background: conic-gradient(#ff5d5d, #ffd84a, #45d08a, #45c4ec, #8d7bff, #ff5dbb, #ff5d5d);
    input {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      cursor: pointer;
    }
    &:focus-within {
      outline: 3px solid var(--mark);
      outline-offset: 8px;
    }
  }
}
.sample {
  display: grid;
  gap: 10px;
  padding: 22px;
  border-radius: 22px;
  background: var(--bg);
  box-shadow: inset 0 0 0 1.5px var(--line);
  .display {
    font-size: 32px;
    line-height: 1;
  }
}
.fake {
  justify-self: start;
  display: grid;
  place-items: center;
}
</style>
