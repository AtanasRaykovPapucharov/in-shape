<template>
  <q-page>
    <TopBar :title="$t('common.day', { n: day })" @back="$router.push('/trail')" />
    <div v-if="!valid" class="wrap stack">
      <h1>{{ $t('day.notYet', { n: day }) }}</h1>
      <p>{{ $t('day.notYetText') }}</p>
      <q-btn no-caps unelevated class="btn" to="/trail" :label="$t('day.toTrail')" />
    </div>
    <template v-else>
      <section class="hero" :style="{ background: scene.bg, color: scene.ink }">
        <div class="text">
          <h1>{{ foe ? $t(`foes.${foe}.name`) : $t(`types.${plan.type}`) }}</h1>
          <p>{{ foe ? $t(`foes.${foe}.taunt`) : $t(`typeText.${plan.type}`) }}</p>
          <p v-if="foe">{{ $t('typeText.guardian') }}</p>
          <p class="meta num">{{ $t('common.min', { n: minutes }) }}</p>
        </div>
        <div class="pic" :class="{ duel: foe }">
          <div class="disc" :style="{ background: scene.disc }" />
          <FoeFigure v-if="foe" :n="stage" :beaten="done" turn class="rival" />
          <HeroFigure v-else :pose="keyPose(mainId)" alive fit turn :sway="8" class="figure" />
        </div>
      </section>

      <div class="wrap">
        <div v-if="mayShort" class="size" role="radiogroup" :aria-label="$t('kriya.length')">
          <button
            v-for="o in sizes"
            :key="o.short"
            type="button"
            class="option"
            role="radio"
            :aria-checked="short === o.short"
            @click="short = o.short"
          >
            <span
              >{{ $t(o.short ? 'day.short' : 'day.whole') }}<br /><strong class="num">{{
                $t('common.min', { n: o.minutes })
              }}</strong></span
            >
          </button>
        </div>
        <p v-if="short" class="sub note after">{{ $t('day.shortText') }}</p>
        <p v-if="done && game.days[day].short" class="sub note after">{{ $t('day.wasShort') }}</p>
        <p v-if="foe && !done && can" class="sub note after">
          {{ $t('day.foeShort') }} <router-link to="/spirit">{{ $t('day.toSpirit') }}</router-link>
        </p>
        <h2>{{ $t('day.contents') }}</h2>
        <p v-if="aims.length" class="sub note">
          {{
            aims.length === GOALS.length
              ? $t('day.aimsAll')
              : $t('day.aims', { what: aims.join(', ') })
          }}
          <router-link to="/settings#goals">{{ $t('day.aimsChange') }}</router-link>
        </p>
        <p v-if="swapped" class="sub note">{{ $t('day.swapped') }}</p>
        <ol class="list">
          <li v-for="(g, i) in groups" :key="i">
            <span class="thumb"><HeroFigure :pose="g.pose" fit /></span>
            <span class="name"
              ><strong>{{ g.name }}</strong
              ><span class="sub num">{{ g.info }}</span></span
            >
            <span v-if="g.goal" class="aim"
              ><q-icon :name="GOAL_ICONS[g.goal]" size="20px" />{{
                $t(`welcome.goals.${g.goal}`)
              }}</span
            >
          </li>
        </ol>

        <section v-if="opens.length && !done" class="section">
          <h2>{{ $t('day.opens') }}</h2>
          <ul class="opens">
            <li v-for="o in opens" :key="o">{{ o }}</li>
          </ul>
        </section>

        <section v-if="tip" class="section">
          <h2>{{ $t('day.scroll') }}</h2>
          <TipCard v-if="done" :n="tip" />
          <p v-else class="sub">{{ $t('day.scrollLocked') }}</p>
        </section>
      </div>

      <footer class="cta">
        <q-btn
          no-caps
          unelevated
          class="btn"
          :class="{ quiet: !can }"
          :disable="!can"
          :label="
            can
              ? done
                ? $t('day.again')
                : $t('trail.startDay', { n: day })
              : $t('trail.waiting', { n: day })
          "
          @click="start"
        />
      </footer>
    </template>
  </q-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import TopBar from '@/components/TopBar.vue'
import TipCard from '@/components/TipCard.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import FoeFigure from '@/components/FoeFigure.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { useSession } from '@/stores/session'
import { useSkin } from '@/composables/useSkin'
import { useLabels } from '@/composables/useLabels'
import {
  DAYS,
  GOALS,
  PLAN,
  buildDay,
  buildShort,
  isGuardian,
  stageOf,
  totalSecs,
} from '@/data/plan'
import { FOES, scrollFor, unlocksAt } from '@/data/rewards'
import { breathPose, keyPose } from '@/figure/animate'
import { unlockAudio } from '@/audio/engine'
import { GOAL_ICONS } from '@/icons'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const game = useGame()
const settings = useSettings()
const session = useSession()
const { skin } = useSkin()
const { stepName, unlockName } = useLabels()

