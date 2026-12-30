const BASE = `${import.meta.env.BASE_URL ?? './'}human/`
/** Raise it with every rebuild of the models, so that no old copy is used with new code. */
const VERSION = 5
export const humanUrl = (file) => `${BASE}${file}?v=${VERSION}`

/** Everything one player needs, for keeping offline. */
export const filesFor = ({ body, tone, hair, ninja }) =>
  [
    `${body}.bin`,
    `skin-${body}${tone === 3 ? '-dark' : ''}.webp`,
    `brows-${body}.webp`,
    'eyes.webp',
    'lashes.webp',
    'teeth.webp',
    'hand.bin',
    'hand-skin.webp',
    'hand-relief.webp',
    ...(ninja
      ? [`${body}-ninja.bin`]
      : hair === 'none'
        ? []
        : [`${body}-${hair}.bin`, `hair-${hair}.webp`]),
  ].map(humanUrl)
