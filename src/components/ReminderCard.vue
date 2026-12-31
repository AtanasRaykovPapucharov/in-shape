<template>
  <div class="stack">
    <p class="sub">{{ $t('remind.text', { n: days }, days) }}</p>
    <label class="at">
      <span>{{ $t('remind.time') }}</span>
      <input v-model="time" type="time" class="num" />
    </label>
    <div class="ways">
      <q-btn
        no-caps
        unelevated
        class="btn quiet"
        :href="google"
        target="_blank"
        rel="noopener"
        :label="$t('remind.google')"
        @click="keep"
      />
      <q-btn no-caps unelevated class="btn quiet" :label="$t('remind.file')" @click="download" />
    </div>
    <p v-if="settings.reminder.set" class="set" role="status">
      <q-icon :name="iAlarm" size="22px" />{{ $t('remind.set', { time: settings.reminder.set }) }}
    </p>
    <p class="sub">{{ $t('remind.hint') }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { exportFile, useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useGame } from '@/stores/game'
import { useSettings } from '@/stores/settings'
import { DAYS } from '@/data/plan'
import { validTime } from '@/data/sleep'
import { calendarFile, firstDate, googleLink } from '@/core/calendar'
import { iAlarm } from '@/icons'

const URL = 'https://gamebookhub.com/inshape/'

const $q = useQuasar()
const { t } = useI18n()
const game = useGame()
const settings = useSettings()

const time = computed({
  get: () => settings.reminder.time,
  set: (v) => validTime(v) && (settings.reminder.time = v),
})
const days = computed(() => DAYS - game.done)
const event = () => ({
  date: firstDate(time.value, { doneToday: game.waiting }),
  time: time.value,
  days: days.value,
  title: t('remind.title'),
  text: t('remind.event'),
  url: URL,
})
const google = computed(() =>
  googleLink({ ...event(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
)
const keep = () => (settings.reminder.set = time.value)
function download() {
  const ok = exportFile('in-shape.ics', calendarFile(event()), 'text/calendar;charset=utf-8')
  if (ok === true) keep()
  else $q.notify({ message: t('remind.fail'), color: 'dark' })
}
</script>

<style lang="scss" scoped>
.at {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-weight: 650;
  input {
    min-height: 52px;
    padding: 4px 14px;
    border: 1.5px solid var(--line);
    border-radius: 12px;
    background: var(--bg);
    color: var(--ink);
    font: inherit;
    font-size: 24px;
    font-weight: 750;
  }
}
.ways {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px;
}
.set {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 650;
  .q-icon {
    flex: none;
    color: var(--mark);
  }
}
</style>
