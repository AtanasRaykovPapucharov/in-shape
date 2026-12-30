<template>
  <div class="map" :style="{ aspectRatio: `${W} / ${H}` }">
    <svg class="land" :viewBox="`0 0 ${W} ${H}`" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop
            v-for="(c, i) in skin.sky"
            :key="i"
            :offset="i / (skin.sky.length - 1)"
            :stop-color="c"
          />
        </linearGradient>
      </defs>
      <rect x="-1200" width="2800" :height="900" fill="url(#sky)" />
      <circle cx="292" :cy="yOf(40) - 44" r="62" :fill="skin.sun" />
      <g fill="#fff" opacity="0.55">
        <path :d="cloud(70, yOf(40) - 90, 1)" />
        <path :d="cloud(-160, yOf(40) - 30, 1.4)" />
        <path :d="cloud(520, yOf(40) - 120, 1.3)" />
      </g>
      <g v-for="(r, i) in ridges" :key="i">
        <path :d="r.d" :fill="skin.ridges[i]" />
        <path v-if="r.snow" :d="r.snow" fill="#fff" opacity="0.92" />
        <path v-if="r.trees" :d="r.trees" :fill="skin.ridges[Math.min(10, i + 1)]" />
      </g>
      <!-- the icy lake below the last shelter -->
      <ellipse cx="300" :cy="yOf(30) + 34" rx="86" ry="17" fill="#DDF3FA" />
      <path
        :d="`M250 ${yOf(30) + 32}h44M286 ${yOf(30) + 40}h58`"
        stroke="#8CC9DF"
        stroke-width="3"
        stroke-linecap="round"
      />
      <path
        :d="river"
        stroke="#A9DCEB"
        stroke-width="7"
        fill="none"
        stroke-linecap="round"
        opacity="0.7"
      />
      <g v-for="h in huts" :key="h.y" :transform="`translate(${h.x} ${h.y})`">
        <path d="M-20 0v-17L0-32l20 15V0z" :fill="skin.scene[4].disc" />
        <path d="M-26-14L0-35l26 21-5 5L0-26l-21 17z" fill="#C2473B" />
        <path
          d="M-5 0v-12h10V0zM-15-6v-7h6v7zM9-6v-7h6v7z"
          :fill="isNinja ? '#FFC93C' : '#8A5A3C'"
        />
      </g>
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
      <g :transform="`translate(200 ${yOf(40) - 34})`">
        <path d="M0 4V-52" stroke="#12303F" stroke-width="4" stroke-linecap="round" />
        <path d="M2-50h34l-8 9 8 9H2z" fill="#fff" />
        <path d="M2-44h30l-4 3H2z" fill="#2E9E7B" />
        <path d="M2-38h30l4 6H2z" fill="#D24E48" />
      </g>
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
      <HeroFigure :pose="resting ? P.meditate : P.mountain" alive fit />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ALTITUDES, DAYS, isGuardian, stageOf } from '@/data/plan'
import { useSkin } from '@/composables/useSkin'
import { iCheck } from '@/icons'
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
const { skin, isNinja } = useSkin()

const W = 400
const GAP = 92
const BASE = 150
const H = GAP * (DAYS - 1) + BASE + 250
const yOf = (day) => H - BASE - (day - 1) * GAP
const xOf = (day) => (day === DAYS ? 200 : 200 + 112 * Math.sin(day * 0.82 - 0.4))
const spot = (x, y) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` })

// one fixed seed, so the mountain looks the same every time
const rand = (seed) => {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const LAYERS = 11
const ridges = Array.from({ length: LAYERS }, (_, i) => {
  const r = rand(71 + i * 13)
  const y0 = i === 0 ? yOf(40) + 6 : yOf(40) + 90 + ((H - yOf(40) - 60) / (LAYERS - 1)) * (i - 0.6)
  const step = i < 5 ? 62 : 48
  const pts = []
  for (let x = -1160; x <= 1560; x += step) {
    let y = y0 + (r() - 0.5) * (i < 5 ? 110 : 50)
    if (i === 0) {
      // Musala: one clear summit in the middle, shoulders falling away
      const d = Math.abs(x + step / 2 - 200)
      y = y0 + Math.min(230, d * 0.72) + (d > 20 ? (r() - 0.5) * 46 : 0)
    }
    pts.push([x + (i === 0 ? step / 2 : r() * 20), y])
  }
  if (i === 0) {
    const near = pts.reduce((a, b) => (Math.abs(b[0] - 200) < Math.abs(a[0] - 200) ? b : a))
    near[0] = 200
    near[1] = y0 - 32
  }
  const line = pts.map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`).join('L')
  const d = `M-1200 ${H}L${line}L1600 ${H}Z`
  const out = { d }
  if (i === 0) {
    const t0 = y0 - 32
    out.snow = `M200 ${t0}L262 ${t0 + 62}L240 ${t0 + 56}L222 ${t0 + 82}L198 ${t0 + 58}L176 ${t0 + 84}L160 ${t0 + 60}L140 ${t0 + 60}Z`
  }
  if (i >= 6) {
    out.trees = ''
    for (let k = 0; k < 46 + i * 5; k++) {
      const x = -1100 + r() * 2600
      const y = y0 + 40 + r() * 250
      const s = 0.75 + r() * 0.8
      out.trees += pine(x, Math.min(y, H + 20), s)
    }
  }
  return out
})
function pine(x, y, s) {
  const p = (a, b) => `${(x + a * s).toFixed(0)} ${(y + b * s).toFixed(0)}`
  return `M${p(0, -46)}L${p(9, -28)}L${p(5, -28)}L${p(14, -12)}L${p(2.5, -12)}L${p(2.5, 0)}L${p(-2.5, 0)}L${p(-2.5, -12)}L${p(-14, -12)}L${p(-5, -28)}L${p(-9, -28)}Z`
}
const cloud = (x, y, s) =>
  `M${x} ${y}h${92 * s}a${13 * s} ${13 * s} 0 0 0 0 ${-26 * s}a${22 * s} ${22 * s} 0 0 0 ${-42 * s} ${-9 * s}a${18 * s} ${18 * s} 0 0 0 ${-34 * s} ${9 * s}h${-16 * s}a${13 * s} ${13 * s} 0 0 0 0 ${26 * s}z`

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
const river = (() => {
  let d = `M400 ${yOf(17) + 30}`
  for (let k = 0; k < 4; k++) {
    const y = yOf(17) + 30 + k * 150
    d += `C${330 - k * 20} ${y + 50} ${430 - k * 10} ${y + 90} ${372 - k * 6} ${y + 150}`
  }
  return d
})()
const huts = [
  { x: 330, y: H - 60 },
  { x: 66, y: H - 34 },
  { x: xOf(24) > 200 ? 96 : 306, y: yOf(24) + 62 },
  { x: xOf(32) > 200 ? 96 : 306, y: yOf(32) + 62 },
]
const fireflies = (() => {
  const r = rand(9)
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
      y: yOf(day) - (day === 40 ? 4 : 0),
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
.land {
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
