import { POSES, cross } from './poses'
import { mirrored, solve } from './solver'
import { settle } from './travel'

const flip = (leg) => {
  const out = { ...leg }
  for (const k of ['a', 'k', 't', 's']) if (leg[k]) out[k] = [-leg[k][0], leg[k][1], leg[k][2]]
  return out
}

/** The description of a pose; `neckTurn2` is `neckTurn` to the other side. */
export const specOf = (id) => POSES[id] ?? POSES[id.replace(/2$/, '')]

/** A still pose laid on the floor for the body of `rest` and `probes`. */
export function still(id, rest, probes) {
  const spec = specOf(id) ?? POSES.mountain
  let p
  if (POSES[id] || !specOf(id)) p = solve(spec, rest)
  else {
    // who sits with crossed legs does not cross them anew to turn to the other side
    const legs = spec.lL === cross.lL ? { lL: flip(cross.lR), lR: flip(cross.lL) } : {}
    p = mirrored(solve({ ...spec, ...legs }, rest))
  }
  return Object.assign(settle(p, rest, probes, spec), { id })
}
