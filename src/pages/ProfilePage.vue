<template>
  <q-page>
    <section class="head" :style="{ background: scene.bg, color: scene.ink }">
      <div class="pic">
        <div class="disc" :style="{ background: scene.disc }" />
        <HeroFigure :pose="P.standFront" fit alive turn :sway="14" class="figure" />
      </div>
      <div class="who">
        <h1>{{ game.profile.name || $t('me.anon') }}</h1>
        <p>
          <strong>{{ $t(`ranks[${game.rank}]`) }}</strong>
        </p>
        <div
          class="xp"
          role="progressbar"
          :aria-valuenow="Math.round(game.rankSpan.k * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="$t(`ranks[${game.rank}]`)"
        >
          <b :style="{ width: `${game.rankSpan.k * 100}%` }" />
        </div>
        <p class="num">
          {{
            game.rankSpan.to
              ? $t('me.toNext', {
                  n: game.rankSpan.to - game.xp,
                  rank: $t(`ranks[${game.rank + 1}]`),
                })
              : $t('me.top')
          }}
        </p>
      </div>
    </section>

    <div class="wrap">
      <dl class="stats">
        <div v-for="s in stats" :key="s.key">
          <dd class="num">{{ s.value }}</dd>
          <dt>{{ $t(`me.${s.key}`) }}</dt>
        </div>
      </dl>

      <section class="section">
        <h2>{{ $t('me.pillars') }}</h2>
        <p class="sub">{{ $t('me.pillarsText') }}</p>
        <div class="pillars">
          <router-link v-for="p in WORLDS" :key="p" :to="`/${p}`" class="pillar">
            <span
              class="orb num"
              :style="{
                background: `url(${orbUrl(p)}) 50% / cover #1b1c4d`,
                width: `${orb(game.pillars[p])}%`,
              }"
              >{{ game.pillars[p] }}</span
            >
            <strong>{{ $t(`pillars.${p}`) }}</strong>
          </router-link>
        </div>
      </section>

      <section class="section">
        <h2>{{ $t('me.calendar') }}</h2>
        <div class="cal">
          <component
            :is="d <= game.current ? 'router-link' : 'span'"
            v-for="d in DAYS"
            :key="d"
            :to="d <= game.current ? `/day/${d}` : undefined"
            class="cell num"
            :class="{
              done: game.days[d],
              now: d === game.current && !game.finished,
              foe: isGuardian(d),
            }"
          >
            {{ d }}
          </component>
        </div>
      </section>

      <section class="section">
        <h2>{{ $t('me.test') }}</h2>
        <p class="sub">{{ $t('me.testText') }}</p>
        <TestCompare v-if="game.tests.length" />
        <p v-else>{{ $t('me.noTests') }}</p>
        <q-btn
          no-caps
          unelevated
          class="btn"
          :class="{ quiet: !game.testDue }"
          to="/test"
          :label="$t(game.testDue ? 'me.takeTest' : 'me.retake')"
        />
      </section>

      <section class="section">
        <h2>{{ $t('settings.skin') }}</h2>
        <p class="sub">{{ $t('settings.skinText') }}</p>
        <SkinPicker />
      </section>

      <section class="section">
        <h2>{{ $t('me.look') }}</h2>
        <div class="mirror" :style="{ background: scene.bg, color: scene.ink }">
          <HeroFigure :pose="P.standFront" fit alive turn :sway="22" />
        </div>
        <LookPicker />
      </section>

      <section class="section">
        <h2>{{ $t('me.badges') }}</h2>
        <div class="badges">
          <BadgeStamp
            v-for="b in BADGES"
            :id="b.id"
            :key="b.id"
            :earned="Boolean(game.badges[b.id])"
          />
        </div>
      </section>

      <nav class="section links">
        <router-link to="/settings"
          ><q-icon :name="iSettings" size="24px" />{{ $t('me.settings')
          }}<q-icon :name="iChevron" size="24px"
        /></router-link>
        <router-link to="/about"
          ><q-icon :name="iInfo" size="24px" />{{ $t('me.about')
          }}<q-icon :name="iChevron" size="24px"
        /></router-link>
      </nav>
    </div>
  </q-page>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BadgeStamp from '@/components/BadgeStamp.vue'