const day = computed(() => Number(route.params.day))
const valid = computed(() => day.value >= 1 && day.value <= DAYS && day.value <= game.done + 1)
const plan = computed(() => PLAN[day.value - 1])
const stage = computed(() => stageOf(day.value))
const scene = computed(() => skin.value.scene[stage.value - 1])
const foe = computed(() => (isGuardian(day.value) ? FOES[stage.value - 1] : null))
const done = computed(() => Boolean(game.days[day.value]))
const can = computed(() => game.canStart(day.value, settings.freePace))
const whole = computed(() => buildDay(day.value, game.profile))
const brief = computed(() => buildShort(day.value, game.profile))
const minutesOf = (list) => Math.round(totalSecs(list) / 60)
/** For a hard day: offered when it really saves time, but never instead of a trial. */
const mayShort = computed(
  () =>
    can.value && !done.value && !foe.value && minutesOf(whole.value) - minutesOf(brief.value) >= 2,
)
const wish = ref(false)
const short = computed({ get: () => wish.value && mayShort.value, set: (v) => (wish.value = v) })
const sizes = computed(() => [
  { short: false, minutes: minutesOf(whole.value) },
  { short: true, minutes: minutesOf(brief.value) },
])
const steps = computed(() => (short.value ? brief.value : whole.value))
const minutes = computed(() => minutesOf(steps.value))
const tip = computed(() => scrollFor(day.value))
const opens = computed(() => unlocksAt(day.value).map(unlockName))

const mainId = computed(() => {
  const ids = steps.value.filter((s) => s.type !== 'breath' && s.id !== 'savasana').map((s) => s.id)
  return (
    { flow: ids.find((i) => i === 'sun') }[plan.value.type] ??
    ids[Math.floor(ids.length / 2)] ??
    'savasana'
  )
})
const swapped = computed(() => {
  const usual = new Set(buildDay(day.value, { ...game.profile, conditions: [] }).map((s) => s.id))
  const mine = new Set(whole.value.map((s) => s.id))
  return usual.size !== mine.size || [...mine].some((id) => !usual.has(id))
})

/** What the plan leans towards. */
const aims = computed(() => game.profile.goals.map((g) => t(`welcome.goals.${g}`).toLowerCase()))

/** Steps folded into one row per exercise. */
const groups = computed(() => {
  const out = []
  for (const s of steps.value) {
    const last = out[out.length - 1]
    if (last && last.id === s.id && last.type === s.type) continue
    out.push({
      id: s.id,
      type: s.type,
      goal: s.goal,
      name: stepName(s),
      pose: s.type === 'breath' ? breathPose(s.id) : keyPose(s.id),
      info: s.rounds
        ? t('day.rounds', { n: s.rounds }, s.rounds)
        : s.side
          ? t('day.perSide', { n: s.secs })
          : s.secs >= 120 && s.secs % 60 === 0
            ? t('common.min', { n: s.secs / 60 })
            : t('common.sec', { n: s.secs }),
    })
  }
  return out
})

function start() {
  unlockAudio()
  session.startDay(day.value, short.value)
  router.push('/train')
}
</script>

<style lang="scss" scoped>
.hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 28px max(20px, calc(50% - 340px));
  min-height: 300px;
  overflow: hidden;
}
.text {
  display: grid;
  gap: 10px;
  position: relative;
  z-index: 1;
}
.meta {
  font-weight: 750;
}
.pic {
  position: relative;
  height: 220px;
}
.disc {
  position: absolute;
  left: 50%;
  top: 50%;
  width: min(100%, 230px);
  aspect-ratio: 1;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}
.figure {
  position: absolute;
  inset: 0 -4%;
  width: 108%;
  height: 100%;
}
.rival {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.note {
  margin-top: 6px;
}
.after {
  margin-bottom: 22px;
}
.size {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 26px;
  .option {
    justify-content: center;
    padding: 10px 6px;
    text-align: center;
    line-height: 1.25;
  }
  & + .after {
    margin-top: -14px;
  }
}
.list {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  li {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 0;
    border-bottom: 1px solid var(--line);
  }
  .name {
    display: grid;
    line-height: 1.3;
    min-width: 0;
  }
}
.aim {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-inline-start: auto;
  max-width: 40%;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.2;
  .q-icon {
    flex: none;
    color: var(--mark);
  }
}
.note a {
  color: var(--ink);
  font-weight: 650;
}
.thumb {
  flex: none;
  width: 92px;
  height: 64px;
  border-radius: 12px;
  background: var(--tile);
  overflow: hidden;
}
.opens {
  margin: 0;
  padding-inline-start: 20px;
}
.cta {
  position: sticky;
  bottom: 0;
  z-index: 5;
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
