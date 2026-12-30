<template>
  <q-page>
    <TopBar :title="$t('quests.memory.name')" @back="$router.push('/mind')" />
    <div class="wrap mind">
      <h1>{{ heading }}</h1>
      <p class="sub text" aria-live="polite">{{ text }}</p>
      <div class="pads">
        <button
          v-for="(name, i) in PADS"
          :key="name"
          type="button"
          class="pad"
          :class="{ lit: lit === i, wrong: wrong === i }"
          :style="{ '--c': skin.scene[i].bg, '--d': skin.scene[i].disc }"
          :disabled="phase !== 'repeat'"
          :aria-label="`${i + 1}. ${$t(`ex.${name}.name`)}`"
          @click="tap(i)"
        >
          <span class="disc" /><HeroFigure :pose="keyPose(name)" fit class="fig" />
        </button>
      </div>
      <q-btn
        v-if="phase === 'idle' || phase === 'over'"
        no-caps
        unelevated
        class="btn"
        :label="$t(phase === 'over' ? 'memory.again' : 'common.start')"
        @click="begin"
      />
      <p v-if="game.memory.best" class="sub num">
        {{ $t('memory.best', { n: game.memory.best }) }}
      </p>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import TopBar from '@/components/TopBar.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { useSkin } from '@/composables/useSkin'
import { useLabels } from '@/composables/useLabels'
import { MEMORY_GOAL } from '@/data/rewards'
import { keyPose } from '@/figure/animate'
import { buzz, cue, unlockAudio } from '@/audio/engine'

const PADS = ['tree', 'warrior', 'cobra', 'boat']
const $q = useQuasar()
const { t } = useI18n()
const game = useGame()
const settings = useSettings()
const { skin } = useSkin()
const { badge } = useLabels()

const phase = ref('idle') // idle | watch | repeat | over
const sequence = ref([])
const at = ref(0)
const lit = ref(-1)
const wrong = ref(-1)
const reached = ref(0)
let timers = []
const later = (fn, ms) => timers.push(setTimeout(fn, ms))
const clear = () => {
  timers.forEach(clearTimeout)
  timers = []
}

const heading = computed(
  () =>
    ({
      idle: t('memory.title'),
      watch: t('memory.watch'),
      repeat: t('memory.your'),
      over: t('memory.over', { n: reached.value }),
    })[phase.value],
)
const text = computed(() => {
  if (phase.value === 'idle') return t('memory.how', { n: MEMORY_GOAL })
  if (phase.value === 'over')
    return reached.value >= MEMORY_GOAL ? t('memory.won') : t('memory.how', { n: MEMORY_GOAL })
  return t('memory.round', { n: sequence.value.length })
})

function begin() {
  unlockAudio()
  sequence.value = []
  reached.value = 0
  wrong.value = -1
  grow()
}
function grow() {
  sequence.value = [...sequence.value, Math.floor(Math.random() * PADS.length)]
  at.value = 0
  phase.value = 'watch'
  const beat = Math.max(420, 760 - sequence.value.length * 35)
  sequence.value.forEach((pad, i) => {
    later(() => flash(pad, beat * 0.62), 500 + i * beat)
  })
  later(() => (phase.value = 'repeat'), 500 + sequence.value.length * beat)
}
function flash(pad, ms) {
  lit.value = pad
  if (settings.cues) cue('tick', 0.5)
  later(() => (lit.value = -1), ms)
}
function tap(i) {
  if (phase.value !== 'repeat') return
  if (i !== sequence.value[at.value]) return lose(i)
  flash(i, 180)
  at.value++
  if (at.value < sequence.value.length) return
  reached.value = sequence.value.length
  phase.value = 'watch'
  later(grow, 600)
}
function lose(i) {
  wrong.value = i
  phase.value = 'over'
  if (settings.haptics) buzz([120])
  const { xp, badges } = game.saveMemory(reached.value)
  if (xp) $q.notify({ message: `+${t('common.xp', { n: xp })}`, color: 'positive', timeout: 1500 })
  for (const b of badges)
    $q.notify({ message: `${t('finish.badges', 1)}: ${badge(b)[0]}`, color: 'secondary' })
}
onBeforeUnmount(clear)
</script>

<style lang="scss" scoped>
.mind {
  max-width: 520px;
  display: grid;
  gap: 14px;
}
.text {
  min-height: 51px;
}
.pads {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.pad {
  position: relative;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 22px;
  background: var(--c);
  cursor: pointer;
  overflow: hidden;
  touch-action: manipulation;
  &:disabled {
    cursor: default;
  }
  .disc {
    position: absolute;
    inset: 10%;
    border-radius: 50%;
    background: var(--d);
    opacity: 0.45;
    transition: transform 0.12s;
  }
  .fig {
    position: absolute;
    inset: 18%;
    width: 64%;
    height: 64%;
  }
  &.lit {
    box-shadow: 0 0 0 6px var(--accent);
    .disc {
      opacity: 1;
      transform: scale(1.12);
    }
  }
  &.wrong {
    box-shadow: 0 0 0 6px #b8325a;
  }
}
</style>
