<template>
  <q-page class="home">
    <section ref="stage" class="stage" :class="{ gl, leaving: passage.id, night }">
      <AppPicture ref="photo" :src="worldUrl('home')" :preview="previewOf('home')" class="photo" />
      <canvas ref="canvas" class="view" aria-hidden="true" />
      <div class="orbs">
        <a
          v-for="id in WORLDS"
          :key="id"
          :ref="(el) => (buttons[id] = el)"
          :href="`#/${id}`"
          class="orb"
          :class="[id, { chosen: passage.id === id }]"
          :aria-label="
            $t('home.enter', { what: $t(`pillars.${id}`) }) +
            (cared[id] ? `, ${$t('home.cared')}` : '')
          "
          @click.prevent="enter(id)"
          @pointerenter="hover(id, true)"
          @pointerleave="hover(id, false)"
        >
          <AppPicture :ref="(c) => (balls[id] = c)" :src="orbUrl(id)" class="ball" />
          <span class="name">{{ $t(`pillars.${id}`) }}</span>
          <q-icon v-if="cared[id]" :name="iCheck" size="24px" class="tick" />
        </a>
      </div>
      <h1>{{ $t('home.title') }}</h1>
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
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import AppPicture from '@/components/AppPicture.vue'
import ChallengeCard from '@/components/ChallengeCard.vue'
import DailyTasks from '@/components/DailyTasks.vue'
import MessageBand from '@/components/MessageBand.vue'
import MudraCarousel from '@/components/MudraCarousel.vue'
import { useGame } from '@/stores/game'
import { useSkin } from '@/composables/useSkin'
import { reducedMotion } from '@/composables/useClock'
import { passTo, passage } from '@/composables/usePassage'
import { WORLDS, orbUrl, previewOf, worldUrl } from '@/data/worlds'
import { whenCalm } from '@/core/calm'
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
const photo = ref(null)
const buttons = reactive({})
const balls = {}
const gl = ref(false)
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

/** The page is complete without this; the moving version slides in once everything is calm. */
async function bringToLife() {
  const still = reducedMotion()
  try {
    const elements = { home: photo.value.img }
    for (const id of WORLDS) elements[id] = balls[id].img
    const [{ createHomeScene }] = await Promise.all([
      import('@/gl/homeScene'),
      ...Object.values(elements).map((img) => img.decode()),
    ])
    if (gone) return
    const make = (images) =>
      createHomeScene(canvas.value, images, { still, onLost: () => (gl.value = false) })
    try {
      scene = make(elements)
    } catch (e) {
      if (e.name !== 'SecurityError') throw e
      // in a sandboxed frame WebGL only reads pictures requested with permission
      const allowed = await Promise.all(
        Object.entries(elements).map(async ([id, { src }]) => {
          const img = Object.assign(new Image(), { crossOrigin: 'anonymous', src })
          await img.decode()
          return [id, img]
        }),
      )
      if (gone) return
      scene = make(Object.fromEntries(allowed))
    }
  } catch {
    return // no WebGL or a missing picture: the still photo and spheres stay
  }
  scene.setNight(night.value)
  scene.cared(cared.value)
  layout()
  resize = new ResizeObserver(layout)
  resize.observe(stage.value)
  document.fonts?.ready.then(layout)
  gl.value = true
}
onMounted(() => whenCalm(() => !gone && bringToLife()))
onBeforeUnmount(() => {
  gone = true
  resize?.disconnect()
  scene?.dispose()
  scene = null
})
watch(night, (n) => scene?.setNight(n))
watch(cared, (c) => scene?.cared(c))

const hover = (id, on) => scene?.hover(id, on)
function enter(id) {
  scene?.choose(id)
  passTo(id, router)
}
</script>

