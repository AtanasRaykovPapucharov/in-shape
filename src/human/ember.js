import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  PointLight,
  Quaternion,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { jointsOf } from './solver'

/** A soft round light, white in the middle and gone at the edge. */
function halo() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgb(255 236 190)')
  r.addColorStop(0.12, 'rgb(255 176 92 / .85)')
  r.addColorStop(0.4, 'rgb(255 104 40 / .28)')
  r.addColorStop(1, 'rgb(255 70 20 / 0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  return map
}

const up = new Vector3(0, 1, 0)
const ahead = new Vector3()
const along = new Vector3()
const turn = new Quaternion()

/** The little fire of „Inner fire“: a warm light below the navel that falls on hands and legs. */
export function makeEmber() {
  const group = new Group()
  const light = new PointLight('#ff8430', 0, 1.1, 1.7)
  const glow = new Sprite(
    new SpriteMaterial({
      map: halo(),
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      // about 15 cm nearer in depth, or the belly would cut through the round light
      polygonOffset: true,
      polygonOffsetUnits: -16000,
    }),
  )
  group.add(light, glow)
  return {
    group,
    /** `level` 0..1: how much it burns; `breath` fans it. */
    burn(body, rest, level, breath, t) {
      const at = jointsOf(body, rest)
      turn.copy(body.q.Hips).multiply(body.q.Spine)
      ahead.set(0, 0, 1).applyQuaternion(turn)
      along.copy(up).applyQuaternion(turn)
      const flicker = 1 + 0.05 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 11.9 + 1)
      const k = level * (0.55 + 0.45 * breath) * flicker
      const spot = at.Hips.clone().addScaledVector(along, 0.15)
      glow.position.copy(spot).addScaledVector(ahead, 0.14)
      glow.scale.setScalar(0.1 + 0.26 * k)
      glow.material.opacity = Math.min(1, 0.35 + 0.65 * k)
      light.position.copy(spot).addScaledVector(ahead, 0.25).addScaledVector(along, -0.05)
      light.intensity = 0.36 * k
    },
  }
}
