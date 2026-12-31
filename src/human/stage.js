import P from '@/figure/poses'
import { Vector3 } from 'three'
import { routeOf } from '@/figure/routes'
import { nearest } from '@/figure/skeleton'
import { jointsOf } from './solver'
import { blink, faceAt } from './face'
import { still } from './still'
import { alive, between, inert, stateOf } from './travel'
import { makeStudio } from './studio'
import { makePerson } from './person'
import { makeEmber } from './ember'

/**
 * One renderer for the whole app. Every picture on a page is an ordinary 2D canvas (a view)
 * that receives a copy, so there is a single WebGL context however many figures are visible.
 */
let studio
let lost = null
const people = {}
const views = new Set()
const noop = () => {}
const todo = new Set()
let raf = 0
let slow = 0
let quality = 1

/** Joints that decide how much room a person needs, with the flesh around them. */
const BODY = {
  Hips: 0.13,
  Spine1: 0.13,
  Spine2: 0.15,
  Neck: 0.07,
  Head: 0.14,
  Crown: 0.12,
  LeftArm: 0.07,
  RightArm: 0.07,
  LeftForeArm: 0.05,
  RightForeArm: 0.05,
  LeftHandMiddle1: 0.08,
  RightHandMiddle1: 0.08,
  LeftLeg: 0.07,
  RightLeg: 0.07,
  LeftFoot: 0.07,
  RightFoot: 0.07,
  LeftToes: 0.05,
  RightToes: 0.05,
}
const BUST = [
  ['Head', 0.1],
  ['Crown', 0.04],
  ['Neck', 0.07],
  ['LeftArm', 0.02],
  ['RightArm', 0.02],
]
const BED = [-0.92, 0.95].flatMap((x) => [-0.2, 0.36].map((y) => [new Vector3(x, y, 0.14), 0.06]))
/** Room for the whole scene of a world, so that the camera does not jump with every pose. */
const FRAME = {
  body: [-0.76, 0.76].flatMap((x) => [0.03, 1.12].map((y) => [new Vector3(x, y, 0.37), 0.06])),
  sleep: [-0.74, 0.78].flatMap((x) => [-0.14, 1.3].map((y) => [new Vector3(x, y, 0), 0.05])),
}
/** The best side of a pose: [around, above] in degrees. The rest are seen from the right side. */
const FRONT = [20, 7]
const SIDE = [-64, 9]
const VIEW = {
  asleep: [3, 15],
  savasana: [-56, 22],
  tense: [-60, 16],
  child: [-58, 16],
  prone: [-60, 16],
  heroRecline: [-58, 16],
  seatedTwist: [-38, 10],
  walkA: [-52, 7],
}
const ON_ONE_LEG = /^(tree|birdDog)/
const angleOf = (id) => VIEW[id.replace(/2$/, '')] ?? (P[id]?.front ? FRONT : SIDE)
/** Wide poses are done along the mat. */
const ACROSS = /^(warrior|triangle|wide)/
/** Poses for resting and going inwards are done with closed eyes. */
const EYES_SHUT = /^(savasana|asleep|meditate|hero$|legsUp|heroRecline)/
const noise = (n, seed) => {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}
/** Where the eyes look, [aside, up] in radians: they jump from point to point and lead a turning head. */
function lookAt(v, body, t, dt) {
  const head = headOf(body)
  const e = (v.eyes ??= { x: 0, y: 0, last: head, vx: 0, vy: 0 })
  if (dt) {
    const soft = 1 - Math.exp(-dt / 0.12)
    e.vx += (Math.asin(Math.max(-1, Math.min(1, head.x - e.last.x))) / dt - e.vx) * soft
    e.vy += (Math.asin(Math.max(-1, Math.min(1, head.y - e.last.y))) / dt - e.vy) * soft
  }
  e.last = head
  const n = Math.floor(t / 1.7 + 0.35 * Math.sin(t * 0.37))
  // mostly straight ahead, now and then somewhere else
  const far = noise(n, 3) > 0.35 ? 1 : 0.3
  const x = noise(n, 1) * 0.17 * far + Math.max(-0.22, Math.min(0.22, e.vx * 0.16))
  const y = noise(n, 2) * 0.06 * far + Math.max(-0.08, Math.min(0.08, e.vy * 0.1))
  const k = dt ? 1 - Math.exp(-dt / 0.022) : 1
  e.x += (x - e.x) * k
  e.y += (y - e.y) * k
  return [e.x, e.y]
}
/** Hands that lie on the legs do not work. */
const restingOf = (s) => ({ aL: !!s.pins?.aL?.on, aR: !!s.pins?.aR?.on })
/** The way the nose points. */
function headOf({ q }) {
  const w = q.Hips.clone()
  for (const n of ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) w.multiply(q[n])
  return new Vector3(0, 0, 1).applyQuaternion(w)
}

