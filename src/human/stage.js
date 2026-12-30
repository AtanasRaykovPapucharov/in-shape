import P from '@/figure/poses'
import { POSES } from './poses'
import { Vector3 } from 'three'
import { blend, jointsOf, mirrored, solve } from './solver'
import { makeStudio } from './studio'
import { makePerson } from './person'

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
const angleOf = (id) => VIEW[id.replace(/2$/, '')] ?? (P[id]?.front ? FRONT : SIDE)
/** Wide poses are done along the mat. */
const ACROSS = /^(warrior|triangle)/

const solved = {}
/** A pose of the flat figure, solved for this person. Mixed poses are mixed again in space. */
function poseOf(pose, person) {
  if (pose.mix) {
    const [a, b, k] = pose.mix
    const A = poseOf(a, person)
    const B = poseOf(b, person)
    return {
      p: blend(A.p, B.p, k, person.rest),
      leaves: [...A.leaves, ...B.leaves],
      to: k < 0.5 ? A.to : B.to,
    }
  }
  const store = (solved[person.body] ??= {})
  if (!store[pose.id]) {
    const twin = pose.id.endsWith('2') && !POSES[pose.id]
    const p = solve(POSES[twin ? pose.id.slice(0, -1) : pose.id] ?? POSES.mountain, person.rest)
    const own = twin ? mirrored(p) : p
    const at = jointsOf(own, person.rest)
    store[pose.id] = {
      p: own,
      points: Object.entries(BODY).map(([n, r]) => [at[n], r]),
      bust: BUST.map(([n, r]) => [at[n], r]),
      id: pose.id,
    }
  }
  const s = store[pose.id]
  return { p: s.p, leaves: [s], to: s }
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

/** What each kind of view needs before its first picture; returns how to draw it. */
const KINDS = {
  async person(v) {
    const person = await personFor(v.opts.look.body)
    const bed = v.opts.bed
      ? await extra('bed', () => import('./bed').then((m) => m.makeBed()))
      : null
    await person.load(v.opts.look)
    let worn = v.opts.look
    let asked = ''
    return {
      draw(t, dt) {
        // new clothes are put on as soon as they have arrived
        if (person.wear(v.opts.look)) worn = v.opts.look
        else {
          person.wear(worn)
          const key = JSON.stringify(v.opts.look)
          if (asked !== key) {
            asked = key
            person.load(v.opts.look).then(() => {
              todo.add(v)
              wake()
            }, noop)
          }
        }
        const { pose, breath = 0 } = v.opts.source(t)
        const s = poseOf(pose, person)
        person.pose(s.p, breath)
        show(person.group, bed)
        const floor = v.opts.mat !== false && !bed
        studio.mat.visible = floor
        studio.mat.rotation.y = ACROSS.test(s.to.id) ? Math.PI / 2 : 0
        studio.mat.material.color.set(v.opts.matColor ?? '#5b7f8c')
        studio.ground.visible = !bed
        if (bed) return { points: BED, angle: v.opts.angle ?? angleOf(s.to.id), dt }
        return {
          points: s.leaves.flatMap((l) => (v.opts.focus === 'bust' ? l.bust : l.points)),
          angle: v.opts.angle ?? angleOf(s.to.id),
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
  async stars(v) {
    const person = await personFor(v.opts.look.body)
    const { starsFrom } = await import('./stars')
    const s = poseOf(P.meditate, person)
    person.pose(s.p, 0)
    const cloud = starsFrom(person)
    return {
      draw(t, dt) {
        show(cloud)
        const u = cloud.material.uniforms
        u.time.value = t
        u.breath.value = 0.5 + 0.5 * Math.sin(t * 0.9)
        u.scale.value = (v.h / 2 / Math.tan((studio.camera.fov * Math.PI) / 360)) * 1
        studio.mat.visible = studio.ground.visible = false
        return { points: s.leaves[0].points, angle: [Math.sin(t * 0.25) * 16, 6], dt }
      },
      close: () => cloud.geometry.dispose(),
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
  const t = (now - v.start) / 1000
  const dt = Math.min(0.1, (now - (v.before || now)) / 1000)
  v.before = now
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

function loop(now) {
  raf = 0
  if (lost) return
  const began = performance.now()
  let live = 0
  for (const v of views)
    if (v.live && v.near && v.kind) {
      live++
      paint(v, now)
    }
  // still pictures wait in line, a few milliseconds of them in a frame
  let drawn = 0
  for (const v of todo) {
    if (drawn++ && performance.now() - began > (live ? 6 : 12)) break
    todo.delete(v)
    if (!v.kind || !views.has(v)) continue
    paint(v, now)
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
