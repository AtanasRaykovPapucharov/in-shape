import { computed } from 'vue'
import { useGame } from '@/stores/game'
import { useSkin } from '@/composables/useSkin'
import { SKINS } from '@/skins'

let answer = null
/** Can this device draw the 3D pictures? Without them the flat drawings stay. */
export function can3d() {
  if (answer === null) {
    answer = false
    try {
      const c = document.createElement('canvas')
      const gl = c.getContext('webgl2')
      answer = Boolean(gl) && typeof DecompressionStream === 'function'
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      // no 3D here
    }
  }
  return answer
}

/** How the 3D person looks: the player's choice, with parts replaced by `over()`. */
export function useLook3d(over) {
  const game = useGame()
  const { id } = useSkin()
  return computed(() => {
    const o = { ...game.profile, ...(over?.() ?? {}) }
    const skin = SKINS[o.skin] ? o.skin : id.value
    const s = SKINS[skin]
    const outfit = s.outfits[o.outfit] ?? s.outfits.base
    const accent = s.accents[o.accent] ?? s.accents.first
    return {
      body: o.body === 'him' ? 'him' : 'her',
      top: outfit.top ?? outfit.suit,
      bottom: accent.pants ?? accent.sash,
      tone: o.tone,
      hair: o.hair,
      ninja: skin === 'ninja',
    }
  })
}
