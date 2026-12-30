/**
 * The home scene: a photo of a sunrise whose clouds really drift, and four
 * glass spheres floating in it. HTML buttons decide where the spheres sit; this module only
 * draws, so layout, focus and screen readers stay with the page.
 */
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Mesh,
  MirroredRepeatWrapping,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  WebGLRenderer,
} from 'three'
import { worldUrl } from '@/data/worlds'
import { loadImage, paintWorld } from './textures'

/** Where the sun stands in the photo (0..1 from the top left) and the photo's proportions. */
const SUN = [0.41, 0.151]
const PHOTO = 1.5

const SKY = {
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPhoto;
    uniform float uTime, uNight;
    uniform vec2 uCrop, uSun; // visible part of the photo, place of the sun

    float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
    }
    vec3 photo(vec2 p){ return texture2D(uPhoto, vec2(p.x, 1. - p.y)).rgb; }
    // the cliff is dark and stands still, the clouds are bright and drift
    float moves(vec2 p){
      float l = dot(texture2D(uPhoto, vec2(p.x, 1. - p.y), 4.5).rgb, vec3(.333));
      return smoothstep(.24, .40, l);
    }
    vec3 drift(vec2 p, vec2 o, float here){ vec2 q = p - o; return mix(photo(p), photo(q), here * moves(q)); }

    void main(){
      vec2 p = vec2(clamp(uSun.x - uCrop.x * .5, 0., 1. - uCrop.x) + vUv.x * uCrop.x, (1. - vUv.y) * uCrop.y);
      p = uSun + (p - uSun) / (1.03 + .02 * sin(uTime * .11));
      float near = smoothstep(.235, 1., p.y);
      float here = moves(p) * smoothstep(.235, .30, p.y);
      vec2 wind = vec2(.03 + .075 * near, .012 * near * (noise(p * 5. + 3.) - .5));
      wind.y += .02 * near * (noise(p * vec2(9., 14.) + uTime * .02) - .5);
      // nothing slides within reach of the cliff, so its edge stays sharp
      vec2 reach = vec2(wind.x * .62, 0.);
      here *= min(min(moves(p - reach), moves(p + reach)), min(moves(p - reach * .5), moves(p + vec2(0., .035))));
      float a = fract(uTime * .035), b = fract(uTime * .035 + .5);
      vec3 col = mix(drift(p, wind * (a - .5), here), drift(p, wind * (b - .5), here), abs(1. - 2. * a));

      float d = length((p - uSun) * vec2(1.5, 1.));
      col += vec3(1., .66, .30) * exp(-d * 7.) * (.10 + .06 * sin(uTime * .6));

      if (uNight > 0.) {
        float l = dot(col, vec3(.30, .55, .15));
        vec3 dark = mix(vec3(.030, .040, .13), vec3(.46, .55, 1.), l * l * 1.05);
        vec2 sp = p * vec2(1.5, 1.) * 110.; float star = hash(floor(sp));
        dark += step(.972, star) * smoothstep(.34, .05, length(fract(sp) - .5)) * smoothstep(.20, .02, p.y)
              * (.5 + .5 * sin(uTime * 1.3 + star * 60.));
        dark = mix(dark, vec3(1., .97, .88), smoothstep(.042, .036, d));
        col = mix(col, dark, uNight);
      }
      gl_FragColor = vec4(col, 1.);
    }`,
}

/** A glass sphere: the picture inside is magnified in the middle and squeezed at the rim. */
const ORB = {
  vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec3 vN;
    uniform sampler2D uMap; uniform vec3 uGlow, uTint; uniform float uTurn, uEnter;
    void main(){
      vec3 n = normalize(vN);
      float face = clamp(n.z, 0., 1.);
      vec2 q = n.xy * mix(.94, .66, face * face) * .5;
      float s = sin(uTurn), c = cos(uTurn);
      vec3 tex = texture2D(uMap, vec2(q.x * c - q.y * s, q.x * s + q.y * c) + .5).rgb * uTint;
      float name = smoothstep(.55, 0., abs(n.y)) * (1. - uEnter);
      vec3 col = tex * (1.08 - .38 * name);
      float rim = pow(1. - face, 2.4) * (1. - uEnter);
      col = mix(col, col * .45, smoothstep(.55, .2, face) * (1. - uEnter));
      col += uGlow * rim * (.75 + .5 * n.y);
      float shine = smoothstep(.80, 1., dot(n, normalize(vec3(-.42, .72, .55))));
      col += vec3(1.) * shine * shine * .42 * (1. - uEnter);
      gl_FragColor = vec4(col, smoothstep(0., .1, face));
    }`,
}
const HALO = {
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform vec3 uGlow; uniform float uPower;
    void main(){ float d = length(vUv - .5) * 2.; float a = smoothstep(1., .62, d) ; a *= a * uPower; gl_FragColor = vec4(uGlow * a, a); }`,
}

const GLOW = { body: '#ffb469', spirit: '#ff6fa3', mind: '#7fa8ff', sleep: '#a9b6ff' }

/** The man sways, the nebula and the moon turn slowly, the geometry a little faster. */
const TURN = {
  body: (t) => Math.sin(t * 0.45) * 0.07,
  spirit: (t) => t * 0.03,
  mind: (t) => t * -0.06,
  sleep: (t) => t * 0.02,
}

export function createHomeScene(canvas, { still = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  renderer.outputColorSpace = SRGBColorSpace
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, -4000, 4000)
  const uniforms = {
    uTime: { value: 3 },
    uNight: { value: 0 },
    uPhoto: { value: null },
    uCrop: { value: new Vector2(1, 1) },
    uSun: { value: new Vector2(...SUN) },
  }
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({ ...SKY, uniforms, depthTest: false, depthWrite: false }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -10
  scene.add(sky)

  const sphere = new SphereGeometry(1, 56, 40)
  const plane = new PlaneGeometry(2, 2)
  const orbs = {}
  const size = new Vector2(1, 1)
  let disposed = false
  let raf = 0
  let visible = true
  let last = 0
  let entering = null

  // shader colours are used as written, so skip three's linear conversion
  const raw = (c, hex) => c.setStyle(hex, SRGBColorSpace).convertLinearToSRGB()

  for (const id of ['body', 'spirit', 'mind', 'sleep']) {
    const u = {
      uMap: { value: null },
      uGlow: { value: raw(new Color(), GLOW[id]) },
      // the moon is far brighter than the other worlds, its name must stay readable
      uTint: { value: id === 'sleep' ? new Color(0.66, 0.7, 0.92) : new Color(1, 1, 1) },
      uTurn: { value: 0 },
      uEnter: { value: 0 },
    }
    const ball = new Mesh(sphere, new ShaderMaterial({ ...ORB, uniforms: u, transparent: true }))
    const hu = { uGlow: u.uGlow, uPower: { value: 0.4 } }
    const halo = new Mesh(
      plane,
      new ShaderMaterial({
        ...HALO,
        uniforms: hu,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    )
    ball.visible = false
    halo.visible = false
    scene.add(halo, ball)
    orbs[id] = { id, ball, halo, u, hu, x: 0, y: 0, r: 1, hover: 0, over: false }
  }

  const photo = loadImage(worldUrl('home')).then((img) => {
    if (disposed) return
    const texture = new Texture(img)
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping
    texture.needsUpdate = true
    uniforms.uPhoto.value = texture
  })
  const ready = Promise.all([
    photo,
    ...Object.keys(orbs).map(async (id) => {
      const texture = new CanvasTexture(await paintWorld(id))
      if (disposed) return texture.dispose()
      orbs[id].u.uMap.value = texture
      orbs[id].ball.visible = true
      orbs[id].halo.visible = true
    }),
  ]).then(() => {
    if (still && !disposed) draw(performance.now())
  })

  function draw(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0)
    last = now
    if (!still) uniforms.uTime.value += dt
    const t = uniforms.uTime.value
    Object.values(orbs).forEach((o, i) => {
      o.u.uTurn.value = TURN[o.id](t)
      o.hover += ((o.over ? 1 : 0) - o.hover) * Math.min(1, dt * 8)
      const bob = still ? 0 : Math.sin(t * 0.7 + i * 2.1) * o.r * 0.035
      let { x, y } = o
      let r = o.r * (1 + o.hover * 0.05)
      let z = 0
      if (entering?.o === o) {
        const k = Math.min(1, (now - entering.start) / 850)
        const e = k * k * (3 - 2 * k)
        const target = Math.hypot(size.x, size.y) * 0.62
        x += (0 - x) * e
        y += (0 - y) * e
        r += (target - r) * e * e
        z = 1500
        o.u.uEnter.value = e
        if (k >= 1 && !entering.done) {
          entering.done = true
          entering.resolve()
        }
      }
      o.ball.position.set(x, y + bob, z)
      o.ball.scale.setScalar(r)
      o.halo.position.set(x, y + bob, z - 1600)
      o.halo.scale.setScalar(r * 1.42)
      o.hu.uPower.value = (o.cared ? 0.95 : 0.42) + o.hover * 0.3
    })
    renderer.render(scene, camera)
  }

  // weak phones get fewer pixels instead of fewer frames
  let ratio = Math.min(window.devicePixelRatio || 1, 1.5)
  let slow = 0
  let frames = 0
  function watchSpeed(ms) {
    if (ms > 250 || ratio <= 0.6) return
    frames++
    if (ms > 48) slow++
    if (frames < 30) return
    if (slow > 15) {
      ratio = Math.max(0.6, ratio * 0.72)
      renderer.setPixelRatio(ratio)
    }
    frames = 0
    slow = 0
  }

  function loop(now) {
    raf = requestAnimationFrame(loop)
    const ms = now - last
    if (ms < 30 && !entering) return // ~30 fps is plenty for clouds
    draw(now)
    watchSpeed(ms)
  }
  function start() {
    cancelAnimationFrame(raf)
    if (still || !visible || document.hidden || disposed) {
      if (!disposed) draw(performance.now())
      return
    }
    raf = requestAnimationFrame(loop)
  }
  const onHide = () => (document.hidden ? cancelAnimationFrame(raf) : start())
  document.addEventListener('visibilitychange', onHide)
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible) start()
    else cancelAnimationFrame(raf)
  })
  io.observe(canvas)

  return {
    ready,
    setSkin(id) {
      uniforms.uNight.value = id === 'ninja' ? 1 : 0
      if (still) draw(performance.now())
    },
    /** `rects`: { body: DOMRect, … } relative to the canvas. */
    layout(width, height, rects) {
      size.set(width, height)
      renderer.setPixelRatio(ratio)
      renderer.setSize(width, height, false)
      camera.left = -width / 2
      camera.right = width / 2
      camera.top = height / 2
      camera.bottom = -height / 2
      camera.updateProjectionMatrix()
      const shape = width / height / PHOTO
      uniforms.uCrop.value.set(Math.min(1, shape), Math.min(1, 1 / shape))
      for (const [id, b] of Object.entries(rects)) {
        const o = orbs[id]
        o.r = b.width / 2
        o.x = b.x + b.width / 2 - width / 2
        o.y = height / 2 - (b.y + b.height / 2)
      }
      draw(performance.now())
    },
    hover: (id, on) => (orbs[id].over = on),
    cared(state) {
      for (const [id, on] of Object.entries(state)) orbs[id].cared = on
      if (still) draw(performance.now())
    },
    enter(id) {
      if (still) return Promise.resolve()
      return new Promise((resolve) => {
        entering = { o: orbs[id], start: performance.now(), resolve, done: false }
        // never keep the visitor waiting if frames stall
        setTimeout(resolve, 1200)
      })
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', onHide)
      for (const o of Object.values(orbs)) {
        o.u.uMap.value?.dispose()
        o.ball.material.dispose()
        o.halo.material.dispose()
      }
      uniforms.uPhoto.value?.dispose()
      sky.geometry.dispose()
      sky.material.dispose()
      sphere.dispose()
      plane.dispose()
      renderer.dispose()
    },
  }
}
