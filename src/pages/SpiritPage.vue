<template>
  <q-page>
    <WorldHero id="spirit">
      <SpiritScene :step="step" />
      <template #action>
        <q-btn
          no-caps
          unelevated
          class="btn"
          :disable="risky"
          :label="$t('breath.start')"
          @click="start"
        />
      </template>
    </WorldHero>
    <div class="wrap">
      <h2 class="big">{{ $t('world.breathe') }}</h2>
      <div class="rail techs" role="radiogroup" :aria-label="$t('breath.title')">
        <button
          v-for="b in items"
          :key="b.id"
          type="button"
          role="radio"
          :aria-checked="id === b.id"
          :disabled="!b.open"
          @click="id = b.id"
        >
          <span class="wave" aria-hidden="true"
            ><i v-for="(h, i) in b.wave" :key="i" :style="{ height: `${h}%` }"
          /></span>
          <strong>{{ $t(`breaths.${b.id}.name`) }}</strong>
          <span v-if="!b.open" class="lock"
            ><q-icon :name="iLock" size="16px" />{{
              $t('breath.locked', { n: FIRST_DAY[`~${b.id}`] })
            }}</span
          >
        </button>
      </div>

      <h2>{{ $t(`breaths.${id}.name`) }}</h2>
      <p class="sub">{{ $t(`breaths.${id}.nick`) }}</p>
      <div class="stack about">
        <p>{{ $t(`breaths.${id}.text`) }}</p>
        <p>{{ $t(`breaths.${id}.good`) }}</p>
        <p v-if="$te(`breaths.${id}.care`)" class="care">
          <q-icon :name="iCare" size="22px" /> {{ $t(`breaths.${id}.care`) }}
        </p>
        <div class="rhythm" :aria-label="$t('breath.pattern')">
          <span v-for="(p, i) in phases" :key="i" :class="p.k" :style="{ flexGrow: p.s }">
            <b class="num">{{ p.s }}</b>{{ $t(`player.${p.k}`) }}
          </span>
        </div>
      </div>

      <div v-if="!max" class="section">
        <h2>{{ $t('breath.minutes') }}</h2>
        <div class="four" role="radiogroup" :aria-label="$t('breath.minutes')">
          <button
            v-for="m in [2, 5, 10, 15]"
            :key="m"
            type="button"
            class="option num"
            role="radio"
            :aria-checked="minutes === m"
            @click="minutes = m"
          >
            {{ $t('common.min', { n: m }) }}
          </button>
        </div>
      </div>
      <div class="section">
        <p v-if="risky" class="sub">{{ $t('breath.avoid') }}</p>
        <q-btn
          no-caps
          unelevated
          class="btn"
          :disable="risky"
          :label="$t('breath.start')"
          @click="start"
        />
        <p class="sub">{{ $t('breath.text') }}</p>
      </div>

      <section class="section">
        <router-link to="/kriya/fire" class="ember">
          <span class="pic"
            ><HeroFigure :pose="P.meditate" :breath="0.6" :glow="1" fit mat :mat-color="EMBER_MAT"
          /></span>
          <span class="words">
            <strong>{{ $t('kriyas.fire.name') }}</strong>
            <span>{{ $t('fire.short') }}</span>
            <span class="num">{{ $t('common.min', { n: fire.minutes }) }}</span>
            <span
              v-if="fire.days"
              class="lit"
              role="img"
              :aria-label="$t('kriya.beads', { n: fire.days })"
              ><i :style="{ width: `${(100 * fire.days) / BEADS}%` }"
            /></span>
          </span>
        </router-link>
      </section>

      <section class="section">
        <h2 class="big">{{ $t('kriya.title') }}</h2>
        <p>{{ $t('kriya.intro') }}</p>
        <div class="rail kriyas">
          <router-link v-for="k in kriyas" :key="k.id" :to="`/kriya/${k.id}`">
            <span class="pic"><HeroFigure :pose="k.pose" fit /></span>
            <strong>{{ $t(`kriyas.${k.id}.name`) }}</strong>
            <span class="sub">{{ $t(`kriyas.${k.id}.when`) }}</span>
            <span class="num">{{ $t('common.min', { n: k.minutes }) }}</span>
            <span
              v-if="k.days"
              class="lit"
              role="img"
              :aria-label="$t('kriya.beads', { n: k.days })"
              ><i :style="{ width: `${(100 * k.days) / BEADS}%` }"
            /></span>
          </router-link>
        </div>
      </section>

      <div class="section">
        <h2 class="big">{{ $t('world.rest') }}</h2>
        <div class="rail rest">
          <router-link
            v-for="r in ['savasana', 'legsUp', 'child', 'hero']"
            :key="r"
            :to="`/exercises/${r}`"
          >
            <span class="pic"><HeroFigure :pose="keyPose(r)" fit /></span
            ><strong>{{ $t(`ex.${r}.name`) }}</strong>
          </router-link>
        </div>
      </div>
    </div>
    <MessageBand stars />
  </q-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import SpiritScene from '@/components/SpiritScene.vue'
