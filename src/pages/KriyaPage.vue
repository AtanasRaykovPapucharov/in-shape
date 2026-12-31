<template>
  <q-page>
    <TopBar :title="word('one')" @back="back" />
    <template v-if="known">
      <section
        ref="stage"
        class="show studio"
        :class="{ fire }"
        :style="{ '--wall': scene.disc, '--dusk': scene.bg }"
      >
        <HeroFigure
          :pose="still"
          :play="play"
          mat
          turn
          :mat-color="fire ? EMBER_MAT : scene.bg"
          :label="nameOf(at)"
        />
      </section>
      <div class="wrap">
        <h1>{{ $t(`kriyas.${id}.name`) }}</h1>
        <p class="sub">{{ $t(`kriyas.${id}.when`) }}</p>
        <p class="text">{{ $t(`kriyas.${id}.text`) }}</p>

        <section class="section">
          <h2>{{ $t('kriya.order') }}</h2>
          <p v-if="swapped" class="sub">{{ $t('day.swapped') }}</p>
          <ol class="order">
            <li v-for="(s, i) in rows" :key="i" :class="{ now: i === at }">
              <button type="button" :aria-pressed="i === at" @click="pick(i)">
                <strong>{{ nameOf(i) }}</strong>
                <span class="num">{{ time(s) }}</span>
              </button>
              <router-link
                v-if="s.type !== 'breath' && !s.part"
                :to="`/exercises/${s.id}`"
                :aria-label="$t('kriya.see', { what: nameOf(i) })"
                ><q-icon :name="iInfo" size="24px"
              /></router-link>
            </li>
          </ol>
        </section>

        <section class="section">
          <h2>{{ $t('kriya.length') }}</h2>
          <div class="three" role="radiogroup" :aria-label="$t('kriya.length')">
            <button
              v-for="l in lengths"
              :key="l.id"
              type="button"
              class="option"
              role="radio"
              :aria-checked="length === l.id"
              @click="length = l.id"
            >
              <span
                >{{ $t(`kriya.lengths.${l.id}`) }}<br /><strong class="num">{{
                  $t('common.min', { n: l.minutes })
                }}</strong></span
              >
            </button>
          </div>
        </section>

        <section class="section beads">
          <h2>{{ $t('kriya.mala') }}</h2>
          <MalaBeads :days="days" />
          <p>{{ word(days >= BEADS ? 'malaDone' : 'malaText') }}</p>
          <p v-if="today" class="lit">
            <q-icon :name="iCheck" size="22px" />{{ $t('kriya.today') }}
          </p>
        </section>

        <section class="section care">
          <h2><q-icon :name="iCare" size="26px" /> {{ $t('dojo.care') }}</h2>
          <p>{{ word('care') }}</p>
          <p class="sub">
            {{ fire ? $t('fire.from') : $t('kriya.from', { what: $t(`kriyas.${id}.from`) }) }}
          </p>
        </section>
      </div>
      <footer class="cta">
        <q-btn no-caps unelevated class="btn" :label="word('start')" @click="start" />
      </footer>
    </template>
    <div v-else class="wrap stack">
      <h1>{{ $t('notFound.title') }}</h1>
      <q-btn no-caps unelevated class="btn" to="/spirit" :label="$t('common.back')" />
    </div>
  </q-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TopBar from '@/components/TopBar.vue'
import { goBack } from '@/router/back'
import HeroFigure from '@/components/HeroFigure.vue'
import MalaBeads from '@/components/MalaBeads.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { useSkin } from '@/composables/useSkin'
import { reducedMotion } from '@/composables/useClock'
import { useLabels } from '@/composables/useLabels'
import { useI18n } from 'vue-i18n'
import { BEADS, EMBER_MAT, LENGTHS, SETS, buildKriya } from '@/data/kriyas'
import { totalSecs } from '@/data/plan'
import { breathPose, keyPose, poseAt, previewAt, travel, travelSecs } from '@/figure/animate'
import { unlockAudio } from '@/audio/engine'
import { iCare, iCheck, iInfo } from '@/icons'

const route = useRoute()
const router = useRouter()
const game = useGame()
const session = useSession()
const { skin } = useSkin()
const { stepName } = useLabels()

