<template>
  <div
    v-if="step"
    class="player"
    :style="{
      background: fire ? '#2c1a24' : scene.bg,
      color: scene.ink,
      '--wall': scene.disc,
      '--dusk': scene.bg,
    }"
  >
    <header class="bar">
      <q-btn flat round :icon="iClose" :aria-label="$t('common.close')" @click="askLeave" />
      <div
        class="segments"
        role="img"
        :aria-label="$t('player.step', { n: run.index.value + 1, total: steps.length })"
      >
        <i v-for="(s, i) in steps" :key="i" :style="{ flexGrow: s.secs }">
          <b
            :style="{
              width: `${i < run.index.value ? 100 : i === run.index.value && run.phase.value === 'work' ? run.progress.value * 100 : 0}%`,
            }"
          />
        </i>
      </div>
      <q-btn
        flat
        round
        :icon="settings.music ? iSound : iMute"
        :aria-label="$t('player.sound')"
        :aria-pressed="settings.music"
        @click="settings.music = !settings.music"
      />
    </header>

    <div v-if="foe" class="duel">
      <FoeFigure :key="hits" :n="foe" :hit="hits > 0" class="rival" />
      <div class="power">
        <strong>{{ $t(`foes.${FOES[foe - 1]}.name`) }}</strong>
        <div
          class="hp"
          role="progressbar"
          :aria-label="$t('player.foePower')"
          :aria-valuenow="hp"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <b :style="{ width: `${hp}%` }" />
        </div>
      </div>
    </div>

    <div class="stage" :class="{ hands: mudra, fire }">
      <MudraMode v-if="mudra" class="mode" />
      <div class="arena">
        <BreathFlower
          v-if="step.type === 'breath' && step.id !== 'walk'"
          :level="figure.breath"
          class="flower"
        />
        <HandMudra
          v-if="mudra"
          :id="mudra"
          live
          turn
          class="palm"
          :class="{ flat: !settings.mudras3d }"
          :style="{ transform: `scale(${0.88 + 0.16 * figure.breath})` }"
        />
        <span v-if="showHand && !mudra" class="seal"><HandMudra :id="game.profile.mudra" /></span>
        <span v-if="foe && hits" :key="hits" class="shot">
          <ShurikenIcon v-if="isNinja" />
          <i v-else class="ball" />
        </span>
      </div>
      <HeroFigure
        v-if="!mudra"
        :pose="figure.pose"
        :breath="figure.breath"
        :glow="glow"
        :time="time"
        alive
        driven
        fit
        mat
        turn
        :mat-color="fire ? EMBER_MAT : scene.bg"
        class="figure"
        :label="title"
      />
      <q-btn
        v-if="started && run.phase.value === 'prep'"
        no-caps
        unelevated
        rounded
        class="skip"
        :label="$t('player.skipPrep')"
        @click="run.ready"
      />
    </div>

    <section class="panel">
      <div class="titles">
        <h1>{{ title }}</h1>
        <p class="sub">{{ detail }}</p>
      </div>
      <p class="cue num" aria-live="off">{{ cueText }}</p>
      <p class="hint">{{ hint }}</p>
      <div class="controls">
        <q-btn
          flat
          round
          size="18px"
          :icon="iPrev"
          :aria-label="$t('player.prevStep')"
          :disable="!started"
          @click="run.prev"
        />
        <q-btn
          unelevated
          round
          size="24px"
          class="main"
          :icon="run.paused.value ? iPlay : iPause"
          :aria-label="
            $t(!started ? 'player.begin' : run.paused.value ? 'player.play' : 'player.pause')
          "
          @click="toggle"
        />
        <q-btn
          flat
          round
          size="18px"
          :icon="iNext"
          :aria-label="$t('player.nextStep')"
          :disable="!started"
          @click="run.next"
        />
      </div>
    </section>

    <q-dialog v-model="leaving" @hide="onStay">
      <div class="sheet stack ask">
        <h2>{{ $t('player.leave') }}</h2>
        <p>{{ $t('player.leaveText') }}</p>
        <q-btn v-close-popup no-caps unelevated class="btn" :label="$t('player.stay')" />
        <q-btn no-caps unelevated class="btn quiet" :label="$t('player.quit')" @click="quit" />
      </div>
    </q-dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeMount, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BreathFlower from '@/components/BreathFlower.vue'
