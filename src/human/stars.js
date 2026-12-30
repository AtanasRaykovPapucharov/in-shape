import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  LineSegments,
  OctahedronGeometry,
  Points,
  ShaderMaterial,
  Vector3,
  WireframeGeometry,
} from 'three'

/** Blue with a few warm stars: the light of „Mind“. The other worlds bring their own. */
const MIND = [
  [0.62, 0.74, 1],
  [1, 0.86, 0.56],
]
const glowing = (uniforms, vertexShader, fragmentShader) =>
  new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
const buffers = (list) => {
  const g = new BufferGeometry()
  for (const [name, data, size] of list) g.setAttribute(name, new BufferAttribute(data, size))
  return g
}

/**
 * A person as a cloud of stars. Every star is tied to the bones like the skin is, so the cloud
 * moves, breathes and does yoga with all the movements of the body.
 */
export function starsFrom(person, count = 15000) {
  const { parts, skeleton } = person.cloth
  const pos = []
  const nor = []
  const seed = []
  const bone = []
  const pull = []
  const p = [new Vector3(), new Vector3(), new Vector3()]
  const all = parts.reduce((s, g) => s + g.index.count / 3, 0)
  for (const g of parts) {
    const { position, skinIndex, skinWeight } = g.attributes
    const tri = g.index.count / 3
    const areas = new Float32Array(tri)
    const load = (i) =>
      p.forEach((v, k) => v.fromBufferAttribute(position, g.index.getX(i * 3 + k)))
    const size = () => p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]))
    let sum = 0
    for (let i = 0; i < tri; i++) {
      load(i)
      sum += areas[i] = size().length()
    }
    // spread evenly: bigger triangles get more stars
    const n = Math.round((count * tri) / all)
    let acc = 0
    let done = 0
    for (let i = 0; i < tri; i++) {
      acc += (areas[i] / sum) * n
      if (done >= acc) continue
      load(i)
      const out = size().normalize()
      while (done < acc) {
        done++
        let u = Math.random()
        let v = Math.random()
        if (u + v > 1) [u, v] = [1 - u, 1 - v]
        const w = 1 - u - v
        pos.push(...['x', 'y', 'z'].map((k) => p[0][k] * w + p[1][k] * u + p[2][k] * v))
        nor.push(out.x, out.y, out.z)
        seed.push(Math.random(), Math.random())
        // it follows the bones of the nearest corner
        const at = g.index.getX(i * 3 + (w >= u && w >= v ? 0 : u >= v ? 1 : 2))
        for (let k = 0; k < 4; k++) {
          bone.push(skinIndex.getComponent(at, k))
          pull.push(skinWeight.getComponent(at, k))
        }
      }
    }
  }
  const points = new Points(
    buffers([
      ['position', new Float32Array(pos), 3],
      ['normal', new Float32Array(nor), 3],
      ['seed', new Float32Array(seed), 2],
      ['bone', new Float32Array(bone), 4],
      ['pull', new Float32Array(pull), 4],
    ]),
    glowing(
      {
        time: { value: 0 },
        scale: { value: 600 },
        breath: { value: 0 },
        bones: { value: null },
        tint: { value: new Color(...MIND[0]) },
        warmth: { value: new Color(...MIND[1]) },
      },
      `attribute vec2 seed; attribute vec4 bone, pull; uniform float time, scale, breath; uniform highp sampler2D bones;
      varying float glow; varying float warm;
      mat4 turn(float i) {
        int w = textureSize(bones, 0).x, j = int(i + .5) * 4; ivec2 at = ivec2(j % w, j / w);
        return mat4(texelFetch(bones, at, 0), texelFetch(bones, at + ivec2(1, 0), 0), texelFetch(bones, at + ivec2(2, 0), 0), texelFetch(bones, at + ivec2(3, 0), 0));
      }
      void main() {
        mat4 m = turn(bone.x) * pull.x + turn(bone.y) * pull.y + turn(bone.z) * pull.z + turn(bone.w) * pull.w;
        vec3 p = (m * vec4(position, 1.)).xyz; vec3 n = mat3(m) * normal;
        float chest = smoothstep(.28, .1, distance(p, vec3(0., .42, .02)));
        p += normalize(p - vec3(0., .4, -.02)) * chest * breath * .02;
        vec4 e = modelViewMatrix * vec4(p, 1.);
        glow = .35 + .65 * pow(.5 + .5 * sin(time * (.6 + seed.x * 1.8) + seed.y * 40.), 3.);
        float big = step(.985, seed.x);
        // brighter along the outline, so the body can be read
        float rim = pow(1. - abs(dot(normalize(normalMatrix * n), normalize(-e.xyz))), 2.2); warm = big;
        glow = mix((.1 + 1.5 * rim) * (.45 + .55 * glow), glow * 1.5, big);
        gl_Position = projectionMatrix * e; gl_PointSize = scale * mix(.0085, .026, big) * (.7 + .6 * seed.y) / -e.z;
      }`,
      `uniform vec3 tint, warmth; varying float glow; varying float warm;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 5.) * smoothstep(1., .7, d);
        gl_FragColor = vec4(mix(tint, warmth, warm), a * glow);
      }`,
    ),
  )
  points.frustumCulled = false
  /** Takes over the pose the person is in right now. */
  points.follow = () => {
    person.group.updateMatrixWorld(true)
    if (!skeleton.boneTexture) skeleton.computeBoneTexture()
    skeleton.update()
    points.material.uniforms.bones.value = skeleton.boneTexture
  }
  return points
}

