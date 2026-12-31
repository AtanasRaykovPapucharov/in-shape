<template>
  <q-page v-if="r" class="finish">
    <section class="top" :style="{ background: scene.bg, color: scene.ink }">
      <div class="pic">
        <div class="disc" :style="{ background: scene.disc }" />
        <HeroFigure :pose="r.tooShort ? P.child : P.armsUpFront" alive class="figure" />
      </div>
      <h1>{{ heading }}</h1>
      <p v-if="r.climbed">{{ $t('finish.climbed', { n: r.climbed, alt: game.altitude }) }}</p>
      <p v-if="r.firstTime && session.short">{{ $t('finish.short') }}</p>
      <p v-if="r.firstTime && foe">{{ $t(`foes.${foe}.win`) }}</p>
    </section>

    <div class="wrap">
      <template v-if="r.tooShort">
        <p>{{ $t(fire ? 'fire.tooShort' : (SHORT[session.kind] ?? 'player.leaveText')) }}</p>
      </template>
      <template v-else>
        <dl class="score">
          <div>
            <dd class="num">+{{ r.xp }}</dd>
            <dt>{{ $t('finish.xp') }}</dt>
          </div>
          <div>
            <dd class="num">{{ r.minutes }}</dd>
            <dt>{{ $t('finish.totalMin') }}</dt>
          </div>
          <div>
            <dd class="num">{{ game.streak.count }}</dd>
            <dt>{{ $t('finish.streak') }}</dt>
          </div>
        </dl>

        <section v-if="session.kriya" class="section bead">
          <MalaBeads :days="beads" :fresh="r.lit" />
          <p>{{ $t(r.lit ? 'kriya.lit' : 'kriya.today', { n: Math.min(BEADS, beads) }) }}</p>
        </section>

        <section v-if="r.firstTime" class="section">
          <h2>{{ $t('finish.mood') }}</h2>
          <div class="moods" role="radiogroup" :aria-label="$t('finish.mood')">
            <button
              v-for="m in 5"
              :key="m"
              type="button"
              class="option mood"
              role="radio"
              :aria-checked="game.days[session.day]?.mood === m"
              @click="game.setMood(session.day, m)"
            >
              <svg viewBox="-20 -20 40 40" aria-hidden="true">
                <circle cx="-7" cy="-5" r="2.6" />
                <circle cx="7" cy="-5" r="2.6" />
                <path :d="`M-9 7Q0 ${7 + (m - 3) * 5} 9 7`" />
              </svg>
              {{ $t(`finish.moods.${m}`) }}
            </button>
          </div>
        </section>

        <section v-if="r.rankUp !== null || r.badges.length || r.shieldEarned" class="section">
          <h2>{{ $t('day.reward') }}</h2>
          <p v-if="r.rankUp !== null" class="gain">
            <q-icon :name="iStar" size="24px" />{{
              $t('finish.rank', { rank: $t(`ranks[${r.rankUp}]`) })
            }}
          </p>
          <p v-if="r.shieldEarned" class="gain">
            <q-icon :name="isNinja ? iSmoke : iRest" size="24px" />{{ $t('finish.shield') }}
          </p>
          <div v-if="r.badges.length" class="badges">
            <BadgeStamp v-for="b in r.badges" :id="b" :key="b" earned />
          </div>
        </section>

        <section v-if="r.unlocks.length || r.exercises.length" class="section">
          <h2>{{ $t('finish.unlocked') }}</h2>
          <div v-for="u in r.unlocks" :key="u.type + u.id" class="unlock">
            <span class="thumb">
              <HeroFigure v-if="wearable(u)" :pose="P.standFront" fit :look="{ [u.type]: u.id }" />
              <q-icon v-else :name="u.type === 'track' ? iMusic : iDojo" size="34px" />
            </span>
            <strong>{{ unlockName(u) }}</strong>
            <q-btn
              v-if="wearable(u)"
              no-caps
              unelevated
              class="btn quiet small"
              :disable="game.profile[u.type] === u.id"
              :label="$t(game.profile[u.type] === u.id ? 'finish.worn' : 'finish.wear')"
              @click="game.profile[u.type] = u.id"
            />
          </div>
          <p v-if="r.exercises.length">{{ r.exercises.map(keyName).join(', ') }}</p>
        </section>

        <section v-if="remind" class="section">
          <h2>{{ $t('remind.ask') }}</h2>
          <ReminderCard />
        </section>

        <section v-if="tip" class="section">
          <h2>{{ $t('finish.scroll') }}</h2>
          <TipCard :n="tip" />
        </section>
      </template>

      <div class="section">
        <q-btn
          v-if="summit && game.testDue"
          no-caps
          unelevated
          class="btn"
          to="/test"
          :label="$t('finish.compare')"
        />
        <q-btn
          v-if="r.tooShort"
          no-caps
          unelevated
          class="btn"
          :label="$t('finish.retry')"
          @click="$router.replace('/train')"
        />
        <q-btn
          no-caps
          unelevated
          class="btn"
          :class="{ quiet: r.tooShort || (summit && game.testDue) }"
          :to="dest"
          replace
          :label="dest === '/trail' ? $t('finish.done') : $t('common.back')"
        />
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { computed, onBeforeMount } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BadgeStamp from '@/components/BadgeStamp.vue'
import MalaBeads from '@/components/MalaBeads.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import ReminderCard from '@/components/ReminderCard.vue'
import TipCard from '@/components/TipCard.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { useSettings } from '@/stores/settings'
import { useLabels } from '@/composables/useLabels'
import { useSkin } from '@/composables/useSkin'
import { DAYS, isGuardian, stageOf } from '@/data/plan'
import { FOES, scrollFor } from '@/data/rewards'
import { BEADS } from '@/data/kriyas'
import P from '@/figure/poses'
import { iDojo, iMusic, iRest, iSmoke, iStar } from '@/icons'

