import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three'

/** The person as a cloud of stars: points spread over the posed body. */
export function starsFrom(person, count = 15000) {
  const meshes = []
  person.group.updateMatrixWorld(true)
  person.group.traverse(
    (m) => m.isSkinnedMesh && ['skin', 'top', 'bottom'].includes(m.name) && meshes.push(m),
  )
  const pos = []
  const rnd = []
  const nor = []
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  // spread evenly: bigger triangles get more stars
  for (const m of meshes) {
    const idx = m.geometry.index
    const at = (i, v) =>
      m.applyBoneTransform(i, v.fromBufferAttribute(m.geometry.attributes.position, i))
    const tri = idx.count / 3
    const areas = new Float32Array(tri)
    let sum = 0
    const spots = []
    for (let i = 0; i < tri; i++) {
      at(idx.getX(i * 3), a)
      at(idx.getX(i * 3 + 1), b)
      at(idx.getX(i * 3 + 2), c)
      spots.push([a.clone(), b.clone(), c.clone()])
      areas[i] = b.clone().sub(a).cross(c.clone().sub(a)).length()
      sum += areas[i]
    }
    const n = Math.round((count * tri) / meshes.reduce((s, x) => s + x.geometry.index.count / 3, 0))
    let acc = 0
    let done = 0
    for (let i = 0; i < tri; i++) {
      acc += (areas[i] / sum) * n
      while (done < acc) {
        done++
        let u = Math.random()
        let v = Math.random()
        if (u + v > 1) [u, v] = [1 - u, 1 - v]
        const [p, q, r] = spots[i]
        pos.push(
          p.x + (q.x - p.x) * u + (r.x - p.x) * v,
          p.y + (q.y - p.y) * u + (r.y - p.y) * v,
          p.z + (q.z - p.z) * u + (r.z - p.z) * v,
        )
        rnd.push(Math.random(), Math.random())
        const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize()
        nor.push(n.x, n.y, n.z)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('seed', new BufferAttribute(new Float32Array(rnd), 2))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  const mat = new ShaderMaterial({
    uniforms: { time: { value: 0 }, scale: { value: 600 }, breath: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `attribute vec2 seed; uniform float time, scale, breath; varying float glow; varying float warm;
      void main() {
        vec3 p = position; float chest = smoothstep(.28, .1, distance(p, vec3(0., .42, .02)));
        p += normalize(p - vec3(0., .4, -.02)) * chest * breath * .02;
        vec4 e = modelViewMatrix * vec4(p, 1.);
        glow = .35 + .65 * pow(.5 + .5 * sin(time * (.6 + seed.x * 1.8) + seed.y * 40.), 3.);
        float big = step(.985, seed.x);
        // brighter along the outline, so the body can be read
        float rim = pow(1. - abs(dot(normalize(normalMatrix * normal), normalize(-e.xyz))), 2.2); warm = big;
        glow = mix((.1 + 1.5 * rim) * (.45 + .55 * glow), glow * 1.5, big);
        gl_Position = projectionMatrix * e; gl_PointSize = scale * mix(.0085, .026, big) * (.7 + .6 * seed.y) / -e.z;
      }`,
    fragmentShader: `varying float glow; varying float warm;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 5.) * smoothstep(1., .7, d);
        vec3 c = mix(vec3(.62, .74, 1.), vec3(1., .86, .56), warm);
        gl_FragColor = vec4(c, a * glow);
      }`,
  })
  const points = new Points(g, mat)
  points.frustumCulled = false
  return points
}