import HeroFigure from '@/components/HeroFigure.vue'
import LookPicker from '@/components/LookPicker.vue'
import SkinPicker from '@/components/SkinPicker.vue'
import TestCompare from '@/components/TestCompare.vue'
import { useGame } from '@/stores/game'
import { useSkin } from '@/composables/useSkin'
import { DAYS, isGuardian } from '@/data/plan'
import { WORLDS, orbUrl } from '@/data/worlds'
import { BADGES } from '@/data/rewards'
import P from '@/figure/poses'
import { iChevron, iInfo, iSettings } from '@/icons'

const { t } = useI18n()
const game = useGame()
const { skin } = useSkin()
const scene = computed(() => skin.value.scene[game.stage - 1])
/** Orbs grow with the count, relative to the strongest pillar. */
const orb = (n) => 50 + 50 * Math.sqrt(n / Math.max(1, ...Object.values(game.pillars)))
const stats = computed(() => [
  { key: 'sessions', value: `${game.done}/40` },
  { key: 'minutes', value: Math.round(game.totals.secs / 60) },
  { key: 'best', value: game.streak.best },
  { key: 'height', value: t('common.m', { n: game.altitude }) },
])
</script>

<style lang="scss" scoped>
.head {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
  padding: calc(24px + var(--head-h)) max(20px, calc(50% - 340px)) 24px;
}
.pic {
  position: relative;
  height: 230px;
}
.disc {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  translate: 0 -50%;
  aspect-ratio: 1;
  border-radius: 50%;
}
.figure {
  position: absolute;
  inset: 0;
}
/* stays in sight while the look is being chosen */
.mirror {
  position: sticky;
  z-index: 3;
  top: calc(var(--head-h) + 8px);
  height: 220px;
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.16);
}
.who {
  display: grid;
  gap: 8px;
  h1 {
    font-size: clamp(34px, 9vw, 52px);
  }
}
.xp {
  height: 10px;
  border-radius: 5px;
  background: color-mix(in srgb, currentColor 25%, transparent);
  overflow: hidden;
  b {
    display: block;
    height: 100%;
    background: var(--accent);
  }
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 18px 12px;
  margin: 0;
  dd {
    margin: 0;
    font-family: var(--display);
    font-weight: 800;
    font-size: 44px;
    line-height: 1;
  }
  dt {
    color: var(--sub);
  }
}
.pillars {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 124px));
  gap: 14px;
  align-items: end;
}
.pillar {
  display: grid;
  justify-items: center;
  gap: 6px;
  color: var(--ink);
  text-decoration: none;
}
.orb {
  aspect-ratio: 1;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background-size: 260%;
  background-position: 55% 30%;
  color: #fff;
  font-family: var(--display);
  font-weight: 800;
  font-size: 34px;
  line-height: 1;
  text-shadow: 0 1px 8px #000;
}
.cal {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 6px;
}
.cell {
  aspect-ratio: 1;
  max-height: 64px;
  width: 100%;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: var(--wash);
  color: var(--sub);
  text-decoration: none;
  font-weight: 700;
  &.foe {
    border-radius: 50%;
  }
  &.done {
    background: var(--accent);
    color: var(--on-accent);
  }
  &.now {
    box-shadow: inset 0 0 0 3px var(--mark);
    color: var(--ink);
  }
}
.badges {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 22px 12px;
}
.links {
  gap: 0;
  a {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    color: var(--ink);
    text-decoration: none;
    font-weight: 650;
    border-top: 1px solid var(--line);
    .q-icon:last-child {
      margin-inline-start: auto;
      color: var(--sub);
    }
  }
}
</style>
