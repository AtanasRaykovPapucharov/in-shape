import { capsule, part, solve, torso } from './skeleton.js'

const unit = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
const xy = (v) => `${v[0].toFixed(1)} ${(-v[1]).toFixed(1)}`

/** A cloth tail that streams away from `deg`, sags with gravity and flutters over time. */
function tail(from, deg, len, time, phase) {
  const [ux, uy] = unit(deg)
  const wave = Math.sin(time * 2.1 + phase)
  const wave2 = Math.sin(time * 2.1 + phase - 1.1)
  const floor = (v) => [v[0], Math.max(v[1], 1.6)]
  const a = floor([
    from[0] + ux * len * 0.4 - uy * wave * 1.6,
    from[1] + uy * len * 0.4 + ux * wave * 1.6,
  ])
  const b = floor([
    from[0] + ux * len * 0.78 - uy * wave2 * 3.4,
    from[1] + uy * len * 0.78 + ux * wave2 * 3.4 - len * 0.16,
  ])
  const c = floor([
    from[0] + ux * len - uy * wave * 3.2,
    from[1] + uy * len + ux * wave * 3.2 - len * 0.34,
  ])
  return `M${xy(from)}C${xy(a)} ${xy(b)} ${xy(c)}`
}

/**
 * Turns a pose into a flat list of paths, back to front.
 * `c` names a colour slot: skin, suit, suitFar, wrap, wrapFar, sash, sashFar, eye.
 * `w` (when present) means a stroked path of that width.
 */
export function drawNinja(p, { breath = 0, time = 0 } = {}) {
  const j = solve(p, breath)
  const out = []
  const add = (c, d, w) => out.push({ c, d, w })
  const front = j.front > 0.5

  const arm = (l, far) => {
    const s = far ? 'Far' : ''
    add(far ? 'skinFar' : 'skin', capsule(l[2], l[3], 3.1, 2.6))
    add(`suit${s}`, capsule(l[0], l[1], 5.8, 4.7))
    add(`suit${s}`, capsule(l[1], part(l[1], l[2], 0.4), 4.7, 4.4))
    add(`wrap${s}`, capsule(part(l[1], l[2], 0.42), part(l[1], l[2], 0.96), 4.1, 3.2))
  }
  const leg = (l, far) => {
    const s = far ? 'Far' : ''
    add(`suit${s}`, capsule(l[2], l[3], 4.3, 3.3))
    add(`wrap${s}`, capsule(part(l[1], l[2], 0.5), part(l[1], l[2], 0.96), 5.2, 4.3))
    add(`suit${s}`, capsule(l[1], part(l[1], l[2], 0.5), 6.4, 5.7))
    add(`suit${s}`, capsule(l[0], l[1], 9, 6.4))
  }

  const head = () => {
    const [x, y] = j.head
    const r = j.R.head
    const [ux, uy] = unit(j.headAngle)
    const [fx, fy] = unit(j.headAngle - 90 * (front ? 1 : j.look))
    const at = (u, f) => [x + ux * u + fx * f, y + uy * u + fy * f]
    const back = front ? at(1.2, -r * 0.9 * j.look) : at(2.4, -r * 0.9)
    const away = Math.atan2(front ? fy * -j.look : -fy, front ? fx * -j.look : -fx)
    const deg = (away * 180) / Math.PI
    add('sash', tail(back, deg - 8, 21, time, 0), 3)
    add('sash', tail(back, deg + 16, 16, time, 1.7), 2.6)
    add('suit', capsule(j.chest, j.neck, 5.4, 5.4))
    add('suit', capsule(at(0.6, 0), at(-1.8, 0), r + 0.8, r * 0.98))
    if (front) {
      const gaze = j.look * 0.9
      add('skin', capsule(at(0, -r * 0.62), at(0, r * 0.62), 3, 3))
      add('eye', capsule(at(0, -3.6 + gaze), at(-0.1, -3.6 + gaze), 1.45, 1.45))
      add('eye', capsule(at(0, 3.6 + gaze), at(-0.1, 3.6 + gaze), 1.45, 1.45))
      add('sash', `M${xy(at(4.6, -r * 0.92))}Q${xy(at(6, 0))} ${xy(at(4.6, r * 0.92))}`, 3.4)
    } else {
      add('skin', capsule(at(0, r * 0.22), at(0, r * 0.74), 2.9, 2.7))
      add('eye', capsule(at(0, r * 0.6), at(-0.1, r * 0.6), 1.45, 1.45))
      add('sash', `M${xy(at(3.4, -r * 0.98))}Q${xy(at(5.6, 0))} ${xy(at(4.6, r * 0.86))}`, 3.4)
    }
  }

  const belt = () => {
    // sash across the waist, square to the lower spine
    const k = 0.42
    const c = part(j.pelvis, j.mid, k)
    const dx = j.mid[0] - j.pelvis[0]
    const dy = j.mid[1] - j.pelvis[1]
    const l = Math.hypot(dx, dy) || 1
    const s = [dy / l, -dx / l]
    const w = front ? 11.4 : 9.4
    const a = [c[0] - s[0] * w, c[1] - s[1] * w]
    const b = [c[0] + s[0] * w, c[1] + s[1] * w]
    const knot = front ? b : a
    const hang = Math.max(-1, Math.min(1, s[0]))
    const deg = front ? -62 : -100 - 28 * hang
    add('sashFar', tail(knot, deg, 17, time, 0.8), 3)
    add('sash', tail(knot, deg + 14, 13, time, 2.2), 3)
    add('sash', `M${xy(a)}L${xy(b)}`, 5)
  }

  if (front) {
    add('suit', torso(j))
    leg(j.legF, false)
    leg(j.legN, false)
    add('suit', capsule(j.legF[0], j.legN[0], 9.6, 9.6))
    belt()
    head()
    arm(j.armF, false)
    arm(j.armN, false)
  } else {
    arm(j.armF, true)
    leg(j.legF, true)
    head()
    add('suit', torso(j))
    leg(j.legN, false)
    belt()
    arm(j.armN, false)
  }
  return { parts: out, width: j.width, height: j.height }
}
