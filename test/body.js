import { readFileSync } from 'node:fs'
import { makeProbes } from '@/human/floor'
import { loadModel } from '@/human/load'
import { makeRest } from '@/human/solver'
import { still } from '@/human/still'
import { waysOf } from '@/human/ways'

/** The model of 'her' or 'him' as the app has it, and `place(id)`: a still pose on the floor. */
export async function bodyOf(who) {
  globalThis.fetch = async (url) =>
    new Response(readFileSync(`public/human/${url.split('/').pop().split('?')[0]}`))
  const model = await loadModel(who)
  const rest = makeRest(model.bones)
  const probes = { ...makeProbes(model, rest), ways: waysOf(who) }
  const done = {}
  const place = (id) => (done[id] ??= still(id, rest, probes))
  return { model, rest, probes, place }
}
