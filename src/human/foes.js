import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  SplineCurve,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { knit } from './surfaces'

/** The five guardians as real things: an armchair, an alarm clock, a phone, a calendar and a shadow. */
const cloth = (color, repeat = 6) => {
  const m = new MeshPhysicalMaterial({
    color,
    roughness: 0.92,
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: color,
    normalMap: knit(),
    normalScale: new Vector2(0.22, 0.22),
  })
  m.normalMap.repeat.set(repeat, repeat)
  return m
}
const metal = (color, roughness = 0.28) =>
  new MeshStandardMaterial({ color, metalness: 1, roughness })
const lacquer = (color) =>
  new MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 })
const plain = (color, roughness = 0.6) => new MeshStandardMaterial({ color, roughness })

function put(group, geo, mat, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, rz)
  m.castShadow = m.receiveShadow = true
  group.add(m)
  return m
}
const soft = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 6, r)

function picture(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Glass eyes that look up from under their brows, or crosses once beaten. */
function face(
  group,
  { at, gap = 0.13, size = 0.052, beaten, mouth = 0.1, ink = '#1b1420', smile = 1, brow = ink },
) {
  const [x, y, z] = at
  const dark = plain(ink, 0.45)
  if (beaten) {
    for (const s of [-1, 1])
      for (const r of [-1, 1])
        put(
          group,
          soft(size * 2.1, size * 0.42, 0.02, 0.009),
          dark,
          [x + s * gap, y, z + 0.012],
          [0, 0, (r * Math.PI) / 4],
        )
  } else {
    const white = new MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.15, clearcoat: 1 })
    for (const s of [-1, 1]) {
      put(group, new SphereGeometry(size, 32, 24), white, [x + s * gap, y, z])
      put(group, new SphereGeometry(size * 0.52, 24, 16), plain('#0d0a10', 0.08), [
        x + s * (gap - size * 0.16),
        y - size * 0.06,
        z + size * 0.62,
      ])
      put(
        group,
        soft(size * 2.3, size * 0.5, 0.034, 0.012),
        plain(brow, 0.7),
        [x + s * gap, y + size * 1.12, z + size * 0.6],
        [0.2, 0, s * 0.36],
      )
    }
  }
  const arc = new TorusGeometry(mouth, 0.011, 10, 28, Math.PI * 0.62)
  put(
    group,
    arc,
    dark,
    [x, y - (smile > 0 ? 0.13 + mouth * 0.4 : 0.13 + mouth * 0.75), z + 0.01],
    [0, 0, smile > 0 ? Math.PI * 1.19 : Math.PI * 0.19],
  )
}

