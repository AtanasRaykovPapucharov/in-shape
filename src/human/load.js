import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  SRGBColorSpace,
  Texture,
  Uint8BufferAttribute,
} from 'three'
import { humanUrl } from './files'

async function unzip(res) {
  const buf = await res.arrayBuffer()
  const head = new Uint8Array(buf, 0, 2)
  // some servers unpack the file on the way
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
}

/** Undoes scripts/people/pack.py: columns one after another, delta coded, split in byte planes. */
function column(bytes, [at, n, cols, bits], Type, map) {
  const out = new Type(n * cols)
  let p = at
  for (let c = 0; c < cols; c++) {
    let v = 0
    for (let i = 0; i < n; i++) {
      v =
        (v + (bits === 16 ? bytes[p + i] | (bytes[p + n + i] << 8) : bytes[p + i])) &
        (bits === 16 ? 65535 : 255)
      out[i * cols + c] = map ? map(v, c) : v
    }
    p += n * (bits / 8)
  }
  return out
}

function geometry(bytes, p) {
  const g = new BufferGeometry()
  const signed = (v) => (v > 127 ? v - 256 : v) / 127
  g.setAttribute(
    'position',
    new Float32BufferAttribute(
      column(bytes, p.pos, Float32Array, (v, c) => p.lo[c] + v * p.sc),
      3,
    ),
  )
  g.setAttribute(
    'normal',
    new Float32BufferAttribute(column(bytes, p.nor, Float32Array, signed), 3),
  )
  g.setAttribute(
    'uv',
    new Float32BufferAttribute(
      column(bytes, p.uv, Float32Array, (v, c) => p.ulo[c] + v * p.us),
      2,
    ),
  )
  g.setAttribute('skinIndex', new Uint8BufferAttribute(column(bytes, p.si, Uint8Array), 4))
  g.setAttribute('skinWeight', new BufferAttribute(column(bytes, p.sw, Uint8Array), 4, true))
  if (p.hem) g.setAttribute('hem', new BufferAttribute(column(bytes, p.hem, Uint8Array), 1, true))
  if (p.lid) {
    // closed eyes, as the way every point of the lids has to go
    const on = column(bytes, p.lid.at, Uint16Array)
    const way = column(bytes, p.lid.d, Float32Array, (v) => (v > 32767 ? v - 65536 : v) * p.lid.sc)
    const full = new Float32Array(p.pos[1] * 3)
    on.forEach((i, k) => full.set(way.subarray(k * 3, k * 3 + 3), i * 3))
    g.morphAttributes.position = [new Float32BufferAttribute(full, 3)]
    g.morphTargetsRelative = true
  }
  g.setIndex(new BufferAttribute(column(bytes, p.idx, Uint16Array), 1))
  return g
}

const files = new Map()
/** `{ bones, twist, parts: { name: BufferGeometry } }`, downloaded once. */
export function loadModel(name) {
  if (!files.has(name)) {
    const job = fetch(humanUrl(`${name}.bin`))
      .then((r) => {
        if (!r.ok) throw new Error(`human/${name}: ${r.status}`)
        return unzip(r)
      })
      .then((buf) => {
        const size = new DataView(buf).getUint32(0, true)
        const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size)))
        const bytes = new Uint8Array(buf, 4 + size)
        const parts = {}
        for (const k in meta.parts) parts[k] = geometry(bytes, meta.parts[k])
        return { ...meta, parts }
      })
    job.catch(() => files.delete(name))
    files.set(name, job)
  }
  return files.get(name)
}

const pictures = new Map()
export function loadTexture(name, { color = true, repeat = false } = {}) {
  if (!pictures.has(name)) {
    const job = new Promise((ok, fail) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        const t = new Texture(img)
        t.flipY = false
        if (color) t.colorSpace = SRGBColorSpace
        if (repeat) t.wrapS = t.wrapT = 1000
        t.anisotropy = 4
        t.needsUpdate = true
        ok(t)
      }
      img.onerror = () => fail(new Error(`human/${name}`))
      img.src = humanUrl(name)
    })
    job.catch(() => pictures.delete(name))
    pictures.set(name, job)
  }
  return pictures.get(name)
}
