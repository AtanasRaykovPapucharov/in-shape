/**
 * Works out how the arms go around the legs and the trunk in every movement between two poses and
 * writes src/human/ways.json. Run it after a change of the poses, the routes or the models:
 *   npm run ways                   all movements, about ten minutes
 *   npm run ways -- hero kneesIn   only those that begin or end in these poses
 * Each way is one smooth curve. It is pushed out of the body a little at a time, like a rubber band
 * laid over it, until the hands and forearms touch nothing all along the way.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../..', import.meta.url))
const vite = await createServer({
  configFile: false,
  root,
  resolve: { alias: { '@': `${root}/src` } },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
})
const load = (p) => vite.ssrLoadModule(`/src/${p}.js`)
const { loadModel } = await load('human/load')
const { makeProbes } = await load('human/floor')
const { POSES } = await load('human/poses')
const { makeRest, mirrored, solve } = await load('human/solver')
const { between, settle, touches } = await load('human/travel')
const { FREE, share } = await load('human/ways')
const { places, routeOf } = await load('figure/routes')

globalThis.fetch = async (url) =>
  new Response(readFileSync(`${root}/public/human/${String(url).split('/').pop().split('?')[0]}`))

const STEPS = 33
const ROUNDS = 80
const FINE = 0.003
const only = process.argv.slice(2)
const file = `${root}/src/human/ways.json`
const out = only.length ? JSON.parse(readFileSync(file)) : {}
for (const body of ['her', 'him']) {
  const model = await loadModel(body)
  const rest = makeRest(model.bones)
  const probes = { ...makeProbes(model, rest), ways: {} }
  const still = {}
  const place = (id) => {
    if (!still[id]) {
      const spec = POSES[id] ?? POSES[id.replace(/2$/, '')]
      const p = solve(spec, rest)
      still[id] = settle(POSES[id] ? p : mirrored(p), rest, probes, spec)
      still[id].id = id
    }
    return still[id]
  }
  for (const a of places())
    for (const b of places()) {
      const { stops, at } = routeOf(a, b)
      if (a === b || stops.length > 2) continue
      if (only.length && !only.includes(a) && !only.includes(b)) continue
      const states = stops.map(place)
      const key = `${a}>${b}`
      const curve = { aL: new Float64Array(FREE * 6), aR: new Float64Array(FREE * 6) }
      const ids = Object.keys(curve)
      let best = null
      let least = Infinity
      for (let n = 0; n < ROUNDS; n++) {
        probes.ways[key] = curve
        let worst = 0
        const sum = ids.map(() => new Float64Array(FREE * 6))
        const by = ids.map(() => new Float64Array(FREE))
        const all = new Float64Array(FREE)
        for (let i = 1; i < STEPS; i++) {
          const s = i / STEPS
          const pushes = touches(between(states, at, s * at[1], rest, probes), rest, probes)
          for (let m = 0; m < FREE; m++) all[m] += share(m, s)
          pushes.forEach(({ hand, elbow, most }, j) => {
            worst = Math.max(worst, most)
            if (hand.lengthSq() + elbow.lengthSq() < 1e-9) return
            const v = [...hand, ...elbow]
            for (let m = 0; m < FREE; m++) {
              const w = share(m, s)
              by[j][m] += w
              for (let c = 0; c < 6; c++) sum[j][m * 6 + c] += w * v[c] * 1000
            }
          })
        }
        if (worst < least) {
          least = worst
          best = ids.map((id) => curve[id].slice())
        }
        if (worst < FINE) break
        ids.forEach((id, j) => {
          for (let m = 0; m < FREE; m++) {
            if (!by[j][m]) continue
            const k = Math.min(1, by[j][m] / all[m] / 0.3) / by[j][m]
            for (let c = 0; c < 6; c++) curve[id][m * 6 + c] += 1.2 * k * sum[j][m * 6 + c]
          }
        })
      }
      delete probes.ways[key]
      const way = {}
      ids.forEach((id, j) => {
        const points = Array.from(best[j], (v) => Math.round(v) || 0)
        if (points.some(Boolean)) way[id] = points
      })
      out[body] ??= {}
      delete out[body][key]
      if (!Object.keys(way).length) continue
      out[body][key] = probes.ways[key] = way
      if (least > 0.008) console.log(`${body} ${key}: still ${(least * 1000).toFixed(0)} mm deep`)
    }
  console.log(body, Object.keys(out[body]).length, 'ways')
}
// movements that no longer exist
for (const body in out)
  for (const key in out[body])
    if (routeOf(...key.split('>')).stops.length > 2) delete out[body][key]
writeFileSync(
  file,
  await format(JSON.stringify(out), { ...(await resolveConfig(file)), filepath: file }),
)
await vite.close()