// ---- what surrounds the figure: drawings of light, but with depth, one for every world

const wires = (uniforms) =>
  glowing(
    uniforms,
    `attribute float phase; uniform float time; varying float a;
    void main() {
      vec4 e = modelViewMatrix * vec4(position, 1.);
      // the far side of a drawing is fainter, and a slow light runs along the lines
      float depth = (modelMatrix * vec4(position, 1.)).z; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.);
      a = (.30 + .30 * smoothstep(-.9, .9, e.z - c.z)) * (.55 + .45 * sin(time * .7 + phase * 6.2832));
      gl_Position = projectionMatrix * e;
    }`,
    `uniform vec3 tint; uniform float power; varying float a; void main() { gl_FragColor = vec4(tint, a * power); }`,
  )
const sparks = (uniforms) =>
  glowing(
    uniforms,
    `attribute float phase; attribute float size; uniform float time, scale; varying float a;
    void main() {
      vec4 e = modelViewMatrix * vec4(position, 1.);
      a = .45 + .55 * pow(.5 + .5 * sin(time * (.4 + fract(phase * 7.) * 1.4) + phase * 60.), 2.);
      gl_Position = projectionMatrix * e; gl_PointSize = max(1.5, scale * size / -e.z);
    }`,
    `uniform vec3 tint; uniform float power; varying float a;
    void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(tint, exp(-d * d * 5.) * smoothstep(1., .7, d) * a * power); }`,
  )
const lines = (pts, uniforms) => {
  const n = pts.length / 3
  const m = new LineSegments(
    buffers([
      ['position', new Float32Array(pts), 3],
      ['phase', Float32Array.from({ length: n }, (_, i) => i / n), 1],
    ]),
    wires(uniforms),
  )
  m.frustumCulled = false
  return m
}
const dots = (pts, size, uniforms) => {
  const n = pts.length / 3
  const m = new Points(
    buffers([
      ['position', new Float32Array(pts), 3],
      ['phase', Float32Array.from({ length: n }, () => Math.random()), 1],
      ['size', Float32Array.from({ length: n }, () => size * (0.5 + Math.random() ** 3 * 1.6)), 1],
    ]),
    sparks(uniforms),
  )
  m.frustumCulled = false
  return m
}
/** A circle in the plane of two directions, as line segments. */
function ring(r, u = [1, 0, 0], v = [0, 1, 0], [x, y, z] = [0, 0, 0], n = 96) {
  const at = (i) => {
    const a = (i / n) * Math.PI * 2
    const [c, s] = [Math.cos(a) * r, Math.sin(a) * r]
    return [x + u[0] * c + v[0] * s, y + u[1] * c + v[1] * s, z + u[2] * c + v[2] * s]
  }
  return Array.from({ length: n }, (_, i) => [...at(i), ...at(i + 1)]).flat()
}
const edges = (geometry, k = 1) =>
  [...new WireframeGeometry(geometry).attributes.position.array].map((x) => x * k)
