<template>
  <q-page class="trail">
    <header class="hud">
      <button
        type="button"
        class="stat"
        :aria-label="`${$t('trail.streak')}: ${game.streak.count}`"
        @click="info = true"
      >
        <q-icon :name="iStreak" size="22px" class="fire" :class="{ lit: game.streak.count }" />
        <span class="num">{{ game.streak.count }}</span>
      </button>
      <button
        type="button"
        class="stat"
        :aria-label="`${$t('trail.shields')}: ${game.streak.shields}`"
        @click="info = true"
      >
        <q-icon :name="isNinja ? iSmoke : iRest" size="22px" />
        <span class="num">{{ game.streak.shields }}</span>
      </button>
      <div class="stat alt" :aria-label="`${$t('trail.altitude')}: ${game.altitude}`">
        <q-icon :name="iTrail" size="22px" />
        <span class="num">{{ $t('common.m', { n: game.altitude }) }}</span>
      </div>
    </header>

    <div ref="scene" class="scene">
      <TrailMap :done="game.done" :resting="game.waiting && !settings.freePace" @pick="pick" />
    </div>

    <q-btn
      v-show="far"
      round
      unelevated
      class="locate"
      :icon="iLocate"
      :aria-label="$t('trail.toToday')"
      @click="center('smooth')"
    />

    <section class="card">
      <div v-if="game.testDue && !game.finished" class="testdue">
        <router-link to="/test"
          >{{ $t('trail.testDue') }}<q-icon :name="iChevron" size="22px"
        /></router-link>
      </div>
      <div class="row">
        <div class="what">
          <h2>{{ head.title }}</h2>
          <p class="sub">{{ head.text }}</p>
        </div>
        <button type="button" class="missions" @click="missions = true">
          <span class="num count">{{ questsDone }}/3</span>
          <span>{{ $t('trail.missions') }}</span>
        </button>
      </div>
      <q-btn
        no-caps
        unelevated
        class="btn full"
        :class="{ quiet: head.quiet }"
        :label="head.cta"
        @click="$router.push(head.to)"
      />
    </section>

    <q-dialog v-model="missions" position="bottom">
      <div class="sheet stack">
        <h2>{{ $t('trail.missions') }}</h2>
        <p class="sub">{{ $t('trail.missionsText', { n: XP.quest }) }}</p>
        <DailyTasks />
        <q-btn v-close-popup no-caps unelevated class="btn quiet" :label="$t('common.close')" />
      </div>
    </q-dialog>

    <q-dialog v-model="info" position="bottom">
      <div class="sheet stack">
        <h2>{{ $t('trail.streak') }}: {{ game.streak.count }}</h2>
        <p>{{ $t('trail.streakText') }}</p>
        <q-btn v-close-popup no-caps unelevated class="btn" :label="$t('common.ok')" />
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import DailyTasks from '@/components/DailyTasks.vue'
import TrailMap from '@/components/TrailMap.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { useSkin } from '@/composables/useSkin'
import { reducedMotion } from '@/composables/useClock'
import { PLAN, buildDay, isGuardian, stageOf, totalSecs } from '@/data/plan'
import { FOES, XP } from '@/data/rewards'
import { iChevron, iLocate, iRest, iSmoke, iStreak, iTrail } from '@/icons'

const $q = useQuasar()
const { t } = useI18n()
const router = useRouter()
const game = useGame()
const settings = useSettings()
const { isNinja } = useSkin()

const missions = ref(false)
const info = ref(false)
const scene = ref(null)
const far = ref(false)

const questsDone = computed(() => game.todayQuests.filter((q) => q.done).length)
const minutes = computed(() => Math.round(totalSecs(buildDay(game.current, game.profile)) / 60))

const head = computed(() => {
  const n = game.current
  if (game.finished) {
    return {
      title: t('trail.summit'),
      text: t('trail.summitText'),
      cta: t('dojo.free'),
      to: '/body',
      quiet: false,
    }
  }
  if (game.waiting && !settings.freePace) {
    return {
      title: t('trail.waiting', { n }),
      text: t('trail.waitingText'),
      cta: t('trail.openDay', { n: n - 1 }),
      to: `/day/${n - 1}`,
      quiet: true,
    }
  }
  const name = isGuardian(n)
    ? t(`foes.${FOES[stageOf(n) - 1]}.name`)
    : t(`types.${PLAN[n - 1].type}`)
  return {
    title: name,
    text: `${t('common.day', { n })}, ${t('common.min', { n: minutes.value })}`,
    cta: t('trail.startDay', { n }),
    to: `/day/${n}`,
  }
})