const router = useRouter()
const { t } = useI18n()
const game = useGame()
const session = useSession()
const settings = useSettings()
const { skin, isNinja } = useSkin()
const { unlockName, keyName } = useLabels()

const r = computed(() => session.result)
onBeforeMount(() => {
  if (!r.value) router.replace('/')
})
const stage = stageOf(session.day ?? game.current)
const scene = computed(() => skin.value.scene[stage - 1])
const foe = session.kind === 'day' && isGuardian(session.day) ? FOES[stage - 1] : null
const summit = computed(() => session.day === DAYS && r.value?.firstTime)
const tip = computed(() => (r.value?.firstTime ? scrollFor(session.day) : null))
/** Asked in the first days only, and never again once there is one. */
const asked = settings.reminder.set
const remind = computed(() => r.value?.firstTime && session.day <= 3 && !asked)
const dest = computed(() => (session.kind === 'day' ? '/trail' : session.back))
const wearable = (u) => u.type === 'outfit' || u.type === 'accent'
const SHORT = { day: 'finish.tooShort', kriya: 'kriya.tooShort' }
const fire = session.kriya === 'fire'
const beads = computed(() => game.kriyas[session.kriya]?.days ?? 0)
const heading = computed(() => {
  if (r.value.tooShort) return t('finish.tooShortTitle')
  if (summit.value) return t('finish.summit')
  if (session.kriya) return t(fire ? 'fire.finish' : 'kriya.finish')
  if (session.kind === 'day') return t('finish.title', { n: session.day })
  return t(
    ['breath', 'mudra', 'sleep'].includes(session.kind) ? 'finish.titleBreath' : 'finish.titleFree',
  )
})
</script>

<style lang="scss" scoped>
.bead {
  justify-items: center;
  text-align: center;
}
.top {
  padding: calc(28px + env(safe-area-inset-top)) 20px 32px;
  text-align: center;
  display: grid;
  gap: 10px;
  justify-items: center;
}
.pic {
  position: relative;
  width: 250px;
  aspect-ratio: 1;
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
.score {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  text-align: center;
  dd {
    margin: 0;
    font-family: var(--display);
    font-weight: 800;
    font-size: 52px;
    line-height: 1;
  }
  dt {
    color: var(--sub);
  }
}
.moods {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
.mood {
  flex-direction: column;
  gap: 2px;
  padding: 8px 2px 10px;
  font-size: 13px;
  text-align: center;
  svg {
    width: 42px;
    height: 42px;
    fill: currentColor;
  }
  path {
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
  }
}
.gain {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 700;
}
.badges {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 12px;
}
.unlock {
  display: flex;
  align-items: center;
  gap: 14px;
  strong {
    flex: 1;
    min-width: 0;
  }
}
.thumb {
  flex: none;
  width: 72px;
  height: 84px;
  padding: 6px;
  border-radius: 14px;
  background: var(--tile);
  color: #12303f;
  overflow: hidden;
  display: grid;
  grid-template: 100% / 100%;
  place-items: center;
}
.small {
  min-height: 44px;
  font-size: 16px;
  padding-inline: 14px;
}
</style>