const corners = (geometry) => {
  const seen = new Set()
  const { position } = geometry.attributes
  const out = []
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)]
    const key = p.map((x) => x.toFixed(3)).join()
    if (!seen.has(key)) out.push(...p)
    seen.add(key)
  }
  return out
}
/** Far stars on all sides; turning the figure moves them past each other. */
const heaven = (n, near, far) =>
  Array.from({ length: n }, () => {
    const y = Math.random() * 2 - 1
    const a = Math.random() * Math.PI * 2
    const r = near + Math.random() * (far - near)
    const c = Math.sqrt(1 - y * y)
    return [Math.cos(a) * c * r, y * r, Math.sin(a) * c * r]
  }).flat()

/** `{ group, update(t, breath, centre) }` for „body“, „spirit“ and „sleep“. */
export function makeSky(world) {
  const tint = { value: new Color(1, 1, 1) }
  const warmth = { value: new Color(1, 1, 1) }
  const time = { value: 0 }
  const scale = { value: 600 }
  const own = (power, color = tint) => ({ time, scale, tint: color, power: { value: power } })
  const group = new Group()
  const far = dots(heaven(420, 1.5, 2.9), 0.016, own(0.8))
  group.add(far)
  let update

  if (world === 'body') {
    // a crystal around the body: two solids that turn against each other over a floor of rings
    const outer = new IcosahedronGeometry(1.06)
    const inner = new OctahedronGeometry(0.78)
    const a = new Group()
    a.add(lines(edges(outer), own(1.25)), dots(corners(outer), 0.05, own(1.3, warmth)))
    const b = new Group()
    b.add(lines(edges(inner), own(1)), dots(corners(inner), 0.045, own(1.2, warmth)))
    const hoops = new Group()
    hoops.add(lines([...ring(1.06), ...ring(1.06, [0, 0, 1], [0, 1, 0])], own(0.8)))
    for (const x of [a, b, hoops]) x.position.y = 0.86
    const flat = [
      [1, 0, 0],
      [0, 0, 1],
    ]
    const floor = lines(
      [0.3, 0.52, 0.8, 1.12].flatMap((r) => ring(r, ...flat, [0, 0.005, 0])),
      own(1),
    )
    group.add(a, b, hoops, floor)
    update = (t) => {
      a.rotation.set(0.2, t * 0.09, 0)
      b.rotation.set(0, -t * 0.13, 0.3)
      hoops.rotation.set(0.35, t * 0.05, 0.2)
      floor.material.uniforms.power.value = 0.85 + 0.25 * Math.sin(t * 1.4)
    }
  } else if (world === 'spirit') {
    // the flower of life in space: circles that open around the chest with every breath
    const petals = new Group()
    const n = 12
    for (let i = 0; i < n; i++) {
      const petal = new Group()
      petal.add(lines(ring(0.44, [1, 0, 0], [0, 1, 0]), own(0.95)))
      petal.rotation.y = (i / n) * Math.PI * 2
      petals.add(petal)
    }
    const halo = lines(
      [0.9, 0.96].flatMap((r) => ring(r, [1, 0, 0], [0, 1, 0], [0, 0, 0], 144)),
      own(0.6),
    )
    const seeds = dots(
      Array.from({ length: 24 }, (_, i) => {
        const x = (i / 24) * Math.PI * 2
        return [Math.cos(x) * 0.93, Math.sin(x) * 0.93, 0]
      }).flat(),
      0.034,
      own(1.3, warmth),
    )
    halo.add(seeds)
    group.add(petals, halo)
    update = (t, breath, centre) => {
      petals.position.copy(centre)
      halo.position.copy(centre)
      petals.rotation.y = t * 0.08
      halo.rotation.set(0, Math.sin(t * 0.12) * 0.5, t * 0.03)
      halo.scale.setScalar(0.94 + 0.1 * breath)
      for (const p of petals.children) {
        const c = p.children[0]
        c.position.x = 0.1 + 0.32 * breath
        c.scale.setScalar(0.8 + 0.28 * breath)
        c.material.uniforms.power.value = 0.55 + 0.6 * breath
      }
    }
  } else {
    // a moon of stars, lit from one side, with its path; and a cloud to lie on
    const moon = new Group()
    const pts = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < 5200; i++) {
      const y = 1 - (i / 5199) * 2
      const r = Math.sqrt(1 - y * y)
      const a = golden * i
      const p = [Math.cos(a) * r, y, Math.sin(a) * r]
      // seas and craters stay darker
      const sea =
        Math.sin(p[0] * 3.1 + 1) * Math.sin(p[1] * 2.7 + 2) * Math.sin(p[2] * 3.3 + 0.5) +
        0.35 * Math.sin(p[0] * 9 + p[1] * 7) * Math.sin(p[2] * 8 + 2)
      if (Math.random() < 0.52 + sea * 0.9) pts.push(...p.map((x) => x * 0.27))
    }
    const ball = dots(pts, 0.011, own(1.4))
    // only the side that faces the sun shines
    ball.material.vertexShader = ball.material.vertexShader.replace(
      'gl_Position =',
      'vec3 o = normalize(mat3(modelMatrix) * position); a *= .10 + 1.1 * smoothstep(-.25, .75, dot(o, normalize(vec3(-.55, .35, .75)))); a *= smoothstep(-.25, .1, (modelViewMatrix * vec4(position, 1.)).z - (modelViewMatrix * vec4(0., 0., 0., 1.)).z);\n      gl_Position =',
    )
    moon.add(ball)
    const paths = lines(
      [
        ...ring(0.42, [1, 0, 0], [0, 0.34, 0.94]),
        ...ring(0.56, [0.96, 0.28, 0], [0, 0.2, 0.98]),
        ...ring(0.72, [0.98, -0.2, 0], [0, 0.42, 0.9]),
      ],
      own(0.7),
    )
    moon.add(paths)
    const small = dots([0.42, 0, 0, -0.54, -0.157, 0, 0.7, -0.144, 0], 0.07, own(1.4, warmth))
    moon.add(small)
    moon.position.set(0.12, 1.02, -0.25)
    const puff = []
    for (let i = 0; i < 5200; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.sqrt(Math.random())
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      const bump = 0.05 * Math.sin(x * 9 + z * 4) + 0.035 * Math.sin(z * 11 - x * 5)
      const head = Math.exp(-(((x + 0.62) / 0.2) ** 2) - (z / 0.5) ** 2) * 0.09
      const thick = Math.sqrt(1 - r * r)
      puff.push(
        x * 0.96,
        0.0 + (bump - 0.05 + head) * thick - Math.random() ** 2 * 0.2 * thick,
        z * 0.4 + 0.12,
      )
    }
    const cloud = dots(puff, 0.012, own(0.6, warmth))
    group.add(moon, cloud)
    update = (t) => {
      moon.rotation.y = t * 0.06
      small.rotation.y = 0
      paths.rotation.y = t * 0.05
      small.rotation.y = -t * 0.1
      cloud.position.y = 0.01 * Math.sin(t * 0.7)
    }
  }
  return {
    group,
    tint,
    warmth,
    scale,
    update(t, breath, centre) {
      time.value = t
      far.rotation.y = t * 0.012
      update(t, breath, centre)
    },
  }
}
