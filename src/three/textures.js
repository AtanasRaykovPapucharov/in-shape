import { orbUrl } from '@/data/worlds'

const SIZE = 768
const BASE = { body: '#8a5a34', spirit: '#7a1450', mind: '#15163f', sleep: '#b9b9c6' }

export const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous' // WebGL refuses pictures it cannot read
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

/** The square picture held by one glass sphere. */
export async function paintWorld(id) {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const g = canvas.getContext('2d')
  g.fillStyle = BASE[id]
  g.fillRect(0, 0, SIZE, SIZE)
  try {
    const img = await loadImage(orbUrl(id))
    const side = Math.min(img.width, img.height)
    // the bright heart of the nebula sits left of the middle
    const left = id === 'spirit' ? (img.width - side) * 0.12 : (img.width - side) / 2
    g.drawImage(img, left, 0, side, side, 0, 0, SIZE, SIZE)
  } catch {
    // the plain colour still reads as a world
  }
  return canvas
}
