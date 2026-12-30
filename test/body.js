import { readFileSync } from 'node:fs'
import { makeProbes } from '@/human/floor'
import { loadModel } from '@/human/load'
import { POSES } from '@/human/poses'
import { makeRest, mirrored, solve } from '@/human/solver'
import { settle } from '@/human/travel'
import { waysOf } from '@/human/ways'

export const specOf = (id) => POSES[id] ?? POSES[id.replace(/2$/, '')]

/** The model of 'her' or 'him' as the app has it, and `place(id)`: a still pose on the floor. */
export async function bodyOf(who) {
  globalThis.fetch = async (url) =>
    new Response(readFileSync(`public/human/${url.split('/').pop().split('?')[0]}`))
  const model = await loadModel(who)
  const rest = makeRest(model.bones)
  const probes = { ...makeProbes(model, rest), ways: waysOf(who) }
  const still = {}
  const place = (id) => {
    if (!still[id]) {
      const p = solve(specOf(id), rest)
      still[id] = settle(POSES[id] ? p : mirrored(p), rest, probes, specOf(id))
      still[id].id = id
    }
    return still[id]
  }
  return { model, rest, probes, place }
}
