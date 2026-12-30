import { Group, Mesh, MeshPhysicalMaterial, SphereGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { knit } from './surfaces'

/** A mattress and a pillow. The sleeper lies along x with the head at -x. */
export function makeBed() {
  const g = new Group()
  const linen = (color) => {
    const m = new MeshPhysicalMaterial({
      color,
      roughness: 0.95,
      sheen: 0.4,
      sheenColor: '#dfe6ff',
      normalMap: knit(),
      normalScale: new Vector2(0.15, 0.15),
    })
    m.normalMap.repeat.set(14, 14)
    return m
  }
  const mattress = new Mesh(new RoundedBoxGeometry(2, 0.22, 0.94, 8, 0.09), linen('#cfd6ee'))
  mattress.position.set(0.02, -0.108, 0.14)
  const geo = new SphereGeometry(1, 64, 40)
  const p = geo.attributes.position
  // a cushion: the corners are pulled out of a ball, and the head sinks in
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const k = (v) => Math.sign(v) * Math.abs(v) ** 0.42
    const [u, w] = [k(x), k(z)]
    const thin = Math.max(0.1, (1 - u ** 4 * 0.75) * (1 - w ** 4 * 0.75))
    const dent = y > 0 ? 1 - 0.42 * Math.exp(-(((x - 0.12) / 0.5) ** 2) - (z / 0.5) ** 2) : 1
    p.setXYZ(i, u * 0.21, y * 0.085 * thin * dent, w * 0.33)
  }
  geo.computeVertexNormals()
  const pillow = new Mesh(geo, linen('#f4f5fb'))
  pillow.position.set(-0.68, 0.055, 0.1)
  for (const m of [mattress, pillow]) {
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  return g
}
