import { CanvasTexture, NoColorSpace, RepeatWrapping } from 'three'

/** Small tiling relief pictures, made on the device instead of being downloaded. */
function relief(size, height, strength) {
  const h = new Float32Array(size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const img = g.createImageData(size, size)
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength
      const l = Math.hypot(dx, dy, 1)
      const o = (y * size + x) * 4
      img.data[o] = (dx / l) * 127 + 128
      img.data[o + 1] = (dy / l) * 127 + 128
      img.data[o + 2] = 127 / l + 128
      img.data[o + 3] = 255
    }
  g.putImageData(img, 0, 0)
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = NoColorSpace
  t.anisotropy = 4
  return t
}

const T = Math.PI * 2
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** Knitted sport fabric. */
export const knit = () =>
  relief(
    64,
    (u, v) => {
      const row = Math.sin(v * T * 8)
      return 0.5 + 0.5 * Math.sin(u * T * 8 + row * 1.2) * (0.6 + 0.4 * Math.cos(v * T * 16))
    },
    2.2,
  )

/** Pores and fine lines: cells of random size. */
export const pores = () => {
  const pts = Array.from({ length: 420 }, () => [rnd(), rnd(), 0.6 + rnd() * 0.8])
  return relief(
    128,
    (u, v) => {
      let a = 9
      let b = 9
      for (const [x, y, w] of pts) {
        let dx = Math.abs(u - x)
        let dy = Math.abs(v - y)
        if (dx > 0.5) dx = 1 - dx
        if (dy > 0.5) dy = 1 - dy
        const d = (dx * dx + dy * dy) * w
        if (d < a) {
          b = a
          a = d
        } else if (d < b) b = d
      }
      return Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 26)
    },
    1.1,
  )
}

/** The soft open-cell surface of a yoga mat. */
export const matRelief = () =>
  relief(
    64,
    (u, v) => 0.5 + 0.25 * Math.sin((u + v) * T * 6) + 0.25 * Math.sin((u - v) * T * 6),
    1.6,
  )
