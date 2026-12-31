import { defineStore } from 'pinia'
import { mergeState, storage } from '@/core/storage'

const KEY = 'forma.settings.v1'

const defaults = () => ({
  lang: '',
  skin: 'classic', // classic | ninja
  theme: 'auto', // auto | light | dark
  colors: { preset: 'original', custom: {} }, // see src/core/palette.js
  track: 'dawn',
  music: true,
  volume: 0.5,
  voice: true,
  guideVoice: 'her', // her | him, the voice that leads into sleep
  cues: true,
  haptics: true,
  mudras3d: false, // the 24 hands: drawings or 3D
  freePace: false,
  reminder: { time: '08:00', set: '' }, // `set`: the time that went into the calendar
})

export const useSettings = defineStore('settings', {
  state: () => mergeState(defaults(), storage.get(KEY)),
  actions: {
    persist() {
      this.$subscribe((_, state) => storage.set(KEY, state), { detached: true, flush: 'sync' })
    },
  },
})
