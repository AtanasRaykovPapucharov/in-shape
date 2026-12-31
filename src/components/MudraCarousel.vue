<template>
  <section class="mudras" :aria-label="$t('world.mudras')">
    <header class="head">
      <h2>{{ $t('world.mudras') }}</h2>
      <p>{{ $t('world.mudrasText') }}</p>
    </header>
    <div class="show">
      <img v-if="near" :src="worldUrl('mind')" class="stars" alt="" decoding="async" />
      <div
        ref="track"
        class="track"
        :class="{ still: free }"
        tabindex="0"
        role="group"
        :aria-label="$t('world.mudras')"
        @scroll.passive="onScroll"
        @keydown.left.prevent="go(-1)"
        @keydown.right.prevent="go(1)"
      >
        <div
          v-for="(id, i) in MUDRAS"
          :key="id"
          class="slide"
          :class="{ on: i === index }"
          @click="i === index || to(i)"
        >
          <HandMudra
            v-if="near && Math.abs(i - index) < 3"
            :id="id"
            :live="i === index"
            :turn="i === index"
            @free="free = $event"
          />
        </div>
      </div>
      <MudraMode class="mode" />
      <q-btn round flat :icon="iBack" class="step" :aria-label="$t('world.prev')" @click="go(-1)" />
      <q-btn
        round
        flat
        :icon="iBack"
        class="step next"
        :aria-label="$t('world.nextOne')"
        @click="go(1)"
      />
    </div>
    <div class="words" aria-live="polite">
      <h3>{{ $t(`mudras.${current}.name`) }}</h3>
      <p class="sub">{{ $t(`mudras.${current}.sub`) }}</p>
      <p class="use">{{ $t(`mudras.${current}.use`) }}</p>
      <dl>
        <dt>{{ $t('world.says') }}</dt>
        <dd>{{ $t(`mudras.${current}.says`) }}</dd>
        <dt>{{ $t('world.how') }}</dt>
        <dd>{{ $t(`mudras.${current}.how`) }}</dd>
      </dl>
      <q-btn no-caps unelevated class="btn" :label="$t('world.practice')" @click="practice" />
    </div>
    <div ref="strip" class="strip" :class="{ all }">
      <button
        v-for="(id, i) in MUDRAS"
        :key="id"
        type="button"
        :aria-label="$t(`mudras.${id}.name`)"
        :aria-pressed="i === index"
        @click="pick(i)"
      >
        <span class="thumb"><HandMudra v-if="near" :id="id" /></span>
        <span v-if="all">{{ $t(`mudras.${id}.name`) }}</span>
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import HandMudra from './HandMudra.vue'
import MudraMode from './MudraMode.vue'
import { useGame } from '@/stores/game'
import { useSession } from '@/stores/session'
import { useSettings } from '@/stores/settings'
import { reducedMotion } from '@/composables/useClock'
import { MUDRAS } from '@/data/rewards'
import { worldUrl } from '@/data/worlds'
import { unlockAudio } from '@/audio/engine'
import { iBack } from '@/icons'

/** `all` lays the small hands out as a full table instead of a strip. */
const props = defineProps({ all: Boolean })
const router = useRouter()
const game = useGame()
const session = useSession()
const settings = useSettings()
const track = ref(null)
const strip = ref(null)
const index = ref(Math.max(0, MUDRAS.indexOf(game.profile.mudra)))
const current = computed(() => MUDRAS[index.value])
/** The hand is unlocked for turning: the row stays where it is. */
const free = ref(false)
watch(
  () => settings.mudras3d,
  () => (free.value = false),
)
/** Nothing here is downloaded before the visitor scrolls close to it. */
const near = ref(false)
const sight = new IntersectionObserver(
  ([e]) => {
    if (!e.isIntersecting) return
    near.value = true
    sight.disconnect()
  },
  { rootMargin: '500px' },
)
const last = MUDRAS.length - 1

const smoothly = (on) => (on && !reducedMotion() ? 'smooth' : 'auto')
function to(i, smooth = true) {
  const slide = track.value?.children[i]
  if (!slide) return
  track.value.scrollTo({
    left: slide.offsetLeft - (track.value.clientWidth - slide.clientWidth) / 2,
    behavior: smoothly(smooth),
  })
}
/** The row is a ring: after the last hand comes the first. */
function go(d) {
  const i = index.value + d
  if (i < 0) to(last, false)
  else if (i > last) to(0, false)
  else to(i)
}
function pick(i) {
  to(i, Math.abs(i - index.value) < 4)
  if (props.all) track.value.scrollIntoView({ block: 'center', behavior: smoothly(true) })
}
function onScroll() {
  const el = track.value
  // the row still rolls while the page is being left
  if (!el) return
  const step = el.children[1].offsetLeft - el.children[0].offsetLeft
  index.value = Math.max(0, Math.min(last, Math.round(el.scrollLeft / step)))
}
watch(
  index,
  (i) => {
    const thumb = strip.value?.children[i]
    if (thumb && !props.all)
      strip.value.scrollTo({
        left: thumb.offsetLeft - (strip.value.clientWidth - thumb.clientWidth) / 2,
        behavior: smoothly(true),
      })
  },
  { flush: 'post', immediate: true },
)
// turning the phone changes the size of the hands, the chosen one stays in the middle
const resize = new ResizeObserver(() => to(index.value, false))
onMounted(() => {
  resize.observe(track.value)
  sight.observe(track.value)
})
onBeforeUnmount(() => {
  resize.disconnect()
  sight.disconnect()
})