import MessageBand from '@/components/MessageBand.vue'
import WorldHero from '@/components/WorldHero.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { BREATHS } from '@/data/exercises'
import { BEADS, EMBER_MAT, KRIYA_IDS, KRIYA_POSE, buildKriya } from '@/data/kriyas'
import { FIRST_DAY, breathStep, safeBreath, stageOf, totalSecs } from '@/data/plan'
import { breathAt, keyPose } from '@/figure/animate'
import P from '@/figure/poses'
import { unlockAudio } from '@/audio/engine'
import { iCare, iLock } from '@/icons'

const router = useRouter()
const game = useGame()
const session = useSession()

/** The shape of each technique: how full the lungs are through one cycle. */
const WAVES = Object.fromEntries(
  Object.keys(BREATHS).map((b) => {
    const { phases } = breathStep(b, 60, 1)
    const total = phases.reduce((a, p) => a + p.s, 0)
    return [
      b,
      Array.from({ length: 13 }, (_, i) => 14 + 86 * breathAt(phases, (total * i) / 13).level),
    ]
  }),
)

const id = ref('belly')
const minutes = ref(5)
const items = computed(() =>
  Object.keys(BREATHS).map((b) => ({ id: b, open: game.isOpen.breath(b), wave: WAVES[b] })),
)
const max = computed(() => BREATHS[id.value].max ?? 0)
const step = computed(() => breathStep(id.value, 60, stageOf(game.current)))
const phases = computed(() => step.value.phases)
const risky = computed(() => safeBreath(id.value, game.profile.conditions) !== id.value)

const setOf = (k) => ({
  id: k,
  minutes: Math.round(totalSecs(buildKriya(k, { conditions: game.profile.conditions })) / 60),
  days: Math.min(BEADS, game.kriyas[k]?.days ?? 0),
})
const kriyas = computed(() => KRIYA_IDS.map((k) => ({ ...setOf(k), pose: P[KRIYA_POSE[k]] })))
const fire = computed(() => setOf('fire'))

function start() {
  unlockAudio()
  session.breath(id.value, max.value || minutes.value * 60)
  router.push('/train')
}
</script>

<style lang="scss" scoped>
.big {
  font-size: clamp(44px, 12vw, 60px);
  line-height: 0.95;
}
.techs {
  margin-block: 18px 32px;
  button {
    width: 148px;
    display: grid;
    align-content: start;
    gap: 6px;
    padding: 16px;
    border: 0;
    border-radius: 18px;
    background: var(--wash);
    color: var(--ink);
    font: inherit;
    line-height: 1.2;
    text-align: start;
    cursor: pointer;
    &[aria-checked='true'] {
      background: var(--accent);
      color: var(--on-accent);
    }
    &:disabled {
      cursor: default;
      color: var(--sub);
      .wave {
        opacity: 0.4;
      }
    }
  }
}
.wave {
  height: 54px;
  display: flex;
  align-items: flex-end;
  gap: 3px;
  i {
    flex: 1;
    border-radius: 3px;
    background: currentcolor;
  }
}
.lock {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 15px;
}
.rest {
  a {
    width: 200px;
    display: grid;
    gap: 6px;
    color: var(--ink);
    text-decoration: none;
  }
  .pic {
    display: block;
    height: 128px;
    overflow: hidden;
    border-radius: 14px;
    background: var(--tile);
  }
}
.ember {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  align-items: center;
  overflow: hidden;
  border-radius: 22px;
  background: var(--ember);
  color: #fff;
  text-decoration: none;
  line-height: 1.35;
  .pic {
    height: 230px;
  }
  .words {
    display: grid;
    gap: 8px;
    padding: 18px 18px 18px 4px;
  }
  strong {
    font-family: var(--display);
    font-size: 34px;
    line-height: 1;
  }
  .lit {
    background: rgb(255 255 255 / 0.2);
    i {
      background: #ff9a4d;
    }
  }
}
.kriyas {
  margin-top: 8px;
  a {
    width: 168px;
    display: grid;
    align-content: start;
    gap: 2px;
    color: var(--ink);
    text-decoration: none;
    line-height: 1.25;
  }
  .pic {
    display: block;
    height: 188px;
    margin-bottom: 6px;
    overflow: hidden;
    border-radius: 18px;
    background: var(--tile);
  }
  strong {
    font-size: 18px;
  }
}
.lit {
  height: 6px;
  margin-top: 6px;
  border-radius: 3px;
  background: var(--wash);
  overflow: hidden;
  i {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--accent);
  }
}
.about {
  margin-top: 16px;
}
.care {
  color: var(--sub);
}
.rhythm {
  display: flex;
  gap: 4px;
  margin-top: 6px;
  span {
    flex: 1 1 0;
    min-width: 0;
    display: grid;
    justify-items: center;
    padding: 8px 2px;
    background: var(--wash);
    font-size: 14px;
    line-height: 1.2;
    border-radius: 6px;
  }
  .in {
    background: var(--accent);
    color: var(--on-accent);
  }
  b {
    font-family: var(--display);
    font-size: 26px;
    line-height: 1;
  }
}
.four {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  .option {
    justify-content: center;
    padding: 8px;
  }
}
</style>
