/**
 * The living home screen: a photo of a sunrise whose clouds really drift, and four glass
 * spheres floating in it. Plain WebGL 2 in a few kilobytes, so it can arrive after the page.
 */

/** Where the sun stands in the photo (0..1 from the top left) and the photo's proportions. */
const SUN = [0.41, 0.151]
const PHOTO = 1.5
/** The square around a sphere is this much larger than the sphere, to leave room for its glow. */
const ROOM = 1.42

const QUAD = `
  attribute vec2 aPos; varying vec2 vUv; uniform vec4 uBox;
  void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(uBox.xy + aPos * uBox.zw, 0., 1.); }`

const SKY = /* glsl */ `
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
    vec3 photo(vec2 p){ return texture2D(uPhoto, p).rgb; }
    // the cliff is dark and stands still, the clouds are bright and drift
    float moves(vec2 p){
      float l = dot(texture2D(uPhoto, p, 4.5).rgb, vec3(.333));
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
    }`

/** A glass sphere: the picture inside is magnified in the middle and squeezed at the rim. */
const ORB = /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uMap; uniform vec3 uGlow; uniform float uTurn, uPower, uFade, uPx;
    void main(){
      vec2 p = (vUv * 2. - 1.) * ${ROOM.toFixed(2)};
      float d = length(p);
      float inside = smoothstep(1., 1. - uPx, d);
      float face = sqrt(max(0., 1. - d * d));
      vec3 n = vec3(p, face);
      vec2 q = p * mix(.94, .66, face * face) * .5;
      float s = sin(uTurn), c = cos(uTurn);
      vec3 col = texture2D(uMap, vec2(q.x * c - q.y * s, -(q.x * s + q.y * c)) + .5).rgb;
      col *= 1.08 - .38 * smoothstep(.55, 0., abs(n.y));
      col = mix(col, col * .45, smoothstep(.55, .2, face));
      col += uGlow * pow(1. - face, 2.4) * (.75 + .5 * n.y);
      float shine = smoothstep(.80, 1., dot(n, normalize(vec3(-.42, .72, .55))));
      col += shine * shine * .42;
      float halo = smoothstep(${ROOM.toFixed(2)}, .88, d); halo *= halo * uPower * (1. - inside);
      gl_FragColor = vec4(col * inside + uGlow * halo * halo, inside) * uFade;
    }`

const GLOW = {
  body: [1, 0.706, 0.412],
  spirit: [1, 0.435, 0.639],
  mind: [0.498, 0.659, 1],
  sleep: [0.663, 0.714, 1],
}
/** The man sways, the nebula and the moon turn slowly, the geometry a little faster. */
const TURN = {
  body: (t) => Math.sin(t * 0.45) * 0.07,
  spirit: (t) => t * 0.03,
  mind: (t) => t * -0.06,
  sleep: (t) => t * 0.02,
}

function program(gl, fragment) {
  const p = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, QUAD],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
  }
  gl.bindAttribLocation(p, 0, 'aPos')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
  const u = {}
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(p, i)
    u[name] = gl.getUniformLocation(p, name)
  }
  return { p, u }
}

/** `images`: loaded pictures { home, body, spirit, mind, sleep }. Throws when WebGL is missing. */
export function createHomeScene(canvas, images, { still = false, onLost } = {}) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, // an opaque canvas loses its top edge in Chrome when the menu covers its end
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  })
  if (!gl) throw new Error('no WebGL 2')
  const sky = program(gl, SKY)
  const orb = program(gl, ORB)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  const texture = (img) => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT)
    return t
  }
  const photo = texture(images.home)
  const orbs = Object.fromEntries(
    Object.keys(GLOW).map((id) => [
      id,
      {
        id,
        map: texture(images[id]),
        x: 0,
        y: 0,
        r: 1,
        hover: 0,
        over: false,
        cared: false,
        fade: 1,
      },
    ]),
  )

  let width = 1
  let height = 1
  let time = 3
  let night = 0
  let chosen = ''
  let disposed = false
  let visible = true
  let raf = 0
  let last = 0
  // weak phones get fewer pixels instead of fewer frames
  let ratio = Math.min(window.devicePixelRatio || 1, 1.5)
  let slow = 0
  let frames = 0

  function resize() {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    gl.viewport(0, 0, canvas.width, canvas.height)
  }

  function draw(now) {
    if (disposed || gl.isContextLost()) return
    const dt = Math.min(0.1, (now - last) / 1000 || 0)
    last = now
    if (!still) time += dt
    const shape = width / height / PHOTO
    gl.useProgram(sky.p)
    gl.bindTexture(gl.TEXTURE_2D, photo)
    gl.uniform4f(sky.u.uBox, 0, 0, 1, 1)
    gl.uniform1f(sky.u.uTime, time)
    gl.uniform1f(sky.u.uNight, night)
    gl.uniform2f(sky.u.uSun, ...SUN)
    gl.uniform2f(sky.u.uCrop, Math.min(1, shape), Math.min(1, 1 / shape))
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.useProgram(orb.p)
    Object.values(orbs).forEach((o, i) => {
      o.hover += ((o.over || chosen === o.id ? 1 : 0) - o.hover) * Math.min(1, dt * 6)
      if (chosen && chosen !== o.id) o.fade = Math.max(0, o.fade - dt * 3)
      const bob = still ? 0 : Math.sin(time * 0.7 + i * 2.1) * o.r * 0.03
      const r = o.r * (1 + o.hover * (chosen ? 0.1 : 0.04))
      const box = r * ROOM
      gl.bindTexture(gl.TEXTURE_2D, o.map)
      gl.uniform4f(
        orb.u.uBox,
        (o.x / width) * 2 - 1,
        1 - ((o.y - bob) / height) * 2,
        (box / width) * 2,
        (box / height) * 2,
      )
      gl.uniform3f(orb.u.uGlow, ...GLOW[o.id])
      gl.uniform1f(orb.u.uTurn, TURN[o.id](time))
      gl.uniform1f(orb.u.uPower, (o.cared ? 0.95 : 0.42) + o.hover * 0.3)
      gl.uniform1f(orb.u.uFade, o.fade)
      gl.uniform1f(orb.u.uPx, 2 / (r * ratio))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    })
  }

  function watchSpeed(ms) {
    if (ms > 250 || ratio <= 0.6) return
    frames++
    if (ms > 48) slow++
    if (frames < 30) return
    if (slow > 15) {
      ratio = Math.max(0.6, ratio * 0.72)
      resize()
    }
    frames = 0
    slow = 0
  }
  function loop(now) {
    raf = requestAnimationFrame(loop)
    const ms = now - last
    if (ms < 30 && !chosen) return // ~30 fps is plenty for clouds
    draw(now)
    watchSpeed(ms)
  }
  function start() {
    cancelAnimationFrame(raf)
    if (still || !visible || document.hidden || disposed) return draw(performance.now())
    raf = requestAnimationFrame(loop)
  }
  const onHide = () => (document.hidden ? cancelAnimationFrame(raf) : start())
  document.addEventListener('visibilitychange', onHide)
  const lost = (e) => {
    e.preventDefault()
    cancelAnimationFrame(raf)
    if (!disposed) onLost?.()
  }
  canvas.addEventListener('webglcontextlost', lost)
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    if (visible) start()
    else cancelAnimationFrame(raf)
  })
  io.observe(canvas)
  const refresh = () => still && draw(performance.now())

  return {
    setNight(on) {
      night = on ? 1 : 0
      refresh()
    },
    /** `rects`: { body: { x, y, width, height }, … } relative to the canvas. */
    layout(w, h, rects) {
      width = w
      height = h
      resize()
      for (const [id, b] of Object.entries(rects)) {
        orbs[id].r = b.width / 2
        orbs[id].x = b.x + b.width / 2
        orbs[id].y = b.y + b.height / 2
      }
      draw(performance.now())
    },
    hover: (id, on) => (orbs[id].over = on),
    cared(state) {
      for (const [id, on] of Object.entries(state)) orbs[id].cared = on
      refresh()
    },
    /** The chosen sphere leans forward a little, the others step back. */
    choose: (id) => (chosen = id),
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', onHide)
      canvas.removeEventListener('webglcontextlost', lost)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
