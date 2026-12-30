import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from 'three'

/**
 * Rounder forms without a bigger download: every edge longer than `longest` gets a new point in its
 * middle, on the curve that the normals describe (Phong tessellation), not on the straight line.
 */
export function finer(g, longest, amount = 0.7) {
  const idx = g.index.array
  const pos = g.attributes.position.array
  const nor = g.attributes.normal.array
  const n = pos.length / 3
  const pairs = new Map()
  const from = []
  const middle = (a, b) => {
    const dx = pos[a * 3] - pos[b * 3]
    const dy = pos[a * 3 + 1] - pos[b * 3 + 1]
    const dz = pos[a * 3 + 2] - pos[b * 3 + 2]
    if (dx * dx + dy * dy + dz * dz <= longest * longest) return -1
    const key = a < b ? a * n + b : b * n + a
    let at = pairs.get(key)
    if (at === undefined) {
      pairs.set(key, (at = n + from.length / 2))
      from.push(Math.min(a, b), Math.max(a, b))
    }
    return at
  }
  const tri = []
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]]
    const x = middle(a, b)
    const y = middle(b, c)
    const z = middle(c, a)
    const code = (x >= 0) | ((y >= 0) << 1) | ((z >= 0) << 2)
    if (code === 0) tri.push(a, b, c)
    else if (code === 7) tri.push(a, x, z, x, b, y, z, y, c, x, y, z)
    else if (code === 1) tri.push(a, x, c, x, b, c)
    else if (code === 2) tri.push(a, b, y, a, y, c)
    else if (code === 4) tri.push(a, b, z, z, b, c)
    else if (code === 3) tri.push(a, x, c, x, y, c, x, b, y)
    else if (code === 6) tri.push(a, b, y, a, y, z, z, y, c)
    else tri.push(a, x, z, z, x, b, z, b, c)
  }
  const more = from.length / 2
  if (!more) return g
  const out = new BufferGeometry()
  /** Keeps what is there and adds the mean of both ends for each new point. */
  const grow = (a) => {
    const c = a.itemSize
    const all = new Float32Array((n + more) * c)
    all.set(a.array)
    for (let i = 0; i < more; i++)
      for (let k = 0; k < c; k++)
        all[(n + i) * c + k] = (a.array[from[i * 2] * c + k] + a.array[from[i * 2 + 1] * c + k]) / 2
    return all
  }
  out.userData = { ...g.userData }
  for (const k of ['position', 'normal', 'uv', 'pivot', 'tone', 'toneN'].filter(
    (k) => g.attributes[k],
  ))
    out.setAttribute(k, new Float32BufferAttribute(grow(g.attributes[k]), g.attributes[k].itemSize))
  if (g.attributes.hem) {
    const hem = grow(g.attributes.hem)
    out.setAttribute('hem', new BufferAttribute(Uint8Array.from(hem), 1, true))
  }
  if (g.morphAttributes.position) {
    out.morphAttributes.position = g.morphAttributes.position.map(
      (a) => new Float32BufferAttribute(grow(a), 3),
    )
    out.morphTargetsRelative = true
  }
  const P = out.attributes.position.array
  const N = out.attributes.normal.array
  for (let i = 0; i < more; i++) {
    const a = from[i * 2] * 3
    const b = from[i * 2 + 1] * 3
    const o = (n + i) * 3
    const same = nor[a] * nor[b] + nor[a + 1] * nor[b + 1] + nor[a + 2] * nor[b + 2]
    // not across a sharp fold
    const w = amount * Math.max(0, Math.min(1, (same - 0.2) / 0.5))
    // half the edge, seen along each normal
    const h = [0, 1, 2].map((k) => (pos[b + k] - pos[a + k]) / 2)
    const da = h[0] * nor[a] + h[1] * nor[a + 1] + h[2] * nor[a + 2]
    const db = -(h[0] * nor[b] + h[1] * nor[b + 1] + h[2] * nor[b + 2])
    for (let k = 0; k < 3; k++) P[o + k] -= (w * (da * nor[a + k] + db * nor[b + k])) / 2
    const l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1
    for (let k = 0; k < 3; k++) N[o + k] /= l
  }
  // the four strongest bones of both ends together
  const si = g.attributes.skinIndex.array
  const sw = g.attributes.skinWeight.array
  const SI = new Uint8Array((n + more) * 4)
  const SW = new Uint8Array((n + more) * 4)
  SI.set(si)
  SW.set(sw)
  for (let i = 0; i < more; i++) {
    const list = []
    for (const v of [from[i * 2], from[i * 2 + 1]])
      for (let k = 0; k < 4; k++) {
        const w = sw[v * 4 + k]
        if (!w) continue
        const had = list.find((e) => e[0] === si[v * 4 + k])
        if (had) had[1] += w
        else list.push([si[v * 4 + k], w])
      }
    list.sort((a, b) => b[1] - a[1] || a[0] - b[0])
    list.length = Math.min(4, list.length)
    const sum = list.reduce((s, e) => s + e[1], 0)
    let left = 255
    for (let k = list.length - 1; k >= 0; k--) {
      const w = k ? Math.round((list[k][1] / sum) * 255) : left
      left -= w
      SI[(n + i) * 4 + k] = list[k][0]
      SW[(n + i) * 4 + k] = w
    }
  }
  out.setAttribute('skinIndex', new BufferAttribute(SI, 4))
  out.setAttribute('skinWeight', new BufferAttribute(SW, 4, true))
  const Index = n + more > 65535 ? Uint32Array : Uint16Array
  out.setIndex(new BufferAttribute(Index.from(tri), 1))
  return out
}