import HandMudra from '@/components/HandMudra.vue'
import MudraMode from '@/components/MudraMode.vue'
import FoeFigure from '@/components/FoeFigure.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import ShurikenIcon from '@/components/ShurikenIcon.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { useSettings } from '@/stores/settings'
import { reducedMotion, useClock } from '@/composables/useClock'
import { useLabels } from '@/composables/useLabels'
import { useMusic } from '@/composables/useMusic'
import { useRunner } from '@/composables/useRunner'
import { useSkin } from '@/composables/useSkin'
import { useWakeLock } from '@/composables/useWakeLock'
import { isGuardian, stageOf } from '@/data/plan'
import { EMBER_MAT } from '@/data/kriyas'
import { FOES } from '@/data/rewards'
import P from '@/figure/poses'
import { leaveTo } from '@/router/back'
import { breathAt, joinIn, poseAt, sunAt, travel, travelSecs, wordAt } from '@/figure/animate'
import { buzz, cue, hush, say, unlockAudio } from '@/audio/engine'
import { iClose, iMute, iNext, iPause, iPlay, iPrev, iSound } from '@/icons'

const router = useRouter()
const { t } = useI18n()
const game = useGame()
const session = useSession()
const settings = useSettings()
const music = useMusic()
const { skin, isNinja } = useSkin()
const { list, stepName } = useLabels()
const time = useClock(0.6)
useWakeLock()

const steps = session.steps
onBeforeMount(() => {
  if (!steps.length) router.replace('/')
})

const started = ref(false)
const leaving = ref(false)
const hits = ref(0)
let quitting = false
let lastCue = ''
/** Where the body is in the picture, and the way it takes from there into a new step. */
let shown = P.mountain
let from = P.mountain
let entry = null
let before = 0

const stage = stageOf(session.day ?? game.current)
const scene = computed(() => skin.value.scene[stage - 1])
const foe = session.kind === 'day' && isGuardian(session.day) ? stage : 0

const fire = session.kriya === 'fire'

const run = useRunner(steps, (event, s) => {
  if (event === 'prep' || (event === 'work' && s.type === 'flow')) {
    if (foe && run.index.value > before) hits.value++
    before = run.index.value
  }
  if (event === 'prep') from = shown
  if (event === 'work') entry = reducedMotion() ? null : joinIn(shown, s)
  if (event === 'prep') {
    lastCue = ''
    const more = s.part ? t(`fire.parts.${s.part}.text`) : s.side ? t(`player.side${s.side}`) : ''
    speak(stepName(s) + (more && `. ${more}`))
  }
  if (event === 'work') {
    lastCue = ''
    ring('bell')
    pulse([60])
    guide()
  }
  if (event === 'second') {
    guide()
    const counting = run.phase.value === 'prep' || ['hold', 'move'].includes(s.type)
    if (counting && run.left.value <= 3 && run.left.value > 0) ring('tick', 0.4)
  }
  if (event === 'done') complete()
})
const step = computed(() => run.step.value)

const ring = (id, level) => settings.cues && cue(id, level)
const pulse = (p) => settings.haptics && buzz(p)
const speak = (text) => settings.voice && say(text, settings.lang)

/** What to do with the breath right now, for steps that guide it. */
const breathing = computed(() => {
  if (!step.value || run.phase.value !== 'work') return null
  if (step.value.type === 'breath') {
    const at = breathAt(step.value.phases, run.elapsed.value)
    return {
      key: `${at.round}-${at.index}`,
      word: at.phase.k,
      side: at.phase.side,
      left: at.left,
      round: at.round,
      secs: at.phase.s,
    }
  }
  if (step.value.type === 'flow') {
    const at = sunAt(run.elapsed.value, step.value.round)
    return { key: `s${at.index}`, word: at.cue, secs: 5 }
  }
  if (step.value.type === 'move') {
    // a mantra is never spoken by the voice of the phone
    const at = wordAt(step.value.id, run.elapsed.value)
    if (at)
      return {
        key: `w${at.n}`,
        word: at.word,
        secs: at.beat,
        silent: ['sat', 'nam'].includes(at.word),
      }
  }
  return null
})
/** Speaks and buzzes once per breathing phase. */
function guide() {
  const b = breathing.value
  if (!b || b.key === lastCue) return
  lastCue = b.key
  if (b.secs >= 3 && !b.silent)
    speak(t(`player.${b.word}`) + (b.side ? `, ${t(`player.${b.side}`)}` : ''))
  if (b.secs > 2 && ['in', 'inhale', 'sat'].includes(b.word)) pulse(35)
}

