<template>
  <q-page class="welcome" :style="{ background: scene.bg, color: scene.ink }">
    <!-- обратно към Game Book Hub – горе вляво (вдясно е изборът на език) -->
    <gbh-hub-link floating corner="tl" to="apps"></gbh-hub-link>
    <div class="lang" role="radiogroup" :aria-label="$t('settings.language')">
      <button
        v-for="[l, n] in [
          ['bg', 'БГ'],
          ['en', 'EN'],
        ]"
        :key="l"
        type="button"
        role="radio"
        :aria-checked="settings.lang === l"
        @click="settings.lang = l"
      >
        {{ n }}
      </button>
    </div>

    <section class="top">
      <div v-if="step < 2" class="logo" :class="{ mid: step === 1 }"><AppLogo /></div>
      <div v-if="step !== 1" class="pic" :class="{ tiny: step > 1 }">
        <div class="disc" :style="{ background: scene.disc }" />
        <HeroFigure :key="step" :pose="pose" :play="step === 0 ? sun : null" alive class="figure" />
      </div>
    </section>

    <section class="panel">
      <div class="inner stack">
        <template v-if="step === 0">
          <h1>{{ $t('welcome.hello') }}</h1>
          <p>{{ $t('welcome.helloText') }}</p>
        </template>
        <template v-else-if="step === 1">
          <h2>{{ $t('welcome.look') }}</h2>
          <p class="sub">{{ $t('welcome.lookText') }}</p>
          <SkinPicker />
          <q-input
            v-model.trim="game.profile.name"
            outlined
            maxlength="24"
            :label="$t('welcome.name')"
            :hint="$t('welcome.nameHint')"
            autocomplete="given-name"
          />
        </template>
        <template v-else-if="step === 2">
          <h2>{{ $t('welcome.goal') }}</h2>
          <p class="sub">{{ $t('welcome.goalText') }}</p>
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
              <q-icon :name="ICONS[g]" size="24px" />{{ $t(`welcome.goals.${g}`) }}
            </button>
            <button
              type="button"
              class="option every"
              role="checkbox"
              :aria-checked="goals.length === GOALS.length"
              @click="game.profile.goals = goals.length === GOALS.length ? [] : [...GOALS]"
            >
              {{ $t('welcome.goalAll') }}
            </button>
          </div>
          <h2 class="gap">{{ $t('welcome.level') }}</h2>
          <div class="stack" role="radiogroup" :aria-label="$t('welcome.level')">
            <button
              v-for="l in Object.keys(LEVELS)"
              :key="l"
              type="button"
              class="option"
              role="radio"
              :aria-checked="game.profile.level === l"
              @click="game.profile.level = l"
            >
              <span
                >{{ $t(`welcome.levels.${l}`) }}<br /><span class="sub small">{{
                  $t(`welcome.levelText.${l}`)
                }}</span></span
              >
            </button>
          </div>
        </template>
        <template v-else>
          <h2>{{ $t('welcome.health') }}</h2>
          <p class="sub">{{ $t('welcome.healthText') }}</p>
          <HealthPicker />
          <p class="small">{{ $t('welcome.doctor') }}</p>
        </template>

        <div class="nav-row">
          <q-btn
            v-if="step > 0"
            flat
            round
            :icon="iBack"
            :aria-label="$t('common.back')"
            @click="step--"
          />
          <q-btn
            no-caps
            unelevated
            class="btn go"
            :disable="step === 2 && !goals.length"
            :label="$t(step === 0 ? 'welcome.go' : step === LAST ? 'welcome.agree' : 'common.next')"
            @click="next"
          />
        </div>
      </div>
    </section>
  </q-page>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppLogo from '@/components/AppLogo.vue'
import HealthPicker from '@/components/HealthPicker.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import SkinPicker from '@/components/SkinPicker.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { reducedMotion } from '@/composables/useClock'
import { useSkin } from '@/composables/useSkin'
import { GOALS, LEVELS } from '@/data/plan'
import P from '@/figure/poses'
import { previewAt } from '@/figure/animate'
import { iBack, iCalm, iDojo, iEnergy, iStrength } from '@/icons'

const LAST = 3
const ICONS = { energy: iEnergy, calm: iCalm, back: iDojo, strong: iStrength }

const router = useRouter()
const game = useGame()
const settings = useSettings()
const { skin } = useSkin()
const step = ref(0)
const goals = computed(() => game.profile.goals)
const toggle = (g) =>
  (game.profile.goals = GOALS.filter((x) => goals.value.includes(x) !== (x === g)))
const scene = computed(() => skin.value.scene[[0, 0, 1, 2][step.value]])
const sun = (t) => ({ pose: reducedMotion() ? P.downDog : previewAt('sun', t), breath: 0.4 })
const pose = computed(() => [P.downDog, null, P.warrior, P.meditate][step.value])
watch(step, () => window.scrollTo(0, 0))

function next() {
  if (step.value < LAST) {
    step.value++
    return
  }
  game.ready = true
  router.replace('/')
}
</script>

<style lang="scss" scoped>
.welcome {
  display: flex;
  flex-direction: column;
}
.lang {
  position: absolute;
  z-index: 3;
  top: calc(12px + env(safe-area-inset-top));
  right: 14px;
  display: flex;
  button {
    min-width: 48px;
    min-height: 44px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 750;
    opacity: 0.75;
    cursor: pointer;
    &[aria-checked='true'] {
      opacity: 1;
      text-decoration: underline;
      text-decoration-thickness: 3px;
      text-underline-offset: 6px;
    }
  }
}
.top {
  flex: 1;
  min-height: 64px;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 18px;
  padding: calc(64px + env(safe-area-inset-top)) 20px 20px;
}
.logo {
  height: min(13vw, 60px);
  max-width: 100%;
  &.mid {
    height: 40px;
  }
}
.pic {
  position: relative;
  height: min(40vh, 340px);
  aspect-ratio: 1;
  &.tiny {
    height: min(22vh, 180px);
    margin-top: -36px;
  }
}
.disc {
  position: absolute;
  inset: 0;
  border-radius: 50%;
}
.figure {
  position: absolute;
  inset: 9%;
  width: 82%;
  height: 82%;
}
.panel {
  padding: 26px 20px calc(24px + env(safe-area-inset-bottom));
  background: var(--bg);
  color: var(--ink);
  border-radius: 26px 26px 0 0;
}
.inner {
  max-width: 560px;
  margin-inline: auto;
  gap: 14px;
}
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
.gap {
  margin-top: 14px;
}
.small {
  font-size: 15px;
  font-weight: 400;
}
.nav-row {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-top: 8px;
}
.go {
  flex: 1;
}
</style>
