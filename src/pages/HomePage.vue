<template>
  <q-page class="home">
    <section
      ref="stage"
      class="stage"
      :class="{ gl, leaving, night }"
      :style="{ backgroundImage: gl ? 'none' : `url(${worldUrl('home')})` }"
    >
      <canvas ref="canvas" class="view" aria-hidden="true" />
      <h1 class="hidden-title">{{ $t('app.name') }}</h1>
      <div class="orbs">
        <a
          v-for="id in WORLDS"
          :key="id"
          :ref="(el) => (buttons[id] = el)"
          :href="`#/${id}`"
          class="orb"
          :class="[id, { cared: cared[id] }]"
          :style="gl ? {} : { background: `url(${orbUrl(id)}) 50% / cover #1b1c4d` }"
          :aria-label="
            $t('home.enter', { what: $t(`pillars.${id}`) }) +
            (cared[id] ? `, ${$t('home.cared')}` : '')
          "
          @click.prevent="enter(id)"
          @pointerenter="scene?.hover(id, true)"
          @pointerleave="scene?.hover(id, false)"
        >
          <span>{{ $t(`pillars.${id}`) }}</span>
          <q-icon v-if="cared[id]" :name="iCheck" size="24px" class="tick" />
        </a>
      </div>
      <ChallengeCard class="challenge" />
    </section>

    <section class="today">
      <h2>{{ $t('home.today') }}</h2>
      <DailyTasks />
    </section>

    <MudraCarousel />
    <MessageBand />
  </q-page>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import ChallengeCard from '@/components/ChallengeCard.vue'
import DailyTasks from '@/components/DailyTasks.vue'
import MessageBand from '@/components/MessageBand.vue'
import MudraCarousel from '@/components/MudraCarousel.vue'
import { useGame } from '@/stores/game'
import { useSkin } from '@/composables/useSkin'
import { reducedMotion } from '@/composables/useClock'
import { WORLDS, orbUrl, worldUrl } from '@/data/worlds'
import { iCheck } from '@/icons'

const router = useRouter()
const game = useGame()
const $q = useQuasar()
const { id: skin } = useSkin()
/** Dark mode and the ninja look turn the sunrise into a moonlit night. */
const night = computed(() => $q.dark.isActive || skin.value === 'ninja')
const cared = computed(() => game.caredToday)

const stage = ref(null)
const canvas = ref(null)
const buttons = reactive({})
const gl = ref(false)
const leaving = ref(false)
let scene = null
let resize = null
let gone = false

function layout() {
  if (!scene || !stage.value) return
  const o = stage.value.getBoundingClientRect()
  const rects = Object.fromEntries(
    WORLDS.map((id) => {
      const b = buttons[id].getBoundingClientRect()
      return [id, { x: b.x - o.x, y: b.y - o.y, width: b.width, height: b.height }]
    }),
  )
  scene.layout(o.width, o.height, rects)
}

onMounted(async () => {
  try {
    // three.js is only needed here, so it loads on its own
    const { createHomeScene } = await import('@/three/homeScene')
    if (gone) return
    scene = createHomeScene(canvas.value, { still: reducedMotion() })
  } catch {
    return // no WebGL: the painted background and plain spheres stay
  }
  scene.setNight(night.value)
  scene.cared(cared.value)
  await nextTick()
  layout()
  resize = new ResizeObserver(layout)
  resize.observe(stage.value)
  document.fonts?.ready.then(layout)
  await scene.ready
  if (!gone) gl.value = true
})
onBeforeUnmount(() => {
  gone = true
  resize?.disconnect()
  scene?.dispose()
  scene = null
})
watch(night, (n) => scene?.setNight(n))
watch(cared, (c) => scene?.cared(c))

async function enter(id) {
  if (leaving.value) return
  leaving.value = true
  if (gl.value) await scene?.enter(id)
  router.push(`/${id}`)
}
</script>

<style lang="scss" scoped>
.stage {
  position: relative;
  min-height: calc(100svh - var(--nav-h));
  padding-top: var(--head-h);
  display: flex;
  flex-direction: column;
  background-size: cover;
  background-position: 36% 0;
  color: #fff;
  overflow: hidden;
  isolation: isolate;
}
.stage::after {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 55% 0 0;
  background: linear-gradient(
    transparent,
    color-mix(in srgb, var(--shade) 82%, transparent) 60%,
    var(--shade)
  );
}
/* without WebGL the photo itself is dyed */
.night {
  background-color: #33448f;
  background-blend-mode: luminosity;
}
.view {
  position: absolute;
  z-index: -2;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
}
.gl > .view {
  opacity: 1;
}
.hidden-title {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.orbs {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  place-content: center;
  gap: 14px 10px;
  width: 100%;
  max-width: 440px;
  margin-inline: auto;
  padding: 14px 16px 18px;
}
.orb {
  justify-self: center;
  width: min(100%, 176px, 22svh);
  aspect-ratio: 1;
  display: grid;
  place-content: center;
  justify-items: center;
  border-radius: 50%;
  color: #fff;
  text-decoration: none;
  font-family: var(--display);
  font-weight: 800;
  font-size: clamp(38px, 11vw, 52px);
  line-height: 1;
  text-shadow: 0 1px 14px rgb(0 0 0 / 0.75);
}
.tick {
  position: absolute;
  margin-top: 78px;
}
.leaving {
  h1,
  .orb,
  .challenge {
    opacity: 0;
    transition: opacity 0.25s;
  }
}
.challenge {
  width: 100%;
  max-width: 480px;
  margin-inline: auto;
  padding: 0 20px 26px;
}
.today {
  max-width: 520px;
  margin-inline: auto;
  padding: 36px 20px 56px;
  h2 {
    margin-bottom: 8px;
    font-size: clamp(56px, 16vw, 84px);
    line-height: 0.9;
  }
}
@media (max-height: 740px) and (max-width: 759px) {
  .orb {
    width: min(100%, 23svh);
  }
}
@media (min-width: 760px) {
  .orbs {
    max-width: 1000px;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 24px;
  }
  .orb {
    width: min(100%, 230px, 32svh);
    font-size: 58px;
  }
}
</style>
