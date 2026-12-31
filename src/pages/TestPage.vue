<template>
  <q-page>
    <TopBar :title="$t('test.title')" @back="goBack($router, '/me')" />
    <div class="wrap">
      <template v-if="!saved">
        <p class="sub num">{{ $t('test.step', { n: i + 1, total: TESTS.length }) }}</p>
        <h1>{{ $t(`test.${cur.id}`) }}</h1>
        <p class="how">{{ $t(`test.${cur.id}How`) }}</p>

        <div v-if="cur.scale" class="stack" role="radiogroup" :aria-label="$t(`test.${cur.id}`)">
          <button
            v-for="(l, n) in list(`test.${cur.scale}`)"
            :key="n"
            type="button"
            class="option"
            role="radio"
            :aria-checked="values[cur.id] === n"
            @click="values[cur.id] = n"
          >
            {{ l }}
          </button>
        </div>

        <div v-else class="clockbox">
          <button
            type="button"
            class="dial"
            :aria-label="
              cur.id === 'breaths' && running
                ? $t('test.tapInhale')
                : $t(running ? 'test.stop' : 'test.start')
            "
            @click="tapDial"
          >
            <span class="big num">{{ dial }}</span>
            <span>{{ dialText }}</span>
          </button>
          <q-input
            v-if="cur.id === 'pulse'"
            v-model.number="beats"
            type="number"
            inputmode="numeric"
            outlined
            :min="15"
            :max="110"
            class="field"
            :label="$t('test.pulseField')"
          />
          <p v-if="values[cur.id] != null" class="value num">
            <strong>{{ values[cur.id] }}</strong> {{ $t(`test.${cur.id}Unit`) }}
          </p>
        </div>

        <div class="section">
          <q-btn
            v-if="i < TESTS.length - 1"
            no-caps
            unelevated
            class="btn"
            :class="{ quiet: values[cur.id] == null }"
            :label="$t(values[cur.id] == null ? 'test.skip' : 'common.next')"
            @click="go(1)"
          />
          <template v-else>
            <p v-if="!any" class="sub">{{ $t('test.nothing') }}</p>
            <q-btn
              no-caps
              unelevated
              class="btn"
              :disable="!any"
              :label="$t('test.finish')"
              @click="save"
            />
          </template>
          <q-btn
            v-if="i > 0"
            no-caps
            flat
            class="btn quiet"
            :label="$t('common.back')"
            @click="go(-1)"
          />
        </div>
      </template>

      <template v-else>
        <h1>{{ $t('test.result') }}</h1>
        <p class="how">{{ $t('test.resultText', { n: game.current }) }}</p>
        <TestCompare />
        <div class="section">
          <q-btn no-caps unelevated class="btn" to="/me" :label="$t('nav.me')" />
        </div>
      </template>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import TopBar from '@/components/TopBar.vue'
import { goBack } from '@/router/back'
import TestCompare from '@/components/TestCompare.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { useLabels } from '@/composables/useLabels'
import { TESTS } from '@/data/tests'
import { cue, unlockAudio } from '@/audio/engine'

const $q = useQuasar()
const { t } = useI18n()
const game = useGame()
const settings = useSettings()
const { list, badge } = useLabels()

const i = ref(0)
const cur = computed(() => TESTS[i.value])
const values = reactive(Object.fromEntries(TESTS.map((x) => [x.id, null])))
const any = computed(() => Object.values(values).some((v) => v != null))
const saved = ref(false)
const beats = ref(null)

const LIMIT = { pulse: 30, breaths: 60, balance: 60 }
const running = ref(false)
const secs = ref(0)
const taps = ref(0)
let timer = 0
let start = 0

const dial = computed(() => {
  if (cur.value.id === 'balance') return Math.floor(secs.value)
  if (cur.value.id === 'breaths' && running.value) return taps.value
  return Math.max(0, Math.ceil(LIMIT[cur.value.id] - secs.value))
})
const dialText = computed(() => {
  if (!running.value) return secs.value ? t('test.again') : t('test.start')
  if (cur.value.id === 'breaths')
    return `${t('test.tapInhale')}, ${Math.max(0, Math.ceil(60 - secs.value))}`
  return cur.value.id === 'balance' ? t('test.stop') : t('common.sec', { n: '' }).trim()
})

function tapDial() {
  unlockAudio()
  if (!running.value) {
    running.value = true
    secs.value = 0
    taps.value = 0
    start = performance.now()
    timer = setInterval(() => {
      secs.value = (performance.now() - start) / 1000
      if (secs.value >= LIMIT[cur.value.id]) end()
    }, 100)
    if (settings.cues) cue('tick')
  } else if (cur.value.id === 'breaths') taps.value++
  else if (cur.value.id === 'balance') end()
}
function end() {
  clearInterval(timer)
  running.value = false
  if (settings.cues) cue('bell')
  if (cur.value.id === 'balance') values.balance = Math.min(60, Math.round(secs.value))
  if (cur.value.id === 'breaths' && taps.value >= 3) values.breaths = taps.value
}
watch(beats, (b) => {
  values.pulse = typeof b === 'number' && b >= 15 && b <= 110 ? Math.round(b) * 2 : null
})
function go(d) {
  clearInterval(timer)
  running.value = false
  secs.value = 0
  i.value += d
}
function save() {
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v != null))
  const { xp, badges } = game.saveTest(filled)
  if (xp) $q.notify({ message: `+${t('common.xp', { n: xp })}`, color: 'positive', timeout: 1500 })
  for (const b of badges)
    $q.notify({ message: `${t('finish.badges', 1)}: ${badge(b)[0]}`, color: 'secondary' })
  saved.value = true
}
onBeforeUnmount(() => clearInterval(timer))
</script>

<style lang="scss" scoped>
.how {
  margin: 12px 0 24px;
}
.clockbox {
  display: grid;
  justify-items: center;
  gap: 20px;
}
.dial {
  width: 220px;
  height: 220px;
  border: 0;
  border-radius: 50%;
  background: var(--accent);
  color: var(--on-accent);
  font: inherit;
  font-weight: 700;
  display: grid;
  place-content: center;
  justify-items: center;
  padding: 24px;
  cursor: pointer;
  touch-action: manipulation;
  &:active {
    filter: brightness(0.93);
  }
}
.big {
  font-family: var(--display);
  font-weight: 800;
  font-size: 84px;
  line-height: 0.95;
}
.field {
  width: 100%;
  max-width: 320px;
}
.value strong {
  font-size: 24px;
}
</style>
