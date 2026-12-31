/**
 * Works out how arms and legs go around each other and the trunk in every movement between two poses
 * and writes src/human/ways.json. Run it after a change of the poses, the routes or the models:
 *   npm run ways                   all movements, some minutes
 *   npm run ways -- hero kneesIn   only those that begin or end in these poses
 * Each way is one smooth curve. It is pushed out of the body a little at a time, like a rubber band
 * laid over it, until nothing touches all along the way.
 */
import { fork } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { createServer } from 'vite'

const STEPS = 33
const ROUNDS = 100
const PATIENCE = 25
const FINE = 0.003
/** Millimetres from one point of a way to the next: more would be a flick, not a movement. */
const LEAP = 85

const root = fileURLToPath(new URL('../..', import.meta.url))
const file = `${root}/src/human/ways.json`
const only = process.argv.slice(2)

/** Holds neighbouring points together, so that a limb gives way in one soft bow. */
function calm(way) {
  const n = way.length / 6
  const pull = (m, from) => {
    for (const c of [0, 3]) {
      const d = [0, 1, 2].map(
        (i) => way[m * 6 + c + i] - (from < 0 || from >= n ? 0 : way[from * 6 + c + i]),
      )
      const over = Math.hypot(...d) / LEAP
      if (over > 1) for (let i = 0; i < 3; i++) way[m * 6 + c + i] -= d[i] * (1 - 1 / over)
    }
  }
  for (let m = 0; m < n; m++) pull(m, m - 1)
  for (let m = n - 1; m >= 0; m--) pull(m, m + 1)
}

/** One process for every core, each with its share of the movements. */
async function all() {
  const n = availableParallelism()
  const share = (i) =>
    new Promise((done, fail) => {
      const child = fork(fileURLToPath(import.meta.url), only, {
        env: { ...process.env, SHARE: `${i}/${n}` },
      })
      child.on('message', done)
      child.on('exit', (code) => code && fail(new Error(`exit ${code}`)))
    })
  const parts = await Promise.all(Array.from({ length: n }, (_, i) => share(i)))
  const old = only.length ? JSON.parse(readFileSync(file)) : {}
  const real = new Set(parts[0].keys)
  const out = {}
  for (const body of ['her', 'him']) {
    const ways = new Map(Object.entries(old[body] ?? {}))
    for (const part of parts) for (const [key, way] of part[body]) ways.set(key, way)
    out[body] = Object.fromEntries(
      [...ways].filter(([key, way]) => way && real.has(key)).sort(([a], [b]) => (a < b ? -1 : 1)),
    )
    console.log(body, Object.keys(out[body]).length, 'ways')
  }
  const style = { ...(await resolveConfig(file)), filepath: file }
  writeFileSync(file, await format(JSON.stringify(out), style))
}

async function part(mine, shares) {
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
  const { makeRest } = await load('human/solver')
  const { between, crossings, touches } = await load('human/travel')
  const { still } = await load('human/still')
  const { FREE, share } = await load('human/ways')
  const { places, routeOf } = await load('figure/routes')
  globalThis.fetch = async (url) =>
    new Response(readFileSync(`${root}/public/human/${String(url).split('/').pop().split('?')[0]}`))

  const pairs = places().flatMap((a) =>
    places()
      .filter((b) => a !== b && routeOf(a, b).stops.length === 2)
      .map((b) => [a, b]),
  )
  const out = { her: [], him: [], keys: pairs.map((x) => x.join('>')) }
  const ours = pairs
    .filter((x) => !only.length || x.some((id) => only.includes(id)))
    .filter((_, i) => i % shares === mine)
  const ids = ['aL', 'aR', 'lL', 'lR']

  for (const body of ['her', 'him']) {
    const model = await loadModel(body)
    const rest = makeRest(model.bones)
    const probes = { ...makeProbes(model, rest), ways: {} }
    const done = {}
    const place = (id) => (done[id] ??= still(id, rest, probes))
    for (const [a, b] of ours) {
      const key = `${a}>${b}`
      const { at } = routeOf(a, b)
      const states = [place(a), place(b)]
      const curve = Object.fromEntries(ids.map((id) => [id, new Float64Array(FREE * 6)]))
      let best = null
      let least = Infinity
      let since = 0
      for (let n = 0; n < ROUNDS && since < PATIENCE; n++) {
        probes.ways[key] = curve
        let worst = 0
        const sum = ids.map(() => new Float64Array(FREE * 6))
        const by = ids.map(() => new Float64Array(FREE))
        const total = new Float64Array(FREE)
        for (let i = 1; i < STEPS; i++) {
          const s = i / STEPS
          const now = between(states, at, s * at[1], rest, probes)
          const pushes = [
            ...touches(now, rest, probes).map((x) => [x.hand, x.elbow, x.most, 1]),
            // each leg gives way by a half
            ...crossings(now, rest, probes).map((x) => [x.foot, x.knee, x.most, 0.6]),
          ]
          for (let m = 0; m < FREE; m++) total[m] += share(m, s)
          pushes.forEach(([end, middle, most, half], j) => {
            worst = Math.max(worst, most)
            if (end.lengthSq() + middle.lengthSq() < 1e-9) return
            const v = [...end, ...middle].map((x) => x * half)
            for (let m = 0; m < FREE; m++) {
              const w = share(m, s)
              by[j][m] += w
              for (let c = 0; c < 6; c++) sum[j][m * 6 + c] += w * v[c] * 1000
            }
          })
        }
        since++
        if (worst < least - 0.0003) {
          least = worst
          since = 0
          best = ids.map((id) => curve[id].slice())
        }
        if (worst < FINE) break
        ids.forEach((id, j) => {
          for (let m = 0; m < FREE; m++) {
            if (!by[j][m]) continue
            const k = Math.min(1, by[j][m] / total[m] / 0.3) / by[j][m]
            for (let c = 0; c < 6; c++) curve[id][m * 6 + c] += 1.2 * k * sum[j][m * 6 + c]
          }
          calm(curve[id])
        })
      }
      delete probes.ways[key]
      const way = {}
      ids.forEach((id, j) => {
        const points = Array.from(best[j], (v) => Math.round(v) || 0)
        if (points.some(Boolean)) way[id] = points
      })
      out[body].push([key, Object.keys(way).length ? way : null])
      if (least > 0.012) console.log(`${body} ${key}: still ${(least * 1000).toFixed(0)} mm deep`)
    }
  }
  await vite.close()
  process.send(out, () => process.exit())
}

if (process.send) await part(...process.env.SHARE.split('/').map(Number))
else await all()
