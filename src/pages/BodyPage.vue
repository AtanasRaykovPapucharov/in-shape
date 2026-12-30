<template>
  <q-page>
    <WorldHero id="body">
      <WorldStars id="body" :source="dance" :still="P.warrior" />
      <template #action>
        <q-btn
          v-if="open"
          no-caps
          unelevated
          class="btn"
          :label="$t('dojo.free')"
          @click="picking = true"
        />
        <q-btn
          v-else
          no-caps
          unelevated
          class="btn"
          :to="`/day/${game.current}`"
          :label="$t('trail.startDay', { n: game.current })"
        />
      </template>
    </WorldHero>

    <div class="wrap">
      <h2 class="lib">{{ $t('world.library') }}</h2>
      <div class="rail cats" role="radiogroup" :aria-label="$t('world.library')">
        <button
          v-for="c in CATEGORIES"
          :key="c"
          type="button"
          role="radio"
          :aria-checked="cat === c"
          @click="cat = c"
        >
          {{ $t(`dojo.cats.${c}`) }}
        </button>
      </div>
      <div class="grid">
        <router-link
          v-for="e in items"
          :key="e.id"
          :to="`/exercises/${e.id}`"
          class="tile"
          :class="{ locked: !e.open }"
        >
          <span class="pic"><HeroFigure :pose="keyPose(e.id)" fit /></span>
          <strong>{{ $t(`ex.${e.id}.name`) }}</strong>
          <span v-if="!e.open" class="sub lock"
            ><q-icon :name="iLock" size="16px" />{{
              $t('common.day', { n: FIRST_DAY[e.id] })
            }}</span
          >
        </router-link>
      </div>
      <router-link to="/test" class="testlink"
        ><q-icon :name="iTimer" size="28px" /><span
          ><strong>{{ $t('test.title') }}</strong
          >{{ $t('me.testText') }}</span
        ></router-link
      >
    </div>

    <q-dialog v-model="picking" position="bottom">
      <div class="sheet stack">
        <h2>{{ $t('dojo.free') }}</h2>
        <h3>{{ $t('dojo.focus') }}</h3>
        <div class="two" role="radiogroup" :aria-label="$t('dojo.focus')">
          <button
            v-for="f in FOCUS"
            :key="f"
            type="button"
            class="option"
            role="radio"
            :aria-checked="focus === f"
            @click="focus = f"
          >
            {{ $t(`dojo.focuses.${f}`) }}
          </button>
        </div>
        <h3>{{ $t('dojo.minutes') }}</h3>
        <div class="four" role="radiogroup" :aria-label="$t('dojo.minutes')">
          <button
            v-for="m in MINUTES"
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
        <q-btn no-caps unelevated class="btn" :label="$t('common.start')" @click="start" />
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import WorldHero from '@/components/WorldHero.vue'
import WorldStars from '@/components/WorldStars.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { CATEGORIES, EXERCISES } from '@/data/exercises'
import { FIRST_DAY } from '@/data/plan'
import { danceAt, keyPose } from '@/figure/animate'
import P from '@/figure/poses'
import { unlockAudio } from '@/audio/engine'
import { iLock, iTimer } from '@/icons'

const dance = (t) => ({ pose: danceAt(t), breath: 0.5 + 0.5 * Math.sin(t * 1.4) })

const FOCUS = ['energy', 'strength', 'flex', 'calm']
const MINUTES = [5, 10, 15, 20]

const router = useRouter()
const game = useGame()
const session = useSession()
const open = computed(() => game.isOpen.free())
const picking = ref(false)
const focus = ref('energy')
const minutes = ref(10)

const cat = ref(CATEGORIES[0])
const items = computed(() =>
  Object.keys(EXERCISES)
    .filter((e) => EXERCISES[e].cat === cat.value)
    .map((e) => ({ id: e, open: game.isOpen.exercise(e) || FIRST_DAY[e] === game.current })),
)
function start() {
  unlockAudio()
  session.free(focus.value, minutes.value)
  picking.value = false
  router.push('/train')
}
</script>

<style lang="scss" scoped>
.lib {
  font-size: clamp(48px, 13vw, 64px);
  line-height: 0.95;
}
.cats {
  margin-top: 16px;
  button {
    min-height: 48px;
    padding: 0 4px;
    margin-inline-end: 10px;
    border: 0;
    background: none;
    color: var(--sub);
    font-family: var(--display);
    font-weight: 800;
    font-size: 28px;
    cursor: pointer;
    &[aria-checked='true'] {
      color: var(--mark);
      box-shadow: inset 0 -4px 0 var(--mark);
    }
  }
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 20px 12px;
  margin-top: 20px;
}
.testlink {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-top: 36px;
  padding: 20px 0;
  border-top: 1px solid var(--line);
  color: var(--sub);
  text-decoration: none;
  line-height: 1.35;
  .q-icon {
    color: var(--mark);
  }
  strong {
    display: block;
    color: var(--ink);
    font-family: var(--display);
    font-size: 28px;
    line-height: 1.1;
  }
}
.tile {
  display: grid;
  align-content: start;
  gap: 4px;
  color: var(--ink);
  text-decoration: none;
  line-height: 1.25;
  .pic {
    height: 132px;
    overflow: hidden;
    border-radius: 14px;
    background: var(--tile);
    margin-bottom: 4px;
  }
  &.locked .pic :deep(.view3d) {
    opacity: 0.32;
  }
}
.lock {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 15px;
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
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
