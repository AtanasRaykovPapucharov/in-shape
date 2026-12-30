import { computed } from 'vue'
import { useSettings } from '@/stores/settings'
import { useGame } from '@/stores/game'
import { SKINS, TONES, TONES_FAR } from '@/skins'

export function useSkin() {
  const settings = useSettings()
  const id = computed(() => (SKINS[settings.skin] ? settings.skin : 'classic'))
  return {
    id,
    skin: computed(() => SKINS[id.value]),
    isNinja: computed(() => id.value === 'ninja'),
  }
}

/** Colour slots for the figure: the player's own look unless `look` overrides parts of it. */
export function useFigureColors(look) {
  const game = useGame()
  const { skin } = useSkin()
  return computed(() => {
    const o = { ...game.profile, ...(look?.() ?? {}) }
    const s = SKINS[o.skin] ?? skin.value
    const tone = TONES[o.tone] ? o.tone : 1
    return {
      skin: TONES[tone],
      skinFar: TONES_FAR[tone],
      hair: '#2B1D1A',
      eye: '#141A3A',
      ...(s.outfits[o.outfit] ?? s.outfits.base),
      ...(s.accents[o.accent] ?? s.accents.first),
    }
  })
}