const solved = {}
/** A still pose, laid on the floor for this person. */
function placeOf(id, person) {
  const store = (solved[person.body] ??= {})
  if (!store[id]) {
    const state = still(id, person.rest, person.probes)
    const at = jointsOf(state, person.rest)
    store[id] = {
      id,
      state,
      points: Object.entries(BODY).map(([n, r]) => [at[n], r]),
      bust: BUST.map(([n, r]) => [at[n], r]),
    }
  }
  return store[id]
}

const paths = new WeakMap()
/** A moving pose keeps the way it goes, so that it is looked up once and not in every frame. */
function pathOf(way, person) {
  let own = paths.get(way)
  if (!own) paths.set(way, (own = {}))
  if (!own[person.body]) {
    const from = poseOf(way.from, person)
    if (!from.state.ends) from.state = stateOf(from.state, person.rest)
    // a line has its own places, otherwise they come from the map
    const route = way.stops ? way : routeOf(from.to.id, nearest(way.to))
    const places = route.stops.slice(1).map((id) => placeOf(id, person))
    own[person.body] = {
      states: [from.state, ...places.map((x) => x.state)],
      places: [from.to, ...places],
      at: route.at,
    }
  }
  return own[person.body]
}

/** The solved state of a pose, still or on its way: `{ state, leaves, to }`. */
function poseOf(pose, person) {
  if (!pose.way) {
    const s = placeOf(pose.id, person)
    return { state: s.state, leaves: [s], to: s }
  }
  const { k } = pose.way
  const { states, places, at } = pathOf(pose.way.path, person)
  const u = k * at[at.length - 1]
  let i = 0
  while (i < at.length - 2 && u > at[i + 1]) i++
  const near = u - at[i] < at[i + 1] - u ? i : i + 1
  return {
    state: between(states, at, u, person.rest, person.probes),
    leaves: [places[i], places[i + 1]],
    to: places[near],
    // the side it is seen from belongs to where the movement starts and where it ends
    view: places[k < 0.5 ? 0 : places.length - 1],
  }
}

async function open() {
  if (studio) return studio
  studio = makeStudio()
  studio.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = new Error('context lost')
    for (const v of views) v.onLost?.()
    views.clear()
    todo.clear()
  })
  return studio
}
const personFor = (body) =>
  (people[body] ??= makePerson(body).catch((e) => ((people[body] = null), Promise.reject(e))))

let handJob
const handFor = () =>
  (handJob ??= import('./hand').then(async (m) => ({
    ...(await m.makeHand()),
    solve: m.solveHand,
  })))
const extras = {}
const extra = (name, make) => (extras[name] ??= make())

const hidden = []
/** Only what belongs to the picture stays in the scene. */
function show(...things) {
  for (const h of hidden.splice(0)) studio.scene.remove(h)
  for (const t of things)
    if (t) {
      studio.scene.add(t)
      hidden.push(t)
    }
}

/**
 * Everything of a view that belongs to one body. When the look asks for the other one, it is prepared
 * while the old picture stays, and takes its place in a single frame.
 */
async function byBody(v, make) {
  let own = await make(v.opts.look.body)
  let body = v.opts.look.body
  let job = ''
  const change = () => {
    const want = v.opts.look.body
    if (want === body) job = ''
    else if (want !== job) {
      job = want
      make(want)
        .then((next) => {
          if (job !== want || v.opts.look.body !== want) return
          own = next
          body = want
          job = ''
          // nothing of the old body is carried over
          v.body = v.fit = v.shut = v.face = null
          todo.add(v)
          wake()
        })
        .catch(() => job === want && (job = ''))
    }
    return own
  }
  return change
}