function practice() {
  unlockAudio()
  game.profile.mudra = current.value
  session.breath('even', 120, 'mudra')
  router.push('/train')
}
</script>

<style lang="scss" scoped>
.mudras {
  --hand: min(66vw, 42svh, 340px);
  padding: 56px 0 48px;
  background: radial-gradient(circle at 50% 38%, var(--deep-2), var(--deep) 62%);
  color: #fff;
  overflow: hidden;
}
.head {
  max-width: 680px;
  margin-inline: auto;
  padding-inline: 20px;
  text-align: center;
  h2 {
    font-size: clamp(56px, 16vw, 84px);
    line-height: 0.9;
  }
  p {
    margin: 10px auto 0;
    max-width: 40ch;
  }
}
.show {
  position: relative;
  max-width: 900px;
  margin: 18px auto 0;
}
.stars {
  position: absolute;
  left: 50%;
  top: 50%;
  width: calc(var(--hand) * 1.75);
  height: auto;
  margin: calc(var(--hand) * -0.875);
  opacity: 0.3;
  animation: turn 120s linear infinite;
  pointer-events: none;
}
@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
.track {
  position: relative;
  display: flex;
  padding: 14px calc(50% - var(--hand) / 2);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  outline-offset: -4px;
  &.still {
    overflow-x: hidden;
  }
  &::-webkit-scrollbar {
    display: none;
  }
}
.slide {
  flex: none;
  width: var(--hand);
  height: var(--hand);
  scroll-snap-align: center;
  scroll-snap-stop: always;
  opacity: 0.22;
  transform: scale(0.62);
  transition:
    transform 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.2),
    opacity 0.3s;
  &.on {
    opacity: 1;
    transform: none;
    filter: drop-shadow(0 0 22px rgb(143 178 255 / 0.55));
  }
}
// in the empty corner over the right arrow
.mode {
  position: absolute;
  z-index: 2;
  right: 12px;
  top: 0;
}
.step {
  position: absolute;
  left: 4px;
  top: calc(50% - 24px);
  width: 48px;
  height: 48px;
  &.next {
    left: auto;
    right: 4px;
    transform: scaleX(-1);
  }
}
.words {
  max-width: 440px;
  min-height: 318px;
  margin: 6px auto 0;
  padding-inline: 20px;
  display: grid;
  justify-items: center;
  align-content: start;
  text-align: center;
  h3 {
    font-family: var(--display);
    font-size: 54px;
    font-weight: 800;
    line-height: 0.95;
  }
  .sub {
    color: var(--deep-mark);
    font-weight: 700;
  }
  .use {
    margin-top: 10px;
    font-size: 20px;
    line-height: 1.35;
    text-wrap: balance;
  }
  .btn {
    width: 100%;
    margin-top: 20px;
    background: var(--deep-mark);
    color: var(--deep);
  }
}
dl {
  width: 100%;
  margin: 16px 0 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px 14px;
  text-align: start;
  font-size: 16px;
  line-height: 1.35;
}
dt {
  color: var(--deep-sub);
}
dd {
  margin: 0;
}
.strip {
  position: relative;
  display: flex;
  gap: 2px;
  margin-top: 24px;
  padding: 4px 20px 12px;
  overflow-x: auto;
  button {
    flex: none;
    width: 60px;
    padding: 6px;
    border: 0;
    border-radius: 16px;
    background: none;
    color: #fff;
    font: inherit;
    font-size: 14px;
    line-height: 1.2;
    opacity: 0.6;
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .thumb {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
  button[aria-pressed='true'] {
    opacity: 1;
    background: rgb(255 255 255 / 0.16);
  }
  &.all {
    max-width: 720px;
    margin: 36px auto 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: 8px;
    button {
      width: auto;
      min-width: 0;
      padding: 8px 2px 10px;
      opacity: 0.85;
    }
    .thumb {
      width: 72%;
      margin: 0 auto 6px;
    }
  }
}
@media (min-width: 760px) {
  .strip:not(.all) {
    justify-content: safe center;
  }
}
</style>