function pick(day) {
  if (day <= game.current) router.push(`/day/${day}`)
  else $q.notify({ message: t('trail.locked', { n: day - 1 }), color: 'dark' })
}

const target = () => scene.value?.querySelector(`[data-day="${game.current}"]`)
function center(behavior = 'auto') {
  const box = target()?.getBoundingClientRect()
  if (!box) return
  const top = window.scrollY + box.top - window.innerHeight * 0.42
  window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : behavior })
}
function onScroll() {
  const y = target()?.getBoundingClientRect().top ?? 0
  far.value = y < -40 || y > window.innerHeight - 200
}
onMounted(async () => {
  window.addEventListener('scroll', onScroll, { passive: true })
  await nextTick()
  requestAnimationFrame(() => {
    center()
    onScroll()
  })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<style lang="scss" scoped>
.trail {
  overflow-x: clip;
  padding-top: var(--head-h);
}
.hud {
  position: sticky;
  z-index: 10;
  top: var(--head-h);
  height: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding-inline: 16px;
  > * {
    margin-top: 10px;
  }
}
.stat {
  display: flex;
  align-items: center;
  gap: 3px;
  min-height: 44px;
  padding: 0 14px 0 10px;
  border: 0;
  border-radius: 99px;
  background: var(--bg);
  color: var(--ink);
  font: inherit;
  font-weight: 750;
}
button.stat {
  cursor: pointer;
}
.fire {
  color: var(--sub);
  &.lit {
    color: var(--mark);
  }
}
.scene {
  overflow: hidden;
  // the colour of the forest, for the strips that are still loading and the ground below
  --ground: #1c2c12;
  background: var(--ground);
  body.body--dark & {
    --ground: #0b1018;
  }
  padding-bottom: 210px;
}
.card {
  position: fixed;
  z-index: 20;
  left: 50%;
  bottom: var(--nav-h);
  transform: translateX(-50%);
  width: 100%;
  max-width: 560px;
  padding: 16px 20px 18px;
  display: grid;
  gap: 14px;
  background: var(--bg);
  border-radius: 24px 24px 0 0;
}
.row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.what {
  flex: 1;
  min-width: 0;
}
.full {
  width: 100%;
}
.missions {
  flex: none;
  max-width: 108px;
  display: grid;
  justify-items: center;
  gap: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: 14px;
  background: var(--wash);
  color: var(--ink);
  font: inherit;
  font-size: 13px;
  line-height: 1.15;
  font-weight: 650;
  cursor: pointer;
}
.count {
  font-family: var(--display);
  font-size: 26px;
  font-weight: 800;
  line-height: 1;
}
.testdue a {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 44px;
  margin: -4px 0;
  color: var(--ink);
  font-weight: 700;
  text-decoration: none;
  border-bottom: 1px solid var(--line);
}
.locate {
  position: fixed;
  z-index: 15;
  right: 16px;
  bottom: calc(var(--nav-h) + 210px);
  background: var(--bg);
  color: var(--ink);
}
// a phone on its side: the map on the left, the card on the right
@media (max-height: 480px) and (min-width: 600px) {
  .scene {
    padding-bottom: 40px;
    :deep(.map) {
      margin-left: 0;
      max-width: calc(100% - 340px);
    }
  }
  .card {
    left: auto;
    right: 12px;
    bottom: calc(var(--nav-h) + 12px);
    transform: none;
    width: 316px;
    border-radius: 24px;
  }
  .locate {
    right: 344px;
    bottom: calc(var(--nav-h) + 16px);
  }
}
@media (min-width: 960px) and (min-height: 481px) {
  .card {
    left: calc(50% + var(--nav-w) / 2);
    bottom: 24px;
    border-radius: 24px;
  }
}
</style>
