import previews from './previews'

const url = (file) => `${import.meta.env.BASE_URL ?? './'}worlds/${file}.webp`

/** Big pictures: one per world, plus the ones used between them. */
const FILES = {
  home: 'sunrise',
  body: 'cave',
  spirit: 'nebula',
  mind: 'geometry',
  sleep: 'night',
  tree: 'tree',
  moon: 'moon-cut',
}

export const WORLDS = ['body', 'spirit', 'mind', 'sleep']
export const worldUrl = (id) => url(FILES[id])
/** Pictures inside the four glass spheres. */
export const orbUrl = (id) => url(`orb-${id}`)
/** The six strips of the mountain, from the summit down; wide ones for wide screens. */
export const TRAIL_WIDE = '(min-width: 521px)'
export const trailUrl = (n, wide) => url(`trail-${wide ? 'wide-' : ''}${n}`)
export const pictures = () => [
  ...Object.values(FILES).map(url),
  ...WORLDS.map(orbUrl),
  ...[1, 2, 3, 4, 5, 6].map((n) => trailUrl(n, matchMedia(TRAIL_WIDE).matches)),
]
/** Blurred stand-ins, known before anything is downloaded. */
export const previewOf = (id) => previews[FILES[id]] ?? ''
export const mudraUrl = (id) => `${import.meta.env.BASE_URL ?? './'}mudras/${id}.svg`