const BUILD = [
  // the armchair
  (g, beaten) => {
    const red = cloth('#a92a50', 9)
    const seat = cloth('#c43e66', 8)
    put(g, soft(0.86, 0.28, 0.72, 0.07), red, [0, 0.24, 0])
    put(g, soft(0.6, 0.18, 0.6, 0.08), seat, [0, 0.43, 0.05])
    for (const s of [-1, 1]) {
      put(g, soft(0.19, 0.42, 0.72, 0.09), red, [s * 0.4, 0.38, 0.02])
      put(
        g,
        new CylinderGeometry(0.105, 0.105, 0.735, 32),
        red,
        [s * 0.4, 0.58, 0.02],
        [Math.PI / 2, 0, 0],
      )
      put(g, new CylinderGeometry(0.028, 0.018, 0.13, 20), plain('#5a3620', 0.4), [
        s * 0.34,
        0.05,
        0.28,
      ])
      put(g, new CylinderGeometry(0.028, 0.018, 0.13, 20), plain('#5a3620', 0.4), [
        s * 0.34,
        0.05,
        -0.28,
      ])
    }
    put(g, soft(0.72, 0.68, 0.24, 0.11), red, [0, 0.7, -0.24], [-0.16, 0, 0])
    put(g, soft(0.58, 0.46, 0.12, 0.06), seat, [0, 0.76, -0.12], [-0.16, 0, 0])
    const f = new Group()
    face(f, { at: [0, 0, 0], beaten, ink: '#4d1226' })
    f.position.set(0, 0.86, -0.045)
    f.rotation.x = -0.16
    g.add(f)
  },
  // the alarm clock
  (g, beaten) => {
    const body = lacquer('#12708c')
    const brass = metal('#e2a93a', 0.22)
    put(g, new CylinderGeometry(0.4, 0.4, 0.2, 64), body, [0, 0.52, 0], [Math.PI / 2, 0, 0])
    put(g, new TorusGeometry(0.385, 0.036, 20, 72), brass, [0, 0.52, 0.1])
    const dial = picture(512, 512, (c, w) => {
      const r = w / 2
      const grd = c.createRadialGradient(r, r, 20, r, r, r)
      grd.addColorStop(0, '#fffdf6')
      grd.addColorStop(1, '#e9e4d6')
      c.fillStyle = grd
      c.fillRect(0, 0, w, w)
      c.translate(r, r)
      c.strokeStyle = '#1d3138'
      for (let i = 0; i < 60; i++) {
        c.lineWidth = i % 5 ? 3 : 9
        c.beginPath()
        c.moveTo(0, -r * 0.93)
        c.lineTo(0, -r * (i % 5 ? 0.88 : 0.8))
        c.stroke()
        c.rotate(Math.PI / 30)
      }
    })
    put(
      g,
      new CylinderGeometry(0.36, 0.36, 0.01, 64),
      [brass, new MeshStandardMaterial({ map: dial, roughness: 0.5 }), brass],
      [0, 0.52, 0.1],
      [Math.PI / 2, Math.PI / 2, 0],
    )
    for (const s of [-1, 1]) {
      put(
        g,
        new SphereGeometry(0.15, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
        brass,
        [s * 0.25, 0.88, 0],
        [0, 0, -s * 0.5],
      )
      put(g, new SphereGeometry(0.03, 20, 14), brass, [s * 0.33, 1.02, 0])
      put(
        g,
        new CylinderGeometry(0.032, 0.022, 0.24, 20),
        brass,
        [s * 0.24, 0.12, 0],
        [0, 0, s * 0.42],
      )
    }
    put(g, new CylinderGeometry(0.012, 0.012, 0.16, 12), brass, [0, 0.98, 0])
    put(g, new SphereGeometry(0.034, 20, 14), brass, [0, 1.07, 0])
    face(g, { at: [0, 0.56, 0.115], gap: 0.12, smile: -1, mouth: 0.09, beaten })
  },
  // the phone
  (g, beaten) => {
    put(g, soft(0.54, 1.06, 0.07, 0.034), metal('#6c60c8', 0.32), [0, 0.56, 0])
    const screen = picture(512, 1024, (c, w, h) => {
      const grd = c.createLinearGradient(0, 0, w, h)
      grd.addColorStop(0, '#6a5cff')
      grd.addColorStop(0.5, '#b15cf0')
      grd.addColorStop(1, '#ff7ab0')
      c.fillStyle = grd
      c.fillRect(0, 0, w, h)
      c.fillStyle = 'rgba(255,255,255,.86)'
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.roundRect(44, 640 + i * 116, w - 88, 92, 26)
        c.fill()
      }
      c.fillStyle = '#7a6cf0'
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.arc(96, 686 + i * 116, 26, 0, 7)
        c.fill()
        c.globalAlpha = 0.4
        c.fillRect(144, 668 + i * 116, 250 - i * 40, 12)
        c.fillRect(144, 694 + i * 116, 170, 12)
        c.globalAlpha = 1
      }
      c.fillStyle = '#0a0812'
      c.beginPath()
      c.roundRect(w / 2 - 70, 26, 140, 36, 18)
      c.fill()
    })
    const glass = new MeshPhysicalMaterial({
      map: screen,
      emissive: '#fff',
      emissiveMap: screen,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      clearcoat: 1,
    })
    put(
      g,
      new BoxGeometry(0.49, 1.01, 0.004),
      [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? glass : plain('#0c0a14', 0.2))),
      [0, 0.56, 0.036],
    )
    face(g, { at: [0, 0.78, 0.045], gap: 0.11, mouth: 0.07, smile: -1, beaten, ink: '#160f38' })
  },
  // the calendar that says tomorrow
  (g, beaten) => {
    const page = picture(512, 512, (c, w) => {
      c.fillStyle = '#fbf9f3'
      c.fillRect(0, 0, w, w)
      c.fillStyle = '#d2432f'
      c.fillRect(0, 0, w, 128)
      c.fillStyle = 'rgba(40,60,70,.16)'
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 7; x++) c.fillRect(42 + x * 63, 164 + y * 66, 46, 46)
    })
    const paper = plain('#efeade', 0.9)
    for (let i = 0; i < 5; i++)
      put(g, soft(0.84 - i * 0.004, 0.84, 0.016, 0.006), paper, [0, 0.5, -0.05 + i * 0.018])
    g.position.y = -0.07
    put(
      g,
      new BoxGeometry(0.82, 0.82, 0.006),
      [0, 1, 2, 3, 4, 5].map((i) =>
        i === 4 ? new MeshStandardMaterial({ map: page, roughness: 0.85 }) : paper,
      ),
      [0, 0.5, 0.036],
    )
    for (let i = -4; i <= 4; i++)
      put(
        g,
        new TorusGeometry(0.036, 0.007, 10, 28),
        metal('#b9bfc6', 0.2),
        [i * 0.085, 0.93, 0],
        [0, Math.PI / 2, 0],
      )
    face(g, { at: [0, 0.5, 0.045], gap: 0.13, mouth: 0.1, smile: -1, beaten })
  },
  // the shadow: a cloth with nobody inside
  (g, beaten) => {
    const line = [
      [0, 1.16],
      [0.13, 1.145],
      [0.24, 1.09],
      [0.32, 0.98],
      [0.355, 0.84],
      [0.365, 0.66],
      [0.385, 0.48],
      [0.42, 0.3],
      [0.47, 0.13],
      [0.51, 0.03],
    ]
    const geo = new LatheGeometry(
      new SplineCurve(line.map(([x, y]) => new Vector2(x, y))).getPoints(48),
      120,
    )
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const a = Math.atan2(z, x)
      const k = Math.max(0, 0.95 - y)
      const f =
        1 +
        k * (0.13 * Math.sin(a * 9 + 0.6) + 0.07 * Math.sin(a * 17 + 2) + 0.05 * Math.sin(a * 5))
      p.setXYZ(i, x * f, y + k * k * 0.06 * Math.sin(a * 9), z * f)
    }
    geo.computeVertexNormals()
    const m = cloth('#2f2a3d', 10)
    m.side = DoubleSide
    put(g, geo, m, [0, 0, 0])
    face(g, {
      at: [0, 0.86, 0.34],
      gap: 0.12,
      size: 0.06,
      mouth: 0.08,
      beaten,
      ink: beaten ? '#cfc6e6' : '#0c0a12',
      brow: '#6d6388',
    })
  },
]

const made = new Map()
/** `n` 1..5; every guardian is built once per mood. */
export function makeFoe(n, beaten) {
  const key = `${n}${beaten}`
  if (!made.has(key)) {
    const g = new Group()
    BUILD[n - 1](g, beaten)
    made.set(key, g)
  }
  return made.get(key)
}
