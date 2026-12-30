import { capsule, part, solve, torso } from './skeleton.js'

const unit = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]

/**
 * Turns a pose into a flat list of { d, c } paths, back to front.
 * `c` names a colour slot: skin, skinFar, top, topFar, pants, pantsFar, hair.
 */
export function drawClassic(p, { breath = 0, hair = 'short' } = {}) {
  const j = solve(p, breath)
  const out = []
  const add = (c, d) => out.push({ c, d })
  const front = j.front > 0.5

  const arm = (l, far) => {
    const s = far ? 'Far' : ''
    add(`skin${s}`, capsule(l[2], l[3], 3.1, 2.7))
    add(`skin${s}`, capsule(l[1], l[2], 4, 3))
    add(`skin${s}`, capsule(l[0], l[1], 5, 4))
    add(`top${s}`, capsule(l[0], part(l[0], l[1], 0.42), 6, 5.6))
  }
  const leg = (l, far) => {
    const s = far ? 'Far' : ''
    add(`skin${s}`, capsule(l[2], l[3], 4.1, 3.1))
    add(`pants${s}`, capsule(l[1], part(l[1], l[2], 0.93), 6.3, 4.5))
    add(`pants${s}`, capsule(l[0], l[1], 9, 6.3))
  }

  const head = () => {
    const [x, y] = j.head
    const r = j.R.head
    const [ux, uy] = unit(j.headAngle)
    const [fx, fy] = unit(j.headAngle - 90 * j.look)
    const at = (u, f) => [x + ux * u + fx * f, y + uy * u + fy * f]
    add('skin', capsule(j.chest, j.neck, 4.6, 4.2))
    if (hair === 'bun') {
      const b = front ? at(r * 1.22, 0) : at(r * 0.72, -r * 0.98)
      add('hair', capsule(b, [b[0] + 0.1, b[1]], 4.4, 4.4))
    }
    if (hair === 'long') {
      if (front) {
        add('hair', capsule(at(0, -r * 0.62), at(-r * 1.5, -r * 0.72), 5, 3.4))
        add('hair', capsule(at(0, r * 0.62), at(-r * 1.5, r * 0.72), 5, 3.4))
      } else add('hair', capsule(at(r * 0.1, -r * 0.7), at(-r * 1.45, -r * 0.95), 5.4, 3))
    }
    if (!front) add('skin', capsule(at(-1, r * 0.8), at(-2.4, r * 1.04), 2.2, 1.3))
    add('skin', capsule(at(0.6, 0), at(-1.6, 0), r, r * 0.94))
    if (hair !== 'none') {
      // hair cap: everything above a tilted hairline
      const [hx, hy] = unit(j.headAngle + (front ? 0 : 34 * j.look))
      const [sx, sy] = [-hy, hx]
      const R = r + 0.9
      const k = front ? 0.28 : 0.12
      const w = Math.sqrt(1 - k * k) * R
      const cx = x + ux * 0.6
      const cy = y + uy * 0.6
      const a = [cx + hx * R * k + sx * w, cy + hy * R * k + sy * w]
      const b = [cx + hx * R * k - sx * w, cy + hy * R * k - sy * w]
      const q = [cx + hx * R * (k + 0.34), cy + hy * R * (k + 0.34)]
      const f = (v) => `${v[0].toFixed(1)} ${(-v[1]).toFixed(1)}`
      add('hair', `M${f(a)}A${R} ${R} 0 0 1 ${f(b)}Q${f(q)} ${f(a)}Z`)
    }
  }

  if (front) {
    add('top', torso(j))
    leg(j.legF, false)
    leg(j.legN, false)
    add('pants', capsule(j.legF[0], j.legN[0], 9.6, 9.6))
    head()
    arm(j.armF, false)
    arm(j.armN, false)
  } else {
    arm(j.armF, true)
    leg(j.legF, true)
    head()
    add('top', torso(j))
    leg(j.legN, false)
    arm(j.armN, false)
  }
  return { parts: out, width: j.width, height: j.height }
}
