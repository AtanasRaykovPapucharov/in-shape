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
export const PICTURES = [...Object.values(FILES).map(url), ...WORLDS.map(orbUrl)]
/** Blurred stand-ins, known before anything is downloaded. */
export const previewOf = (id) => previews[FILES[id]] ?? ''
export const mudraUrl = (id) => `${import.meta.env.BASE_URL ?? './'}mudras/${id}.svg`
