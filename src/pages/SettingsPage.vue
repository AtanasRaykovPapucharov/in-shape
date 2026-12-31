<template>
  <q-page>
    <div class="wrap page">
      <h1>{{ $t('settings.title') }}</h1>
      <section class="stack">
        <h2>{{ $t('settings.skin') }}</h2>
        <p class="sub">{{ $t('settings.skinText') }}</p>
        <SkinPicker />
      </section>

      <section class="section">
        <h2>{{ $t('settings.language') }}</h2>
        <div class="cols" role="radiogroup" :aria-label="$t('settings.language')">
          <button
            v-for="[l, n] in [
              ['bg', 'Български'],
              ['en', 'English'],
            ]"
            :key="l"
            type="button"
            class="option"
            role="radio"
            :lang="l"
            :aria-checked="settings.lang === l"
            @click="settings.lang = l"
          >
            {{ n }}
          </button>
        </div>
      </section>

      <section class="section">
        <h2>{{ $t('settings.theme') }}</h2>
        <div class="cols three" role="radiogroup" :aria-label="$t('settings.theme')">
          <button
            v-for="m in ['auto', 'light', 'dark']"
            :key="m"
            type="button"
            class="option"
            role="radio"
            :aria-checked="settings.theme === m"
            @click="settings.theme = m"
          >
            {{ $t(`settings.themes.${m}`) }}
          </button>
        </div>
      </section>

      <section class="section">
        <h2>{{ $t('colors.title') }}</h2>
        <ColorStudio />
      </section>

      <section class="section">
        <h2>{{ $t('settings.music') }}</h2>
        <q-toggle
          v-model="settings.music"
          :label="$t('settings.music')"
          class="toggle"
          left-label
        />
        <label class="slider">
          <span>{{ $t('settings.volume') }}</span>
          <q-slider
            v-model="settings.volume"
            :min="0"
            :max="1"
            :step="0.05"
            :aria-label="$t('settings.volume')"
          />
        </label>
        <div class="stack" role="radiogroup" :aria-label="$t('settings.track')">
          <div v-for="(day, id) in TRACKS" :key="id" class="track">
            <button
              type="button"
              class="option"
              role="radio"
              :aria-checked="settings.track === id"
              :disabled="!game.isOpen.track(id)"
              @click="settings.track = id"
            >
              <q-icon :name="game.isOpen.track(id) ? iMusic : iLock" size="22px" />
              <span
                >{{ $t(`tracks.${id}`)
                }}<template v-if="!game.isOpen.track(id)"
                  >, {{ $t('common.opensDay', { n: day }).toLowerCase() }}</template
                ></span
              >
            </button>
            <q-btn
              v-if="game.isOpen.track(id)"
              flat
              round
              :icon="heard === id ? iPause : iPlay"
              :aria-label="`${$t(heard === id ? 'settings.stopListen' : 'settings.listen')}: ${$t(`tracks.${id}`)}`"
              @click="listen(id)"
            />
          </div>
        </div>
      </section>

      <section class="section">
        <q-toggle
          v-model="settings.voice"
          :label="$t('settings.voice')"
          class="toggle"
          left-label
        />
        <p v-if="settings.voice && noVoice" class="sub">{{ $t('settings.noVoice') }}</p>
        <q-toggle v-model="settings.cues" :label="$t('settings.cues')" class="toggle" left-label />
        <q-toggle
          v-model="settings.haptics"
          :label="$t('settings.haptics')"
          class="toggle"
          left-label
        />
        <q-toggle
          v-model="settings.freePace"
          :label="$t('settings.pace')"
          class="toggle"
          left-label
        />
        <p class="sub">{{ $t('settings.paceText') }}</p>
      </section>

      <section v-if="!game.finished" id="reminder" class="section">
        <h2>{{ $t('remind.name') }}</h2>
        <ReminderCard />
      </section>

      <section id="goals" class="section">
        <h2>{{ $t('settings.goals') }}</h2>
        <p class="sub">{{ $t('settings.goalsText') }}</p>
        <GoalPicker />
      </section>

      <section class="section">
        <h2>{{ $t('settings.level') }}</h2>
        <div class="cols three" role="radiogroup" :aria-label="$t('settings.level')">
          <button
            v-for="l in Object.keys(LEVELS)"
            :key="l"
            type="button"
            class="option"
            role="radio"
            :aria-checked="game.profile.level === l"
            @click="game.profile.level = l"
          >
            {{ $t(`settings.levels.${l}`) }}
          </button>
        </div>
      </section>

      <section class="section">
        <h2>{{ $t('settings.health') }}</h2>
        <HealthPicker />
      </section>

      <section class="section">
        <h2>{{ $t('settings.data') }}</h2>
        <p class="sub">{{ $t('settings.dataText') }}</p>
        <q-btn no-caps unelevated class="btn quiet" :label="$t('settings.export')" @click="copy" />
        <textarea
          v-if="backup"
          ref="area"
          class="text"
          readonly
          rows="5"
          :value="backup"
          :aria-label="$t('settings.export')"
          @focus="$event.target.select()"
        />
        <q-btn
          no-caps
          unelevated
          class="btn quiet"
          :label="$t('settings.import')"
          @click="importing = true"
        />
        <q-btn
          no-caps
          unelevated
          class="btn line"
          :label="$t('settings.reset')"
          @click="resetting = true"
        />
      </section>
      <div class="more">
        <HubLink />
        <router-link to="/about"
          ><q-icon :name="iSafety" size="24px" />{{ $t('about.title') }}</router-link
        >
      </div>
    </div>

    <q-dialog v-model="importing">
      <div class="sheet stack box">
        <h2>{{ $t('settings.import') }}</h2>
        <p>{{ $t('settings.importText') }}</p>
        <textarea v-model="text" class="text" rows="6" :aria-label="$t('settings.import')" />
        <p v-if="bad" class="bad" role="alert">{{ $t('settings.importBad') }}</p>
        <q-btn
          no-caps
          unelevated
          class="btn"
          :disable="!text.trim()"
          :label="$t('settings.import')"
          @click="restore"
        />
        <q-btn v-close-popup no-caps unelevated class="btn quiet" :label="$t('common.close')" />
      </div>
    </q-dialog>
    <q-dialog v-model="resetting">
      <div class="sheet stack box">
        <h2>{{ $t('settings.reset') }}?</h2>
        <p>{{ $t('settings.resetText') }}</p>
        <q-btn v-close-popup no-caps unelevated class="btn" :label="$t('common.close')" />
        <q-btn
          no-caps
          unelevated
          class="btn danger"
          :label="$t('settings.resetYes')"
          @click="reset"
        />
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import ColorStudio from '@/components/ColorStudio.vue'
import GoalPicker from '@/components/GoalPicker.vue'
import HealthPicker from '@/components/HealthPicker.vue'
import HubLink from '@/components/HubLink.vue'
import ReminderCard from '@/components/ReminderCard.vue'
import SkinPicker from '@/components/SkinPicker.vue'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { LEVELS } from '@/data/plan'
import { TRACKS } from '@/data/rewards'
import { playMusic, setVolume, stopMusic, unlockAudio, voiceFor } from '@/audio/engine'
import { iLock, iMusic, iPause, iPlay, iSafety } from '@/icons'

