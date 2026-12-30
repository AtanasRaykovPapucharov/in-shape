import { capsule, solve } from './skeleton.js'

/** A pose the way a cave painter would do it: a wedge for a body, sticks for limbs. */
export function cavePaths(pose) {
  const j = solve(pose)
  const out = []
  const limb = (l, w) => {
    out.push(
      capsule(l[0], l[1], w, w * 0.8),
      capsule(l[1], l[2], w * 0.8, w * 0.6),
      capsule(l[2], l[3], w * 0.6, w * 0.5),
    )
  }
  limb(j.legF, 5)
  limb(j.legN, 5)
  limb(j.armF, 3.6)
  limb(j.armN, 3.6)
  const wide = j.front > 0.5
  out.push(
    capsule(j.mid, j.chest, 4.5, wide ? 14 : 10),
    capsule(j.pelvis, j.mid, wide ? 13 : 9, 4.5),
  )
  out.push(capsule(j.neck, j.head, 4, 8.5))
  return out
}