/** What each kind of view needs before its first picture; returns how to draw it. */
const KINDS = {
  async person(v) {
    const dress = await byBody(v, async (body) => {
      const person = await personFor(body)
      const look = v.opts.look
      await person.load(look)
      return { person, worn: look }
    })
    const bed = v.opts.bed
      ? await extra('bed', () => import('./bed').then((m) => m.makeBed()))
      : null
    let asked = ''
    return {
      draw(t, dt) {
        // new clothes are put on as soon as they have arrived
        const own = dress()
        const { person } = own
        const same = v.opts.look.body === person.body
        if (same && person.wear(v.opts.look)) own.worn = v.opts.look
        else person.wear(own.worn)
        if (same && own.worn !== v.opts.look) {
          const key = JSON.stringify(v.opts.look)
          if (asked !== key) {
            asked = key
            person.load(v.opts.look).then(() => {
              todo.add(v)
              wake()
            }, noop)
          }
        }
        const { pose, breath = 0, glow = 0 } = v.opts.source(t)
        const s = poseOf(pose, person)
        const view = s.view ?? s.to
        const shut = EYES_SHUT.test(s.to.id) ? 1 : 0
        v.shut =
          v.live && v.shut != null ? v.shut + (shut - v.shut) * (1 - Math.exp(-dt * 4)) : shut
        let body = s.state
        if (v.live) {
          const wobble = ON_ONE_LEG.test(s.to.id) ? 2 : 1
          const now = alive(body, person.rest, t, breath, wobble)
          body = v.body = inert(v.body, now, dt, person.rest, person.probes)
        }
        person.pose(body, breath, restingOf(s.state))
        const eyes = v.live ? lookAt(v, body, t, dt) : [0, 0]
        person.gaze(eyes)
        const want = faceAt(t, {
          strain: person.strain,
          breath: v.live ? breath : 0,
          was: v.breath,
          dt,
          calm: !!shut,
          laughing: /^laugh/.test(s.to.id) && !v.opts.look.ninja,
        })
        v.breath = breath
        // a face never jumps
        const soft = v.live && v.face ? 1 - Math.exp(-dt / 0.14) : 1
        v.face ??= {}
        for (const n in want) v.face[n] = (v.face[n] ?? want[n]) * (1 - soft) + want[n] * soft
        // the lids follow eyes that look down
        const lid = v.live ? Math.max(v.shut, blink(t), -eyes[1] * 2) : v.shut
        person.look({ ...v.face, lid: Math.min(1, lid) })
        // the inner fire comes and goes slowly, and the studio gets darker around it
        v.glow = v.live && v.glow != null ? v.glow + (glow - v.glow) * (1 - Math.exp(-dt)) : glow
        const ember = v.glow > 0.01 ? extra('ember', makeEmber) : null
        ember?.burn(body, person.rest, v.glow, v.live ? breath : 1, v.live ? t : 0)
        studio.dim(Math.min(1, v.glow * 2.5))
        show(person.group, bed, ember?.group)
        const floor = v.opts.mat !== false && !bed
        // for wide poses the mat lies across; it is changed out of sight, not turned under the feet
        const across = ACROSS.test(s.to.id)
        v.mat ??= { across, k: 1 }
        if (!v.live) v.mat = { across, k: 1 }
        else if (v.mat.across !== across) {
          v.mat.k -= dt * 5
          if (v.mat.k <= 0) v.mat = { across, k: 0 }
        } else v.mat.k = Math.min(1, v.mat.k + dt * 5)
        studio.mat.visible = floor && v.mat.k > 0
        studio.mat.material.opacity = v.mat.k
        studio.mat.rotation.y = v.mat.across ? Math.PI / 2 : 0
        studio.mat.position.z = v.mat.across ? 0.37 : 0
        studio.mat.material.color.set(v.opts.matColor ?? '#5b7f8c')
        studio.ground.visible = !bed
        if (bed) return { points: BED, angle: v.opts.angle ?? angleOf(view.id), dt }
        return {
          points: s.leaves.flatMap((l) => (v.opts.focus === 'bust' ? l.bust : l.points)),
          angle: v.opts.angle ?? angleOf(view.id),
          dt,
        }
      },
    }
  },
  async hand(v) {
    const hand = await handFor()
    const store = extra('hands', () => ({}))
    const get = (id) => (store[id] ??= hand.solve(id, hand.rest))
    let from = null
    let id = null
    let since = 0
    return {
      draw(t, dt) {
        if (id !== v.opts.hand) {
          from = id && v.live ? get(id) : null
          id = v.opts.hand
          since = t
        }
        const to = get(id)
        const k = from ? Math.min(1, (t - since) / 0.5) : 1
        let p = to
        if (k < 1) {
          const e = k * k * (3 - 2 * k)
          p = { q: {}, roll: from.roll + (to.roll - from.roll) * e }
          for (const n in to.q) p.q[n] = from.q[n].clone().slerp(to.q[n], e)
        }
        hand.tone(v.opts.look?.tone ?? 1)
        hand.pose(p)
        show(hand.group)
        studio.mat.visible = studio.ground.visible = false
        return { points: hand.points(), angle: v.opts.angle ?? [-12, 3], dt }
      },
    }
  },
  async foe(v) {
    const { makeFoe } = await import('./foes')
    const { Vector3 } = await import('three')
    const points = [-0.6, 0.6].flatMap((x) => [0.06, 1.06].map((y) => [new Vector3(x, y, 0), 0.05]))
    return {
      draw(t, dt) {
        const g = makeFoe(v.opts.foe, !!v.opts.beaten)
        show(g)
        g.rotation.z = v.opts.beaten ? 0.12 : 0
        studio.mat.visible = false
        studio.ground.visible = true
        return { points, angle: [22, 10], dt }
      },
    }
  },
  /** A figure of stars: still in „mind“, alive in the light of the other worlds. */
  async stars(v) {
    const { starsFrom, makeSky } = await import('./stars')
    const figure = await byBody(v, async (body) => {
      const person = await personFor(body)
      return {
        person,
        cloud: await extra(`stars-${body}`, () => starsFrom(person)),
        calm: poseOf(P.meditate, person),
        // raised hands need room above the head, more for a taller body
        reach: new Vector3(0, person.rest.at.Head.y + 0.62, 0.37),
      }
    })
    const world = v.opts.world ?? 'mind'
    const sky = world === 'mind' ? null : await extra(`sky-${world}`, () => makeSky(world))
    const centre = new Vector3()
    return {
      draw(t, dt) {
        const { person, cloud, calm, reach } = figure()
        const u = cloud.material.uniforms
        const room = world === 'body' ? [...FRAME.body, [reach, 0.02]] : FRAME[world]
        show(cloud, sky?.group)
        studio.mat.visible = studio.ground.visible = false
        u.time.value = t
        u.scale.value = v.h / 2 / Math.tan((studio.camera.fov * Math.PI) / 360)
        if (!sky) {
          person.pose(calm.state)
          cloud.follow()
          u.tint.value.setRGB(0.62, 0.74, 1)
          u.warmth.value.setRGB(1, 0.86, 0.56)
          u.breath.value = 0.5 + 0.5 * Math.sin(t * 0.9)
          return { points: calm.leaves[0].points, angle: [Math.sin(t * 0.25) * 16, 6], dt }
        }
        const { pose, breath = 0 } = v.opts.source(t)
        const s = poseOf(pose, person)
        const body = v.live
          ? inert(v.body, alive(s.state, person.rest, t, breath), dt, person.rest, person.probes)
          : s.state
        v.body = body
        person.pose(body, breath)
        cloud.follow()
        u.breath.value = 0
        const [light, spark] = v.opts.light
        // the sleeper lies in the silver light of a golden moon
        const [skin, dust] = world === 'sleep' ? [spark, light] : [light, spark]
        u.tint.value.setRGB(...skin)
        u.warmth.value.setRGB(...dust)
        sky.tint.value.setRGB(...light)
        sky.warmth.value.setRGB(...spark)
        sky.scale.value = u.scale.value
        // the light opens around the chest, wherever the body is
        const chest = jointsOf(s.state, person.rest).Spine2
        const to = world === 'body' ? centre.set(0, 0, 0.37) : chest
        v.centre = v.centre ? v.centre.lerp(to, 1 - Math.exp(-dt * 3)) : to.clone()
        if (world === 'body') sky.group.position.copy(v.centre)
        sky.update(t, breath, v.centre)
        return {
          points: room ?? s.leaves.flatMap((l) => l.points),
          angle: [Math.sin(t * 0.2) * 14 + (world === 'sleep' ? 3 : 0), world === 'sleep' ? 9 : 5],
          dt,
        }
      },
    }
  },
}

