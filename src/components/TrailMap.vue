<template>
  <div class="map" :class="{ ninja: isNinja }" :style="{ aspectRatio: `${W} / ${H}` }">
    <div class="sky" aria-hidden="true"><i class="sun" /></div>
    <!-- one tall mountain, rendered in 3D and cut into six strips; only those near the screen load -->
    <picture
      v-for="n in TILES"
      :key="n"
      class="land"
      :style="{ top: `${((n - 1) / TILES) * 100}%` }"
    >
      <source :media="TRAIL_WIDE" :srcset="trailUrl(n, true)" />
      <img
        :src="trailUrl(n)"
        alt=""
        loading="lazy"
        decoding="async"
        draggable="false"
        @load="$event.target.classList.add('here')"
      />
    </picture>
    <div class="light" aria-hidden="true" />
    <svg class="way" :viewBox="`0 0 ${W} ${H}`" aria-hidden="true">
      <g v-if="isNinja" fill="#FFE27A">
        <circle
          v-for="(s, i) in fireflies"
          :key="i"
          :cx="s[0]"
          :cy="s[1]"
          :r="s[2]"
          :opacity="s[3]"
        />
      </g>
      <path :d="trail" class="path todo" />
      <path v-if="walked" :d="walked" class="path walked" />
    </svg>

    <div v-for="p in places" :key="p.day" class="place" :class="p.side" :style="spot(p.x, p.y)">
      <strong>{{ p.name }}</strong>
      <span class="num">{{ $t('common.m', { n: p.alt }) }}</span>
    </div>

    <button
      v-for="n in nodes"
      :key="n.day"
      type="button"
      class="node"
      :class="[n.state, { foe: n.foe }]"
      :style="spot(n.x, n.y)"
      :aria-label="n.label"
      :data-day="n.day"
      @click="$emit('pick', n.day)"
    >
      <FoeFigure v-if="n.foe" :n="n.foe" :beaten="n.state === 'done'" class="monster" />
      <span v-if="n.state === 'done' && !n.foe" class="mark">
        <ShurikenIcon v-if="isNinja" />
        <q-icon v-else :name="iCheck" size="24px" />
      </span>
      <span class="day num" :class="{ small: n.foe || n.state !== 'locked' }">{{ n.day }}</span>
    </button>

    <div class="hero" :style="spot(hero.x, hero.y - 24)" aria-hidden="true">
      <HeroFigure :pose="resting ? P.meditate : P.mountain" :angle="[24, 6]" fit />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ALTITUDES, DAYS, isGuardian, stageOf } from '@/data/plan'
import { useSkin } from '@/composables/useSkin'
import { iCheck } from '@/icons'
import { TRAIL_WIDE, trailUrl } from '@/data/worlds'
import P from '@/figure/poses'
import HeroFigure from './HeroFigure.vue'
import FoeFigure from './FoeFigure.vue'
import ShurikenIcon from './ShurikenIcon.vue'

const props = defineProps({
  done: { type: Number, required: true },
  resting: { type: Boolean, default: false },
})
defineEmits(['pick'])

const { t, tm, rt } = useI18n()
const { isNinja } = useSkin()