const figure = computed(() => {
  const s = step.value
  if (!started.value) {
    shown = poseAt(s, 0).pose
    return { pose: shown, breath: 0.4 + 0.4 * Math.sin(time.value) }
  }
  if (run.phase.value === 'prep') {
    const target = poseAt(s, 0).pose
    const secs = Math.min(travelSecs(from, target), run.length.value)
    shown = reducedMotion() ? target : travel(from, target, run.elapsed.value, secs)
    return { pose: shown, breath: 0.3 }
  }
  const now = poseAt(s, run.elapsed.value)
  if (entry && run.elapsed.value < entry.secs)
    now.pose = travel(entry.from, entry.to, run.elapsed.value, entry.secs)
  shown = now.pose
  return now
})
/** The inner fire: during the way into a step it already burns as it will there. */
const glow = computed(() => (started.value ? (step.value.glow ?? 0) : 0))
/** The chosen hand gesture, for techniques that leave the hands free. */
const showHand = computed(
  () =>
    step.value.type === 'breath' &&
    !step.value.part &&
    ['full', 'even', 'longExhale', 'box'].includes(step.value.id),
)
const hp = computed(() => Math.max(0, Math.round((1 - run.overall.value) * 100)))

/** Holding a mudra: the hand itself takes the stage. */
const mudra = session.kind === 'mudra' ? game.profile.mudra : ''
const title = computed(() => (mudra ? t(`mudras.${mudra}.name`) : stepName(step.value)))
const detail = computed(() => {
  const s = step.value
  if (s.side) return t(`player.side${s.side}`)
  if (s.type === 'flow') return t('player.round', { n: s.round, total: s.rounds })
  if (s.type === 'breath')
    return t('player.ofBreaths', {
      n: Math.min(s.cycles, (breathing.value?.round ?? 0) + 1),
      total: s.cycles,
    })
  // the big letters say the word of the movement, so the time goes here
  if (breathing.value) return clock.value
  return t(`ex.${s.id}.alias`)
})
const clock = computed(() => {
  const l = run.left.value
  return `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`
})
const cueText = computed(() => {
  if (!started.value)
    return `${step.value.secs >= 120 ? t('common.min', { n: Math.round(totalWork / 60) }) : t('player.getReady')}`
  if (run.phase.value === 'prep') return `${t('player.getReady')} ${run.left.value}`
  const b = breathing.value
  if (b) return b.left ? `${t(`player.${b.word}`)} ${b.left}` : t(`player.${b.word}`)
  return clock.value
})
const hint = computed(() => {
  const s = step.value
  if (mudra) return t(`mudras.${mudra}.${started.value ? 'use' : 'how'}`)
  if (!started.value) return `${t('player.soundHint')} ${t('player.safety')}`
  if (s.part) return t(`fire.parts.${s.part}.text`)
  if (s.type === 'breath') {
    const side = breathing.value?.side
    return side ? t(`player.${side}`) : t(`breaths.${s.id}.text`)
  }
  const care = `ex.${s.id}.steps`
  const lines = list(care)
  if (run.phase.value === 'prep') return lines[0]
  if (s.type === 'flow') return lines[1]
  const i = Math.floor(run.elapsed.value / 9)
  return i < lines.length ? lines[i] : t('player.focus', { what: t(`ex.${s.id}.focus`) })
})
const totalWork = steps.reduce((a, s) => a + s.secs, 0)

function toggle() {
  unlockAudio()
  if (!started.value) {
    started.value = true
    music.start()
    shown = poseAt(steps[0], 0).pose
    run.enter(0)
    run.play()
    return
  }
  if (!run.paused.value) hush()
  run.toggle()
}

function complete() {
  hush()
  ring('finish', 0.7)
  pulse([80, 60, 80, 60, 160])
  const worked = run.worked.value
  const secs = run.secsWorked.value
  const sum = (type) => steps.reduce((a, s, i) => a + (s.type === type ? worked[i] : 0), 0)
  if (['day', 'kriya'].includes(session.kind) && secs < totalWork * 0.5)
    session.result = { tooShort: true }
  else if (secs < 10) session.result = { tooShort: true }
  else {
    session.result = game.finishSession({
      kind: session.kind,
      day: session.day,
      short: session.short,
      kriya: session.kriya,
      secs,
      breathSecs: Math.round(sum('breath')),
      sunRounds: steps.filter((s, i) => s.type === 'flow' && worked[i] >= s.secs * 0.8).length,
    })
  }
  quitting = true
  router.replace('/finish')
}

let resume = false
function askLeave() {
  if (!started.value) return quit()
  resume = !run.paused.value
  run.pause()
  hush()
  leaving.value = true
}
function onStay() {
  if (resume && !quitting) run.play()
  resume = false
}
function quit() {
  quitting = true
  leaving.value = false
  leaveTo(router, session.back)
}
onBeforeRouteLeave(() => {
  if (quitting || !started.value || !steps.length) return true
  askLeave()
  return false
})

function onKey(e) {
  if (e.key !== ' ' || leaving.value || e.target.closest?.('button')) return
  e.preventDefault()
  toggle()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  hush()
})
</script>

