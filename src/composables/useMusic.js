import { onBeforeUnmount, watch } from 'vue'
import { useSettings } from '@/stores/settings'
import { useGame } from '@/stores/game'
import { playMusic, setVolume, stopMusic } from '@/audio/engine'

/** Plays the chosen track while the calling component is on screen. Call `start` from a tap. */
export function useMusic() {
  const settings = useSettings()
  const game = useGame()
  let on = false

  const apply = () => {
    if (!on) return
    if (!settings.music) return stopMusic()
    setVolume(settings.volume)
    playMusic(game.isOpen.track(settings.track) ? settings.track : 'dawn')
  }
  watch(() => [settings.music, settings.track], apply)
  watch(() => settings.volume, setVolume)

  const stop = () => {
    on = false
    stopMusic()
  }
  onBeforeUnmount(stop)
  return {
    start() {
      on = true
      apply()
    },
    stop,
  }
}