const W = 400
const GAP = 92
const BASE = 150
const H = GAP * (DAYS - 1) + BASE + 250
const yOf = (day) => H - BASE - (day - 1) * GAP
const xOf = (day) => (day === DAYS ? 200 : 200 + 112 * Math.sin(day * 0.82 - 0.4))
const spot = (x, y) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` })

// The picture is made by scripts/mountain/hill.py with the same W, GAP, BASE and curve.
const TILES = 6

const smooth = (from, to) => {
  let d = `M${xOf(from).toFixed(1)} ${yOf(from)}`
  for (let k = from; k < to; k++) {
    const mid = (yOf(k) + yOf(k + 1)) / 2
    d += `C${xOf(k).toFixed(1)} ${mid} ${xOf(k + 1).toFixed(1)} ${mid} ${xOf(k + 1).toFixed(1)} ${yOf(k + 1)}`
  }
  return d
}
const trail = smooth(1, DAYS)
const walked = computed(() => {
  const to = Math.min(DAYS, props.done + 1)
  return to > 1 ? smooth(1, to) : ''
})
const fireflies = (() => {
  // one fixed seed, so they are always in the same places
  let s = 9
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 70 }, () => [
    -500 + r() * 1400,
    H - r() * 1300,
    1.2 + r() * 1.8,
    0.35 + r() * 0.65,
  ])
})()

const places = computed(() =>
  [8, 16, 24, 32, 40].map((day, i) => {
    const right = day === 40 || xOf(day) < 200
    return {
      day,
      name: rt(tm('places')[i + 1]),
      alt: ALTITUDES[i + 1],
      side: right ? 'right' : 'left',
      x: xOf(day) + (right ? 58 : -58),
      y: yOf(day) - (day === 40 ? 4 : 24),
    }
  }),
)

const nodes = computed(() =>
  Array.from({ length: DAYS }, (_, i) => {
    const day = i + 1
    const state = day <= props.done ? 'done' : day === props.done + 1 ? 'now' : 'locked'
    const word = { done: 'trail.done', now: 'trail.today', locked: 'trail.lockedShort' }[state]
    return {
      day,
      state,
      x: xOf(day),
      y: yOf(day),
      foe: isGuardian(day) ? stageOf(day) : 0,
      label: `${t('common.day', { n: day })}, ${t(word)}`,
    }
  }),
)
const hero = computed(() => {
  const day = Math.min(DAYS, props.done + 1)
  return { x: xOf(day), y: yOf(day) }
})
</script>

<style lang="scss" scoped>
.map {
  position: relative;
  width: 100%;
  max-width: 520px;
  margin-inline: auto;
}
// the scene cuts what sticks out to the sides on wide screens
.sky,
.light {
  position: absolute;
  inset: 0 -1000px;
  pointer-events: none;
}
.sky {
  bottom: 86%;
  background: linear-gradient(#5e9fd3, #a9cfe6 38%, #fbe3c6 82%);
}
.sun {
  position: absolute;
  left: calc(50% + 24%);
  top: 6%;
  width: 560px;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 50%;
  background: radial-gradient(#fffdf4 6%, rgb(255 246 214 / 0.75) 8%, rgb(255 236 190 / 0) 62%);
}
.land {
  position: absolute;
  left: 0;
  width: 100%;
  height: calc(100% / 6 + 1px);
  pointer-events: none;

  img {
    display: block;
    width: 100%;
    height: 100%;
    opacity: 0;
    transition: opacity 0.4s;
    &.here {
      opacity: 1;
    }
  }
  @media (min-width: 521px) {
    left: -150%;
    width: 400%;
  }
}
// the forest goes on in the dark behind the card
.map::after {
  content: '';
  position: absolute;
  inset: auto -1000px -2px;
  height: 130px;
  background: linear-gradient(transparent, var(--ground));
  pointer-events: none;
}
.light {
  mix-blend-mode: multiply;
  body.body--dark & {
    background: linear-gradient(#5a6cae, #44568f);
  }
  .ninja & {
    background: linear-gradient(#ffb9a0, #9a86d8 30%, #5b66b4);
  }
}
.way {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.path {
  fill: none;
  stroke-linecap: round;
}
.todo {
  stroke: #fff;
  stroke-width: 6;
  stroke-dasharray: 0.1 15;
  opacity: 0.85;
}
.walked {
  stroke: var(--accent);
  stroke-width: 8;
}
.node {
  position: absolute;
  transform: translate(-50%, -50%);
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  font: inherit;
  cursor: pointer;

  .day {
    font-family: var(--display);
    font-weight: 800;
    font-size: 27px;
    line-height: 1;
  }
  .day.small {
    position: absolute;
    right: -4px;
    bottom: -4px;
    min-width: 26px;
    padding: 3px 6px;
    border-radius: 99px;
    background: #fff;
    color: #12303f;
    font-size: 17px;
  }
  &.locked {
    background: rgb(255 255 255 / 0.9);
    color: #3b5561;
    width: 46px;
    height: 46px;
  }
  &.done {
    background: var(--accent);
    color: var(--on-accent);
    width: 50px;
    height: 50px;
  }
  &.now {
    background: #fff;
    color: #12303f;
    width: 76px;
    height: 76px;
    box-shadow: 0 0 0 7px var(--accent);
  }
  &.foe {
    width: 84px;
    height: 84px;
    border-radius: 26px;
    background: #fff;
    &.done {
      background: var(--accent);
    }
  }
}
.mark {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
}
.monster {
  width: 66px;
  height: 66px;
}
.now.foe .monster {
  opacity: 0.25;
}
.hero {
  position: absolute;
  width: 100px;
  height: 112px;
  transform: translate(-50%, -50%);
  pointer-events: none;
}
.place {
  position: absolute;
  display: grid;
  max-width: 30%;
  padding: 7px 12px;
  border-radius: 10px;
  background: #fff;
  color: #12303f;
  line-height: 1.15;
  font-size: 15px;
  &.right {
    transform: translate(0, -50%);
  }
  &.left {
    transform: translate(-100%, -50%);
    text-align: end;
  }
}
</style>
