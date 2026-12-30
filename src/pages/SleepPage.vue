<template>
  <q-page class="sleep">
    <WorldHero id="sleep">
      <SleepScene />
      <template #action>
        <q-btn no-caps unelevated class="btn" :label="$t('sleep.fall')" @click="fall" />
      </template>
    </WorldHero>

    <div class="wrap">
      <section class="stack">
        <h2 class="big">{{ $t('sleep.calc') }}</h2>
        <p>{{ $t('sleep.calcText') }}</p>
        <label class="wake">
          <span>{{ $t('sleep.wake') }}</span>
          <input v-model="wake" type="time" class="num" />
        </label>
        <div class="beds" role="radiogroup" :aria-label="$t('sleep.calc')">
          <button
            v-for="l in SLEEP_LENGTHS"
            :key="l"
            type="button"
            class="bed"
            role="radio"
            :aria-checked="game.sleep.length === l"
            @click="game.sleep.length = l"
          >
            <span>{{ $t('sleep.hours', { n: hours(l / 60) }) }}</span>
            <strong class="num">{{ bedtime(game.sleep.wake, l) }}</strong>
            <span class="moons"><MoonPhase v-for="i in l / CYCLE" :key="i" :k="1" /></span>
            <span>{{ $t('sleep.cycles', { n: l / CYCLE }) }}</span>
          </button>
        </div>
        <p class="sub">{{ $t('sleep.guide') }}</p>
      </section>

      <section class="section">
        <h2 class="big">{{ $t('sleep.ritual') }}</h2>
        <p class="sub">{{ $t('sleep.ritualText', { n: RITUAL_GOAL }) }}</p>
        <ol class="line">
          <li v-for="r in ritual" :key="r.id">
            <button type="button" role="checkbox" :aria-checked="r.done" @click="tick(r.id)">
              <span class="time num">{{ r.time }}</span>
              <span class="knot"><q-icon v-if="r.done" :name="iCheck" size="20px" /></span>
              <span
                ><strong>{{ $t(`ritual.${r.id}.name`) }}</strong
                ><br /><span class="sub">{{ $t(`ritual.${r.id}.text`) }}</span></span
              >
            </button>
          </li>
          <li class="end">
            <span class="time num">{{ bed }}</span><span class="knot"
              ><q-icon :name="iMoon" size="20px" /></span
            ><strong>{{ $t('sleep.bed', { time: bed }) }}</strong>
          </li>
        </ol>
      </section>
    </div>

    <section class="night">
      <div class="in log">
        <h2 class="big">{{ $t('sleep.morning') }}</h2>
        <p>{{ $t(logged ? 'sleep.saved' : 'sleep.morningText') }}</p>
        <div class="step">
          <button
            type="button"
            :aria-label="$t('sleep.less')"
            :disabled="slept <= 2"
            @click="slept -= 0.5"
          >
            −
          </button>
          <strong class="num" aria-live="polite">{{
            $t('sleep.slept', { n: hours(slept) })
          }}</strong>
          <button
            type="button"
            :aria-label="$t('sleep.more')"
            :disabled="slept >= 14"
            @click="slept += 0.5"
          >
            +
          </button>
        </div>
        <div class="quality" role="radiogroup" :aria-label="$t('sleep.morning')">
          <button
            v-for="q in 5"
            :key="q"
            type="button"
            role="radio"
            :aria-checked="quality === q"
            @click="quality = q"
          >
            {{ $t(`sleep.quality.${q}`) }}
          </button>
        </div>
        <q-btn no-caps unelevated class="btn" :label="$t('sleep.save')" @click="saveNight" />
        <h3>{{ $t('sleep.week') }}</h3>
        <div class="week">
          <div v-for="n in week" :key="n.date">
            <MoonPhase :k="n.hours ? n.hours / 8 : 0" />
            <span class="num">{{ n.hours ? hours(n.hours) : '–' }}</span>
            <span>{{ n.day }}</span>
          </div>
        </div>
        <p>{{ $t('sleep.weekText') }}</p>
      </div>
    </section>

    <div class="wrap">
      <section class="stack">
        <h2 class="big">{{ $t('sleep.how') }}</h2>
        <SleepCycles />
        <p>{{ $t('sleep.howText') }}</p>
      </section>
      <section class="section">
        <h2 class="big">{{ $t('sleep.awake') }}</h2>
        <details v-for="a in AWAKE" :key="a" class="fold">
          <summary>{{ $t(`sleepAwake.${a}.name`) }}</summary>
          <p>{{ $t(`sleepAwake.${a}.text`) }}</p>
        </details>
      </section>
      <section class="section">
        <h2 class="big">{{ $t('sleep.day') }}</h2>
        <details v-for="h in DAY_HABITS" :key="h" class="fold">
          <summary>{{ $t(`sleepDay.${h}.name`) }}</summary>
          <p>{{ $t(`sleepDay.${h}.text`) }}</p>
        </details>
        <p class="sub">{{ $t('sleep.doctor') }}</p>
      </section>
    </div>
  </q-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import MoonPhase from '@/components/MoonPhase.vue'
import SleepScene from '@/components/SleepScene.vue'
import SleepCycles from '@/components/SleepCycles.vue'
import WorldHero from '@/components/WorldHero.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { addDays } from '@/core/dates'
import {
  AWAKE,
  CYCLE,
  DAY_HABITS,
  RITUAL,
  RITUAL_GOAL,
  SLEEP_LENGTHS,
  bedtime,
  toMin,
  toTime,
  validTime,
} from '@/data/sleep'
import { unlockAudio } from '@/audio/engine'
import { iCheck, iMoon } from '@/icons'