function paint(v, now) {
  const { canvas, opts } = v
  const box = v.size
  if (!box?.width || !box.height) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * (v.live ? quality : 1)
  const w = Math.max(2, Math.round(box.width * dpr))
  const h = Math.max(2, Math.round(box.height * dpr))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  v.w = w
  v.h = h
  // the clock of the first frame can be a hair older than the start of the view
  const t = Math.max(0, now - v.start) / 1000
  const dt = Math.min(0.1, (now - (v.before || now)) / 1000)
  v.before = now
  studio.dim(0)
  const { points, angle } = v.kind.draw(t, dt)
  // seen from: the best side, a slow sway, and wherever the visitor has turned it
  const ease = v.angle ? 1 - Math.exp(-dt * 3.2) : 1
  v.angle = v.angle ? v.angle.map((a, i) => a + (angle[i] - a) * ease) : [...angle]
  const turn = v.turn
  if (turn && !turn.held) {
    const back = Math.exp(-dt * (turn.free ? 0 : 5))
    if (!turn.free) {
      turn.az *= back
      turn.el *= back
      turn.zoom = 1 + (turn.zoom - 1) * back
    } else {
      // keeps gliding a little after the finger lifts
      turn.az += turn.spin * dt
      turn.spin *= Math.exp(-dt * 3.5)
    }
  }
  const sway = opts.sway && v.live ? Math.sin(t * 0.55) * opts.sway : 0
  const el = Math.max(-8, Math.min(78, v.angle[1] + (turn?.el ?? 0)))
  v.fit = studio.frame(points, {
    az: v.angle[0] + sway + (turn?.az ?? 0),
    el: v.kind.free ? el : Math.max(opts.mat === false || opts.hand ? -60 : 1, el),
    aspect: w / h,
    pad: opts.pad ?? 1.06,
    shift: opts.shift ?? 0,
    zoom: (turn?.zoom ?? 1) * (opts.zoom ?? 1),
    last: v.live ? v.fit : null,
    soft: v.fit ? 1 - Math.exp(-dt * 2.6) : 1,
  })
  const y = studio.draw(w, h)
  const c = canvas.getContext('2d')
  c.clearRect(0, 0, w, h)
  c.drawImage(studio.canvas, 0, y, w, h, 0, 0, w, h)
  if (!v.shown) {
    v.shown = true
    v.onShow?.()
  }
}

