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
/** Pictures inside the four glass spheres. */
const ORBS = { body: 'man', spirit: 'nebula', mind: 'geometry', sleep: 'moon' }

export const WORLDS = ['body', 'spirit', 'mind', 'sleep']
export const worldUrl = (id) => url(FILES[id])
export const orbUrl = (id) => url(ORBS[id])
export const PICTURES = [...new Set([...Object.values(FILES), ...Object.values(ORBS)])].map(url)
export const mudraUrl = (id) => `${import.meta.env.BASE_URL ?? './'}mudras/${id}.svg`