<style lang="scss" scoped>
.player {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.night .main {
  background: #39447f;
  color: #fff;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: calc(8px + env(safe-area-inset-top)) 10px 8px;
}
.segments {
  flex: 1;
  display: flex;
  gap: 3px;
  i {
    flex: 1 1 0;
    min-width: 3px;
    height: 6px;
    border-radius: 3px;
    background: color-mix(in srgb, currentColor 28%, transparent);
    overflow: hidden;
  }
  b {
    display: block;
    height: 100%;
    background: currentColor;
  }
}
.duel {
  position: absolute;
  z-index: 2;
  top: calc(66px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  width: min(100% - 40px, 480px);
  display: flex;
  gap: 12px;
  align-items: center;
}
.rival {
  flex: none;
  width: 72px;
  height: 72px;
}
.power {
  flex: 1;
  display: grid;
  gap: 6px;
}
.hp {
  height: 12px;
  border-radius: 6px;
  background: color-mix(in srgb, currentColor 25%, transparent);
  overflow: hidden;
  b {
    display: block;
    height: 100%;
    border-radius: 6px;
    background: var(--accent);
    transition: width 0.4s;
  }
}
.stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  container-type: size;
  background: radial-gradient(
    ellipse 80% 66% at 50% 46%,
    color-mix(in srgb, var(--wall) 88%, #fff),
    color-mix(in srgb, var(--wall) 55%, var(--dusk)) 64%,
    var(--dusk)
  );
  &.hands {
    background: radial-gradient(circle at 50% 46%, #2c2f7a, #12123a 72%);
  }
  &.fire {
    --accent: #ff9a4d;
    background: var(--ember);
  }
}
.duel + .stage {
  margin-top: 78px;
}
.arena {
  position: relative;
  width: min(88cqw, 92cqh, 520px);
  aspect-ratio: 1;
}
.figure {
  position: absolute;
  inset: 0;
}
.palm {
  position: absolute;
  inset: 8%;
  width: 84%;
  height: 84%;
  &.flat {
    inset: 17%;
    width: 66%;
    height: 66%;
  }
}
.mode {
  position: absolute;
  z-index: 2;
  right: 12px;
  top: 12px;
}
/* over the picture, so that nothing moves when it goes away */
.skip {
  position: absolute;
  z-index: 2;
  left: 12px;
  bottom: 12px;
  min-height: 44px;
  padding: 0 20px;
  font-size: 16px;
  background: var(--bg);
  color: var(--ink);
  font-weight: 700;
}
.flower {
  position: absolute;
  inset: -8%;
  width: 116%;
  height: 116%;
}
.seal {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 21%;
  padding: 3% 3.5%;
  border-radius: 50%;
  background: #14143c;
}
.shot {
  position: absolute;
  left: 50%;
  top: 40%;
  width: 30px;
  height: 30px;
  color: var(--accent);
  opacity: 0;
  animation: shot 0.55s ease-in;
}
.ball {
  display: block;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #fff;
}
@keyframes shot {
  from {
    opacity: 1;
  }
  to {
    opacity: 1;
    transform: translate(-150px, -220px) rotate(-720deg);
  }
}
.panel {
  flex: none;
  padding: 20px 20px calc(18px + env(safe-area-inset-bottom));
  background: var(--bg);
  color: var(--ink);
  border-radius: 26px 26px 0 0;
  text-align: center;
  display: grid;
  gap: 8px;
  justify-items: center;
}
h1 {
  font-size: 34px;
  line-height: 1;
}
.cue {
  font-family: var(--display);
  font-weight: 800;
  font-size: 54px;
  line-height: 1;
  min-height: 54px;
}
.hint {
  min-height: 78px;
  max-width: 46ch;
  line-height: 1.45;
}
.controls {
  display: flex;
  align-items: center;
  gap: 26px;
}
.main {
  background: var(--accent);
  color: var(--on-accent);
}
.ask {
  border-radius: 24px !important;
}
@media (max-height: 640px) {
  .cue {
    font-size: 40px;
    min-height: 40px;
  }
  .hint {
    min-height: 52px;
    font-size: 15px;
  }
}
@media (min-width: 960px) and (min-height: 640px) {
  .panel {
    justify-self: center;
    align-self: center;
    width: 640px;
  }
}
@media (orientation: landscape) and (max-height: 520px) {
  .player {
    display: grid;
    grid-template: auto 1fr / 1fr 1fr;
  }
  .bar {
    grid-column: 1 / -1;
  }
  .panel {
    border-radius: 26px 0 0 0;
    align-content: center;
  }
  .duel {
    left: 25%;
    width: 46%;
  }
}
</style>