const id = String(route.params.id)
const known = Object.hasOwn(SETS, id)
const fire = id === 'fire'
const { t } = useI18n()
/** The inner fire is not a kriya, so it speaks of itself in its own words. */
const word = (k) => t(`${fire ? 'fire' : 'kriya'}.${k}`)
const scene = computed(() => skin.value.scene[3])
const conditions = game.profile.conditions
const back = () => goBack(router, '/spirit')

const length = ref({ gentle: 'short', strong: 'long' }[game.profile.level] ?? 'usual')
const build = (l) => (known ? buildKriya(id, { length: l, conditions }) : [])
const steps = computed(() => build(length.value))
/** Both sides of an exercise are one row. */
const rows = computed(() => {
  const out = []
  for (const s of steps.value) {
    if (s.side === 2) out.at(-1).secs += s.secs
    else out.push({ ...s })
  }
  return out
})
const lengths = Object.keys(LENGTHS).map((l) => ({
  id: l,
  minutes: Math.round(totalSecs(build(l)) / 60),
}))
const swapped = known && SETS[id].some((k) => k.id && !steps.value.some((s) => s.id === k.id))
const nameOf = (i) => stepName(rows.value[i])
const time = (s) => `${Math.floor(s.secs / 60)}:${String(s.secs % 60).padStart(2, '0')}`

const days = computed(() => game.kriyas[id]?.days ?? 0)
const today = computed(() => days.value > 0 && game.kriyas[id].last === game.today)

// ---- the figure goes through the kriya on its own; a tap on a row stays with that movement
const REST = 8
const at = ref(0)
const stage = ref(null)
let stay = false
const keyOf = (s) => (s.type === 'breath' ? breathPose(s.id) : keyPose(s.id))
const still = computed(() => (known ? keyOf(rows.value[at.value]) : null))
const show = (s, secs) => ({
  glow: s.glow ?? 0,
  ...(s.type === 'breath'
    ? poseAt(s, secs)
    : { pose: previewAt(s.id, secs), breath: 0.5 + 0.5 * Math.sin(secs) }),
})
const run = { row: -1, since: 0, from: null, way: 0, last: null }
function play(now) {
  const s = rows.value[at.value]
  if (reducedMotion() || !now) return { pose: still.value, breath: 0.4, glow: s.glow ?? 0 }
  const first = show(s, 0).pose
  if (run.row !== at.value) {
    Object.assign(run, { row: at.value, since: now, from: run.last })
    run.way = run.from ? travelSecs(run.from, first) : 0
  }
  const secs = Math.max(0, now - run.since)
  const out =
    secs < run.way
      ? { pose: travel(run.from, first, secs, run.way), breath: 0.4, glow: s.glow ?? 0 }
      : show(s, secs - run.way)
  run.last = out.pose
  if (!stay && secs > run.way + REST) at.value = (at.value + 1) % rows.value.length
  return out
}
function pick(i) {
  stay = true
  at.value = i
  stage.value?.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' })
}

function start() {
  unlockAudio()
  session.startKriya(id, length.value)
  router.push('/train')
}
</script>

<style lang="scss" scoped>
.show {
  position: relative;
  height: min(50svh, 500px);
  overflow: hidden;
}
.fire {
  background: var(--ember);
}
.text {
  margin-top: 14px;
}
.order {
  margin: 0;
  padding: 0;
  list-style: none;
  li {
    display: flex;
    align-items: center;
    border-radius: 14px;
    &.now {
      background: var(--wash);
    }
  }
  button {
    flex: 1;
    min-width: 0;
    min-height: 52px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 14px;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    line-height: 1.25;
    text-align: start;
    cursor: pointer;
  }
  a {
    flex: none;
    width: 48px;
    height: 48px;
    display: grid;
    place-items: center;
    color: var(--sub);
  }
}
.three {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  .option {
    justify-content: center;
    padding: 10px 6px;
    text-align: center;
    line-height: 1.25;
  }
}
.beads {
  justify-items: center;
  text-align: center;
  p {
    max-width: 44ch;
  }
}
.lit {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
}
.cta {
  position: sticky;
  z-index: 2;
  bottom: 0;
  padding: 12px 20px calc(14px + env(safe-area-inset-bottom));
  background: var(--bg);
  display: grid;
  justify-items: center;
  .btn {
    width: 100%;
    max-width: 680px;
  }
}
</style>