const $q = useQuasar()
const router = useRouter()
const { t } = useI18n()
const game = useGame()
const settings = useSettings()

const heard = ref(null)
function listen(id) {
  if (heard.value === id) {
    stopMusic()
    heard.value = null
    return
  }
  unlockAudio()
  setVolume(settings.volume)
  playMusic(id)
  heard.value = id
}
watch(() => settings.volume, setVolume)

const noVoice = ref(false)
const checkVoice = () => (noVoice.value = !voiceFor(settings.lang))
watch(() => settings.lang, checkVoice)
onMounted(() => {
  checkVoice()
  window.speechSynthesis?.addEventListener?.('voiceschanged', checkVoice)
})
onBeforeUnmount(() => {
  stopMusic()
  window.speechSynthesis?.removeEventListener?.('voiceschanged', checkVoice)
})

const backup = ref('')
async function copy() {
  backup.value = game.exportJson()
  try {
    await navigator.clipboard.writeText(backup.value)
    $q.notify({ message: t('settings.exported'), color: 'positive' })
  } catch {
    $q.notify({ message: t('settings.exportFail'), color: 'dark' })
  }
}
const importing = ref(false)
const text = ref('')
const bad = ref(false)
watch(text, () => (bad.value = false))
function restore() {
  if (!game.importJson(text.value)) {
    bad.value = true
    return
  }
  importing.value = false
  text.value = ''
  $q.notify({ message: t('settings.imported'), color: 'positive' })
}
const resetting = ref(false)
function reset() {
  resetting.value = false
  game.reset()
  router.replace('/welcome')
}
</script>

<style lang="scss" scoped>
.page {
  padding-top: calc(24px + var(--head-h));
}
h1 {
  margin-bottom: 28px;
}
// a phone has no side menu, so its last two links end this page
.more {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 18px;
  margin-top: 36px;
  a {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    color: var(--ink);
    font-weight: 650;
  }
  @media (min-width: 960px) {
    display: none;
  }
}
.cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  .option {
    justify-content: center;
    text-align: center;
    padding-inline: 8px;
  }
  &.three {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.toggle {
  justify-content: space-between;
  min-height: 48px;
  font-weight: 650;
}
.slider {
  display: grid;
  gap: 2px;
  padding-inline: 2px 10px;
}
.track {
  display: flex;
  align-items: center;
  gap: 6px;
}
.text {
  width: 100%;
  padding: 12px;
  border: 1.5px solid var(--line);
  border-radius: 12px;
  background: var(--bg);
  color: var(--ink);
  font-size: 16px;
  resize: vertical;
}
.box {
  border-radius: 24px !important;
}
.bad {
  color: #b8325a;
  font-weight: 650;
}
.body--dark .bad {
  color: #ff9db8;
}
</style>
