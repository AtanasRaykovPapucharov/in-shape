import {
  AmbientLight,
  BackSide,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Shape,
  Sphere,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { matRelief } from './surfaces'

/** A photo studio in a few boxes of light; blurred into the reflections and the soft fill. */
function softboxes(renderer) {
  const s = new Scene()
  const room = new Mesh(
    new SphereGeometry(10, 24, 16),
    new MeshBasicMaterial({ color: new Color(0.42, 0.42, 0.45), side: BackSide }),
  )
  s.add(room)
  const box = (x, y, z, w, h, d, c) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(...c) }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  box(0, 8, 0, 7, 7, 0.2, [3.2, 3.1, 3])
  box(-7, 3, 3, 4, 6, 0.2, [3.4, 3.1, 2.7])
  box(7, 2, -2, 3, 6, 0.2, [1.5, 1.7, 2.2])
  box(0, 1.5, 8, 7, 5, 0.2, [1.7, 1.62, 1.55])
  box(0, -8, 0, 14, 14, 0.2, [0.34, 0.3, 0.28])
  const gen = new PMREMGenerator(renderer)
  const map = gen.fromScene(s, 0.03).texture
  gen.dispose()
  return map
}

function yogaMat() {
  const w = 0.68
  const l = 1.86
  const r = 0.025
  const sh = new Shape()
  sh.moveTo(-w / 2 + r, -l / 2)
  sh.lineTo(w / 2 - r, -l / 2)
  sh.quadraticCurveTo(w / 2, -l / 2, w / 2, -l / 2 + r)
  sh.lineTo(w / 2, l / 2 - r)
  sh.quadraticCurveTo(w / 2, l / 2, w / 2 - r, l / 2)
  sh.lineTo(-w / 2 + r, l / 2)
  sh.quadraticCurveTo(-w / 2, l / 2, -w / 2, l / 2 - r)
  sh.lineTo(-w / 2, -l / 2 + r)
  sh.quadraticCurveTo(-w / 2, -l / 2, -w / 2 + r, -l / 2)
  const geo = new ExtrudeGeometry(sh, {
    depth: 0.006,
    bevelEnabled: true,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 2,
    curveSegments: 4,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, -0.008, 0)
  const relief = matRelief()
  relief.repeat.set(9, 9)
  const m = new Mesh(
    geo,
    new MeshStandardMaterial({
      color: '#5b7f8c',
      roughness: 0.93,
      normalMap: relief,
      normalScale: new Vector2(0.4, 0.4),
      transparent: true,
    }),
  )
  m.receiveShadow = true
  return m
}

export function makeStudio() {
  const canvas = document.createElement('canvas')
  let size = [0, 0]
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.setClearColor(0, 0)
  // nothing shows below the floor: a bun of hair would when somebody lies down
  renderer.clippingPlanes = [new Plane(new Vector3(0, 1, 0), 0.0095)]
  const scene = new Scene()
  scene.environment = softboxes(renderer)
  scene.environmentIntensity = 0.8

  const key = new DirectionalLight('#fff0dc', 2.3)
  key.castShadow = true
  // a phone has a small picture and a small battery
  const fine = matchMedia('(pointer: fine)').matches ? 2048 : 1024
  key.shadow.mapSize.set(fine, fine)
  key.shadow.radius = 5
  key.shadow.normalBias = 0.015
  key.shadow.bias = -0.0004
  const rim = new DirectionalLight('#cfe0ff', 1.1)
  scene.add(key, key.target, rim, rim.target, new AmbientLight('#fff', 0.05))

  // the shadow on the floor melts away from the figure, so it is never cut by the edge of the picture
  const shade = new ShadowMaterial({ opacity: 0.34 })
  const reach = { value: new Vector3(0, 0, 1) }
  shade.onBeforeCompile = (s) => {
    s.uniforms.reach = reach
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.)).xyz;',
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;\nuniform vec3 reach;')
      .replace(
        '#include <tonemapping_fragment>',
        'gl_FragColor.a *= smoothstep(1.25, .45, distance(vSpot.xz, reach.xy) / reach.z);\n#include <tonemapping_fragment>',
      )
  }
  const ground = new Mesh(new PlaneGeometry(9, 9), shade)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.009
  ground.receiveShadow = true
  const mat = yogaMat()
  const floor = new Group()
  floor.add(ground, mat)
  scene.add(floor)
  const camera = new PerspectiveCamera(24, 1, 0.1, 40)
  const box = new Box3()
  const ball = new Sphere()
  const dir = new Vector3()
  const side = new Vector3()

  return {
    canvas,
    renderer,
    scene,
    /** 0: the bright studio, 1: evening, so that a small light can be seen. */
    dim(k) {
      scene.environmentIntensity = 0.8 - 0.5 * k
      key.intensity = 2.3 - 1.5 * k
      rim.intensity = 1.1 - 0.3 * k
    },
    camera,
    mat,
    ground,
    key,
    /**
     * How to stand so that `points` (joints with a radius) just fit: centre, distance and
     * the ball around them. `soft` moves from the last answer instead of jumping.
     */
    frame(
      points,
      { az = -60, el = 8, aspect = 1, pad = 1.08, shift = 0, zoom = 1, last = null, soft = 1 },
    ) {
      const a = (az * Math.PI) / 180
      const e = (el * Math.PI) / 180
      dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
      camera.aspect = aspect
      const tv = Math.tan((camera.fov * Math.PI) / 360) / pad
      const th = tv * aspect
      const right = new Vector3().crossVectors(new Vector3(0, 1, 0), dir).normalize()
      const up = new Vector3().crossVectors(dir, right)
      // tight frustum fit: the extreme planes on each side decide the centre and the distance
      const fit = (axis, t) => {
        let hi = -Infinity
        let lo = -Infinity
        for (const [p, r] of points) {
          const x = p.dot(axis)
          const z = p.dot(dir)
          const s = r * Math.sqrt(1 + t * t)
          hi = Math.max(hi, x + s + z * t)
          lo = Math.max(lo, -x + s + z * t)
        }
        return [(hi - lo) / 2, (hi + lo) / 2 / t]
      }
      const [cx, dx] = fit(right, th)
      const [cy, dy] = fit(up, tv)
      box.setFromPoints(points.map((p) => p[0]))
      box.getBoundingSphere(ball)
      const now = [
        cx,
        cy,
        Math.max(dx, dy),
        ball.center.x,
        ball.center.y,
        ball.center.z,
        ball.radius,
      ]
      const s = last ? last.map((v, i) => v + (now[i] - v) * soft) : now
      ball.center.set(s[3], s[4], s[5])
      ball.radius = s[6]
      const d = s[2] / zoom
      camera.position
        .copy(right.multiplyScalar(s[0]))
        .addScaledVector(up, s[1] + shift * d)
        .addScaledVector(dir, d)
      camera.up.set(0, 1, 0)
      camera.lookAt(camera.position.clone().sub(dir))
      camera.updateProjectionMatrix()
      // the main light comes from the viewer's left, the edge light from behind
      side.set(Math.cos(a), 0, -Math.sin(a))
      key.target.position.copy(ball.center)
      key.position
        .copy(ball.center)
        .addScaledVector(dir, 3)
        .addScaledVector(side, -2.3)
        .add(new Vector3(0, 3.6, 0))
      const sc = key.shadow.camera
      const r = ball.radius + 0.25
      sc.left = sc.bottom = -r
      sc.right = sc.top = r
      sc.near = 0.5
      sc.far = 12
      sc.updateProjectionMatrix()
      reach.value.set(ball.center.x, ball.center.z, Math.max(0.55, ball.radius * 1.5))
      rim.target.position.copy(ball.center)
      rim.position
        .copy(ball.center)
        .addScaledVector(dir, -3)
        .addScaledVector(side, 2.6)
        .add(new Vector3(0, 2.4, 0))
      return s
    },
    draw(w, h) {
      // one drawing board for pictures of every size: it only ever grows
      if (w > size[0] || h > size[1]) {
        size = [Math.max(w, size[0]), Math.max(h, size[1])]
        renderer.setSize(...size, false)
      }
      renderer.setViewport(0, 0, w, h)
      renderer.setScissor(0, 0, w, h)
      renderer.setScissorTest(true)
      renderer.render(scene, camera)
      return size[1] - h
    },
  }
}
