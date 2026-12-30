import WAYS from './ways.json'

/**
 * The ways arms and legs take around the body, worked out beforehand by scripts/people/ways.mjs: for
 * every movement between two poses in which one would brush through another part, how far the hand
 * (the foot) and the elbow (the knee) give way, in millimetres, as a few points of one smooth curve.
 */
export const KNOTS = 16
/** The first and the last points are always zero, so a way starts and ends where the poses are. */
export const FREE = KNOTS - 3

/** How much the point `m` of a curve counts at `s` (0 to 1): a cubic B-spline. */
export function share(m, s) {
  const x = Math.abs(s * KNOTS - (m + 2))
  if (x >= 2) return 0
  return x < 1 ? 2 / 3 - x * x + (x * x * x) / 2 : (2 - x) ** 3 / 6
}

/** Where the curve of one limb is at `s`: adds to `hand` and `elbow`, in metres. */
export function along(points, s, hand, elbow) {
  for (let m = 0; m < FREE; m++) {
    const k = share(m, s) / 1000
    if (!k) continue
    const i = m * 6
    hand.x += points[i] * k
    hand.y += points[i + 1] * k
    hand.z += points[i + 2] * k
    elbow.x += points[i + 3] * k
    elbow.y += points[i + 4] * k
    elbow.z += points[i + 5] * k
  }
}

/** All ways of a body: `{ 'meditate>seatedKnees': { aL: [...], aR: [...] } }`. */
export const waysOf = (body) => WAYS[body] ?? {}