/** One picture that goes wrong must not stop all the others. */
function safely(v, now) {
  try {
    paint(v, now)
  } catch (e) {
    if (!v.failed) console.error(e)
    v.failed = true
    // what it remembers of the last movement may be what is wrong
    v.body = null
  }
}

function loop(now) {
  raf = 0
  if (lost) return
  const began = performance.now()
  let live = 0
  for (const v of views)
    if (v.live && v.near && v.kind) {
      live++
      safely(v, now)
    }
  // still pictures wait in line, a few milliseconds of them in a frame
  let drawn = 0
  for (const v of todo) {
    if (drawn++ && performance.now() - began > (live ? 6 : 12)) break
    todo.delete(v)
    if (!v.kind || !views.has(v)) continue
    safely(v, now)
  }
  // a phone that cannot keep up gets a slightly softer picture instead of a slow one
  if (live) {
    const cost = performance.now() - began
    slow = cost > 24 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 24 && quality > 0.55) {
      quality *= 0.8
      slow = 0
    }
  }
  if (live || todo.size) wake()
}
function wake() {
  if (!raf && !lost) raf = requestAnimationFrame(loop)
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) wake()
})

/**
 * `opts`: { kind, look, source, hand, foe, beaten, angle, mat, matColor, sway, zoom, shift, pad, live }
 * Resolves with the controls of the view once the first picture is drawn.
 */
export async function addView(canvas, opts, { onShow, onLost } = {}) {
  if (lost) throw lost
  await open()
  const v = {
    canvas,
    opts,
    live: !!opts.live,
    near: true,
    start: performance.now(),
    onShow,
    onLost,
    size: canvas.getBoundingClientRect(),
  }
  v.kind = await KINDS[opts.kind](v)
  if (lost) throw lost
  views.add(v)
  todo.add(v)
  wake()
  return {
    update(next) {
      Object.assign(v.opts, next)
      v.live = !!v.opts.live
      if (!v.live) todo.add(v)
      wake()
    },
    resize(rect) {
      if (rect.width === v.size.width && rect.height === v.size.height) return
      v.size = rect
      if (!v.live) todo.add(v)
      wake()
    },
    /** Stops drawing while the picture is out of sight. */
    near(on) {
      v.near = on
      v.before = 0
      if (on) wake()
    },
    turn(state) {
      v.turn = state
      wake()
    },
    close() {
      views.delete(v)
      todo.delete(v)
      v.kind.close?.()
    },
  }
}