const $q = useQuasar()
const { t, locale } = useI18n()
const router = useRouter()
const game = useGame()
const session = useSession()

const wake = computed({
  get: () => game.sleep.wake,
  set: (v) => {
    if (validTime(v)) game.sleep.wake = v
  },
})
const hours = (n) => new Intl.NumberFormat(locale.value).format(n)
const bed = computed(() => bedtime(game.sleep.wake, game.sleep.length))
const ticked = computed(() => (game.sleep.ritual.date === game.today ? game.sleep.ritual.ids : []))
const ritual = computed(() =>
  RITUAL.map((r) => ({
    id: r.id,
    time: toTime(toMin(bed.value) - r.before),
    done: ticked.value.includes(r.id),
  })),
)
const cheer = (xp) =>
  xp && $q.notify({ message: `+${t('common.xp', { n: xp })}`, color: 'positive', timeout: 1200 })
const tick = (id) => cheer(game.toggleRitual(id))

function fall() {
  unlockAudio()
  session.sleep()
  router.push('/train')
}

const logged = computed(() => game.sleep.log[game.today] ?? null)
const slept = ref(logged.value?.hours ?? 7.5)
const quality = ref(logged.value?.quality ?? 3)
function saveNight() {
  cheer(game.logSleep(slept.value, quality.value))
}
const week = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const date = addDays(game.today, i - 6)
    const [y, m, d] = date.split('-').map(Number)
    return {
      date,
      hours: game.sleep.log[date]?.hours ?? 0,
      day: new Intl.DateTimeFormat(locale.value, { weekday: 'short' }).format(
        new Date(y, m - 1, d),
      ),
    }
  }),
)
</script>

<style lang="scss" scoped>
.big {
  font-size: clamp(44px, 12vw, 60px);
  line-height: 0.95;
}
.wake {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 8px 8px 20px;
  border-radius: 20px;
  background: var(--wash);
  font-weight: 700;
  input {
    min-width: 0;
    min-height: 60px;
    padding: 0 14px;
    border: 0;
    border-radius: 14px;
    background: var(--bg);
    color: var(--ink);
    font-family: var(--display);
    font-weight: 800;
    font-size: clamp(32px, 10vw, 40px);
  }
}
.beds {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.bed {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 16px 8px;
  border: 0;
  border-radius: 20px;
  background: var(--wash);
  color: var(--ink);
  font: inherit;
  line-height: 1.25;
  cursor: pointer;
  strong {
    font-family: var(--display);
    font-size: 58px;
    line-height: 1;
  }
  &[aria-checked='true'] {
    box-shadow: 0 0 0 4px var(--mark);
  }
}
.moons {
  display: flex;
  gap: 4px;
  svg {
    width: 16px;
  }
}
.line {
  list-style: none;
  margin: 4px 0 0;
  padding: 0;
  li {
    position: relative;
  }
  li:not(:last-child)::before {
    content: '';
    position: absolute;
    left: 78px;
    top: 30px;
    bottom: -30px;
    width: 3px;
    background: var(--line);
  }
  button,
  .end {
    position: relative;
    display: grid;
    grid-template-columns: 56px 34px minmax(0, 1fr);
    gap: 7px;
    align-items: center;
    width: 100%;
    min-height: 72px;
    padding: 6px 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    line-height: 1.35;
    text-align: start;
  }
  button {
    cursor: pointer;
  }
}
.time {
  font-weight: 750;
}
.knot {
  justify-self: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--bg);
  box-shadow: inset 0 0 0 3px var(--sub);
}
[aria-checked='true'] .knot,
.end .knot {
  background: var(--accent);
  color: var(--on-accent);
  box-shadow: none;
}
.night {
  padding: 44px 20px 48px;
  background: var(--wash);
}
.in {
  max-width: 680px;
  margin-inline: auto;
  display: grid;
  gap: 14px;
}
.step {
  display: flex;
  align-items: center;
  justify-content: space-between;
  strong {
    font-family: var(--display);
    font-size: 40px;
  }
  button {
    width: 56px;
    height: 56px;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--ink) 11%, transparent);
    color: var(--ink);
    font-size: 30px;
    line-height: 1;
    cursor: pointer;
    &:disabled {
      opacity: 0.4;
    }
  }
}
.quality {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  button {
    flex: 1 0 auto;
    min-height: 46px;
    padding: 0 12px;
    border: 0;
    border-radius: 12px;
    background: color-mix(in srgb, var(--ink) 11%, transparent);
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    cursor: pointer;
    &[aria-checked='true'] {
      background: var(--accent);
      color: var(--on-accent);
      font-weight: 750;
    }
  }
}
.week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  text-align: center;
  font-size: 14px;
  line-height: 1.3;
  div {
    display: grid;
    gap: 3px;
  }
  .num {
    font-weight: 750;
    font-size: 16px;
  }
}
.fold {
  border-bottom: 1px solid var(--line);
  summary {
    min-height: 56px;
    display: flex;
    align-items: center;
    font-family: var(--display);
    font-weight: 800;
    font-size: 28px;
    cursor: pointer;
    &::after {
      content: '+';
      margin-inline-start: auto;
      color: var(--sub);
    }
  }
  &[open] summary::after {
    content: '−';
  }
  p {
    padding-bottom: 16px;
  }
}
</style>
