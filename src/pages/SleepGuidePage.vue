<template>
  <!-- made for the dark: after a while everything but the voice fades away -->
  <div class="guide" :class="{ dim: quiet, ended }" @pointerdown="wakeUp" @keydown="wakeUp">
    <AppPicture :src="worldUrl('sleep')" :preview="previewOf('sleep')" class="sky" />
    <header>
      <q-btn flat round :icon="iClose" :aria-label="$t('common.close')" to="/sleep" />
    </header>

    <main>
      <p v-if="failed" role="alert">{{ $t('guide.failed') }}</p>
      <template v-else-if="ended">
        <p class="line">{{ $t('guide.night') }}</p>
      </template>
      <template v-else-if="!begun">
        <h1>{{ $t('sleep.fall') }}</h1>
        <p class="lead">{{ $t('guide.text') }}</p>
        <div class="voices" role="radiogroup" :aria-label="$t('guide.voice')">
          <button
            v-for="v in VOICES"
            :key="v"
            type="button"
            class="option"
            role="radio"
            :aria-checked="voice === v"
            @click="settings.guideVoice = v"
          >
            {{ $t(`guide.${v}`) }}
          </button>
        </div>
        <p class="sub">{{ $t('guide.tip') }}</p>
      </template>
      <template v-else>
        <p class="sub">{{ $t(`guide.parts.${chapter}`) }}</p>
        <p :key="now" class="line" aria-hidden="true">{{ line }}</p>
      </template>
    </main>

    <footer>
      <q-btn
        v-if="ended || failed"
        no-caps
        unelevated
        class="btn quiet"
        :label="$t('common.close')"
        to="/sleep"
      />
      <template v-else>
        <q-btn
          v-if="!begun"
          no-caps
          unelevated
          class="btn"
          :loading="loading"
          :label="$t('guide.start')"
          @click="play"
        />
        <template v-else>
          <div class="keys">
            <q-btn flat round :icon="iPrev" :aria-label="$t('guide.back')" @click="jump(-1)" />
            <q-btn
              round
              unelevated
              size="22px"
              class="main-key"
              :loading="loading"
              :icon="playing ? iPause : iPlay"
              :aria-label="$t(playing ? 'player.pause' : 'player.play')"
              @click="playing ? audio.pause() : play()"
            />
            <q-btn flat round :icon="iNext" :aria-label="$t('guide.forward')" @click="jump(1)" />
          </div>
          <span class="bar" aria-hidden="true"
            ><i :style="{ transform: `scaleX(${at / (guide?.length || 1)})` }"
          /></span>
          <p class="sub num">{{ $t('guide.left', { n: Math.ceil(left / 60) }) }}</p>
        </template>
      </template>
    </footer>
    <audio
      ref="audio"
      :src="local || src"
      preload="none"
      @playing="onPlaying"
      @waiting="loading = true"
      @pause="playing = false"
      @timeupdate="at = audio.currentTime"
      @ended="finish"
      @error="onError"
    />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppPicture from '@/components/AppPicture.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { previewOf, worldUrl } from '@/data/worlds'
import { stopMusic } from '@/audio/engine'
import { iClose, iNext, iPause, iPlay, iPrev } from '@/icons'

const VOICES = ['her', 'him']
const TIMES = {
  'bg-her': () => import('@/data/guide/bg-her.json'),
  'bg-him': () => import('@/data/guide/bg-him.json'),
  'en-her': () => import('@/data/guide/en-her.json'),
  'en-him': () => import('@/data/guide/en-him.json'),
}
const { t } = useI18n()
const game = useGame()
const settings = useSettings()

const audio = ref(null)
const guide = ref(null)
const begun = ref(false)
const playing = ref(false)
const loading = ref(false)
const ended = ref(false)
const failed = ref(false)
const quiet = ref(false)
const at = ref(0)
let saved = false
let rest = 0

const voice = computed(() => (VOICES.includes(settings.guideVoice) ? settings.guideVoice : 'her'))
const name = computed(() => `${settings.lang === 'en' ? 'en' : 'bg'}-${voice.value}`)
const src = computed(() => `${import.meta.env.BASE_URL ?? './'}audio/sleep-${name.value}.mp3`)
/** The whole recording in memory, for servers that cannot send a part of a file. */
const local = ref('')
function freeLocal() {
  if (local.value) URL.revokeObjectURL(local.value)
  local.value = ''
}
watch(
  name,
  async (n) => {
    freeLocal()
    try {
      const times = (await TIMES[n]()).default
      if (n === name.value) guide.value = times
    } catch {
      // the voice works without the words on screen
    }
  },
  { immediate: true },
)

