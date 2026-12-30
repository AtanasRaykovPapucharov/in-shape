<template>
  <q-page>
    <TopBar :title="e ? $t(`dojo.cats.${e.cat}`) : ''" @back="$router.back()" />
    <template v-if="e">
      <section class="show" :style="{ background: scene.bg }">
        <div class="disc" :style="{ background: scene.disc }" />
        <HeroFigure :pose="keyPose(id)" :play="play" class="figure" :label="$t(`ex.${id}.name`)" />
      </section>
      <div class="wrap">
        <h1>{{ $t(`ex.${id}.name`) }}</h1>
        <p class="sub alias">{{ $t(`ex.${id}.alias`) }}</p>

        <div class="section">
          <h2>{{ $t('dojo.how') }}</h2>
          <ol class="steps">
            <li v-for="(s, i) in list(`ex.${id}.steps`)" :key="i">{{ s }}</li>
          </ol>
        </div>
        <div class="section">
          <h2>{{ $t('dojo.good') }}</h2>
          <p>{{ $t(`ex.${id}.good`) }}</p>
          <p>
            {{ $t('dojo.focusOn') }}: <strong>{{ $t(`ex.${id}.focus`) }}</strong>
          </p>
        </div>
        <div v-if="$te(`ex.${id}.care`)" class="section care">
          <h2><q-icon :name="iCare" size="26px" /> {{ $t('dojo.care') }}</h2>
          <p>{{ $t(`ex.${id}.care`) }}</p>
        </div>
        <p v-if="e.book" class="sub book">{{ $t('dojo.book') }}</p>
      </div>
      <footer class="cta">
        <p v-if="risky" class="sub">{{ $t('dojo.avoid') }}</p>
        <q-btn
          no-caps
          unelevated
          class="btn"
          :class="{ quiet: !open || risky }"
          :disable="!open || risky"
          :label="open ? $t('dojo.practice') : $t('dojo.locked', { n: FIRST_DAY[id] })"
          @click="start"
        />
      </footer>
    </template>
    <div v-else class="wrap stack">
      <h1>{{ $t('notFound.title') }}</h1>
      <q-btn no-caps unelevated class="btn" to="/body" :label="$t('common.back')" />
    </div>
  </q-page>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TopBar from '@/components/TopBar.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { useSkin } from '@/composables/useSkin'
import { reducedMotion } from '@/composables/useClock'
import { useLabels } from '@/composables/useLabels'
import { EXERCISES } from '@/data/exercises'
import { FIRST_DAY, safeExercise } from '@/data/plan'
import { keyPose, previewAt } from '@/figure/animate'
import { unlockAudio } from '@/audio/engine'
import { iCare } from '@/icons'

const route = useRoute()
const router = useRouter()
const game = useGame()
const session = useSession()
const { skin } = useSkin()
const { list } = useLabels()

const id = computed(() => String(route.params.id))
const e = computed(() => (Object.hasOwn(EXERCISES, id.value) ? EXERCISES[id.value] : null))
const scene = computed(() => skin.value.scene[2])
const play = computed(() => {
  if (reducedMotion()) return () => ({ pose: keyPose(id.value) })
  return (t) => ({ pose: previewAt(id.value, t), breath: 0.5 + 0.5 * Math.sin(t) })
})
const open = computed(() => game.isOpen.exercise(id.value))
const risky = computed(() => safeExercise(id.value, game.profile.conditions) !== id.value)

function start() {
  unlockAudio()
  session.exercise(id.value)
  router.push('/train')
}
</script>

<style lang="scss" scoped>
.show {
  position: relative;
  height: min(48vh, 380px);
  display: grid;
  place-items: center;
  overflow: hidden;
}
.disc {
  position: absolute;
  height: 88%;
  aspect-ratio: 1;
  border-radius: 50%;
}
.figure {
  position: absolute;
  height: 74%;
  width: 90%;
}
.alias {
  margin-top: 4px;
}
.steps {
  margin: 0;
  padding-inline-start: 24px;
  display: grid;
  gap: 8px;
}
.book {
  margin-top: 32px;
}
.cta {
  position: sticky;
  bottom: 0;
  padding: 12px 20px calc(14px + env(safe-area-inset-bottom));
  background: var(--bg);
  display: grid;
  gap: 8px;
  justify-items: center;
  text-align: center;
  .btn {
    width: 100%;
    max-width: 680px;
  }
}
</style>