<style lang="scss" scoped>
.stage {
  position: relative;
  min-height: calc(100svh - var(--nav-h));
  padding-top: var(--head-h);
  display: flex;
  flex-direction: column;
  color: #fff;
  background: var(--shade);
  overflow: hidden;
  isolation: isolate;
}
.stage::after {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 46% 0 0;
  background: linear-gradient(
    transparent,
    color-mix(in srgb, var(--shade) 82%, transparent) 60%,
    var(--shade)
  );
}
.photo {
  position: absolute;
  z-index: -3;
  inset: 0;
  object-fit: cover;
  object-position: 36% 0;
}
/* the still photo is dyed for the night, the moving one does it in its own way */
.night .photo::after {
  content: '';
  position: absolute;
  inset: 0;
  background: #2b3c8c;
  mix-blend-mode: color;
  box-shadow: inset 0 0 0 100vmax rgb(8 12 44 / 0.45);
}
/* the blurred sky is enough of a sign, the balls carry the rings */
.photo :deep(.ring) {
  display: none;
}
.ball :deep(.ring) {
  width: 100%;
}
.view {
  position: absolute;
  z-index: -2;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.7s;
}
.gl > .view {
  opacity: 1;
}
h1 {
  width: 100%;
  max-width: 480px;
  margin: auto auto 14px;
  padding-inline: 20px;
  font-size: min(12.4vw, 60px);
  line-height: 0.95;
  text-wrap: balance;
  text-shadow: 0 1px 18px rgb(0 0 0 / 0.5);
  transition: opacity 0.35s;
}
.orbs {
  --o: min(50vw - 21px, 176px, 22svh);
  --rows: 2 * var(--o) + 14px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  justify-content: center;
  gap: 14px 10px;
  width: 100%;
  max-width: 440px;
  margin-inline: auto;
  /* in the middle between the header and the card, whatever the title below needs */
  padding: max(8px, (100svh - var(--nav-h) - var(--head-h) - 180px - (var(--rows))) / 2) 16px 8px;
}
.orb {
  position: relative;
  justify-self: center;
  width: var(--o);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  text-decoration: none;
  transition: opacity 0.35s;
}
.ball {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: #2a2540;
  transition:
    transform 0.6s cubic-bezier(0.3, 0, 0.2, 1),
    opacity 0.5s 0.2s;
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: radial-gradient(circle at 34% 22%, rgb(255 255 255 / 0.4), transparent 26%);
    box-shadow: inset 0 0 26px 6px rgb(0 0 0 / 0.45);
  }
}
.gl .ball {
  opacity: 0;
}
.name {
  position: relative;
  font-family: var(--display);
  font-weight: 800;
  font-size: clamp(38px, 11vw, 52px);
  line-height: 1;
  text-shadow: 0 1px 14px rgb(0 0 0 / 0.75);
}
.tick {
  position: absolute;
  top: 66%;
}
/* going into a world: a small nod of the sphere, the rest steps back */
.leaving {
  h1,
  .orb:not(.chosen),
  .challenge {
    opacity: 0;
  }
  .chosen .ball {
    transform: scale(1.1);
  }
}
.challenge {
  transition: opacity 0.35s;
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
  h1 {
    margin-bottom: 8px;
    font-size: 7vw;
  }
  .orbs {
    --o: min(50vw - 21px, 21.5svh);
    gap: 10px;
    padding-bottom: 10px;
  }
  .challenge {
    padding-bottom: 16px;
  }
}
@media (min-width: 760px) {
  h1 {
    max-width: none;
    font-size: min(8.4svh, 5.6vw, 72px);
    text-align: center;
  }
  .orbs {
    --o: min(25vw - 80px, 230px, 32svh);
    --rows: var(--o);
    max-width: 1000px;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 24px;
  }
  .name {
    font-size: 58px;
  }
}
/* a phone lying on its side */
@media (max-height: 480px) {
  h1 {
    margin-bottom: 6px;
    font-size: 30px;
  }
  .orbs {
    --o: min(20vw, 27svh);
    --rows: var(--o);
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding-block: 4px 8px;
  }
  .name {
    font-size: 40px;
  }
  .challenge {
    padding-bottom: 12px;
  }
}
</style>