const lines = computed(() => guide.value?.lines ?? [])
/** The sentence being spoken, or the last one during a pause. */
const now = computed(() => lines.value.findLastIndex(([from]) => from <= at.value + 0.2))
const line = computed(() => lines.value[now.value]?.[3] ?? '')
const chapter = computed(() => lines.value[Math.max(0, now.value)]?.[2] ?? 'settle')
const left = computed(() => Math.max(0, (guide.value?.length ?? 0) - at.value))
const spoken = computed(() => lines.value.at(-1)?.[1] ?? Infinity)
watch(at, (s) => s > spoken.value && save())

async function play() {
  stopMusic()
  loading.value = true
  try {
    await audio.value.play()
  } catch (e) {
    loading.value = false
    if (e.name !== 'AbortError') failed.value = true
  }
}
function onPlaying() {
  loading.value = false
  playing.value = true
  if (begun.value) return wakeUp()
  begun.value = true
  wakeUp()
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t('sleep.fall'),
      artist: t('app.name'),
    })
  }
  // keep the recording for nights without a connection
  if (navigator.serviceWorker?.controller) fetch(src.value, { priority: 'low' }).catch(() => {})
}
function onError() {
  loading.value = false
  failed.value = true
}
/** One sentence back or forward. */
async function jump(d) {
  const target = lines.value[Math.min(lines.value.length - 1, Math.max(0, now.value + d))]
  if (!target) return
  const to = Math.max(0, target[0] - 0.4)
  const { seekable } = audio.value
  if (local.value || (seekable.length && seekable.end(seekable.length - 1) > to)) {
    audio.value.currentTime = to
    return
  }
  loading.value = true
  try {
    local.value = URL.createObjectURL(await (await fetch(src.value)).blob())
    await nextTick()
    audio.value.currentTime = to
    await audio.value.play()
  } catch {
    freeLocal()
    loading.value = false
  }
}
/** Counted once the voice has said good night, nobody should tap anything then. */
function save() {
  if (saved) return
  saved = true
  game.finishSession({ kind: 'sleep', secs: Math.round(spoken.value) })
}
function finish() {
  save()
  ended.value = true
  playing.value = false
}
function wakeUp() {
  quiet.value = false
  clearTimeout(rest)
  rest = setTimeout(() => (quiet.value = playing.value), 20_000)
}
onBeforeUnmount(() => {
  freeLocal()
  clearTimeout(rest)
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null
})
</script>

<style lang="scss" scoped>
.guide {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding: calc(8px + env(safe-area-inset-top)) 20px calc(28px + env(safe-area-inset-bottom));
  background: #050817;
  color: #dfe4ff;
  overflow-y: auto;
  isolation: isolate;
}
.sky {
  position: fixed;
  z-index: -1;
  inset: 0;
  object-fit: cover;
  object-position: 50% 0;
  opacity: 0.62;
  transition: opacity 3s;
}
.sky :deep(.ring) {
  top: 44px;
  width: 28px;
  border-width: 3px;
}
main {
  flex: 1;
  width: 100%;
  max-width: 480px;
  margin-inline: auto;
  display: grid;
  align-content: center;
  gap: 16px;
}
h1 {
  color: #fff;
  font-size: min(16vw, 76px);
  line-height: 0.9;
}
.lead {
  font-size: 19px;
  line-height: 1.45;
}
.sub {
  color: #a9b4e6;
}
.voices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  .option {
    background: rgb(255 255 255 / 0.1);
    color: #fff;
    text-align: center;
    &[aria-checked='true'] {
      box-shadow: inset 0 0 0 3px #ffd98a;
    }
  }
}
.line {
  min-height: 5.2em;
  color: #fff;
  font-size: 25px;
  line-height: 1.4;
  text-wrap: balance;
  animation: come 1.6s both;
}
@keyframes come {
  from {
    opacity: 0;
  }
}
footer {
  width: 100%;
  max-width: 480px;
  margin-inline: auto;
  display: grid;
  gap: 14px;
  text-align: center;
  .btn {
    min-height: 60px;
    background: #ffd98a;
    color: #18235a;
    font-size: 20px;
    &.quiet {
      background: rgb(255 255 255 / 0.1);
      color: #dfe4ff;
    }
  }
}
.keys {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 28px;
}
.main-key {
  background: #ffd98a;
  color: #18235a;
}
.bar {
  height: 4px;
  border-radius: 9px;
  background: rgb(255 255 255 / 0.16);
  overflow: hidden;
  i {
    display: block;
    height: 100%;
    background: #a9b4e6;
    transform-origin: 0 50%;
  }
}
header,
main,
footer {
  transition: opacity 3s;
}
.dim {
  .sky {
    opacity: 0.1;
  }
  header,
  main,
  footer {
    opacity: 0.12;
  }
}
.ended .sky {
  opacity: 0.1;
}
</style>
