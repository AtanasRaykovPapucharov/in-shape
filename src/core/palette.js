/**
 * All colours of the interface come from here. A zone (the general pages, home and the four
 * worlds) is described by four numbers; the light and dark palettes are worked out from them, so
 * every choice in the settings keeps readable text.
 *
 *   h  hue of the background, 0 to 360 (OKLCH)
 *   s  how colourful it is, 0 to 2
 *   l  shade, from -1 (deeper) to 1 (lighter)
 *   a  colour of the buttons
 */
export const ZONES = ['app', 'home', 'body', 'spirit', 'mind', 'sleep']

const ORIGINAL = {
  app: { h: 222, s: 0.7, l: 0, a: '#ff6b5e' },
  home: { h: 286, s: 0.45, l: 0.35, a: '#ffc95c' },
  body: { h: 62, s: 0.75, l: -0.35, a: '#ffb04a' },
  spirit: { h: 325, s: 1.25, l: -0.35, a: '#ff7fae' },
  mind: { h: 275, s: 2, l: 0.25, a: '#ffd36e' },
  sleep: { h: 270, s: 1.3, l: 0, a: '#ffd98a' },
}
const NINJA_APP = { h: 275, s: 1.3, l: 0.3, a: '#ff5a45' }

/** One idea carried through all zones, each a little different. */
const family = (h, s, a) =>
  Object.fromEntries(
    ZONES.map((z, i) => [
      z,
      {
        h: (h + [0, 8, -14, 22, -24, 14][i] + 360) % 360,
        s,
        l: [0, 0.2, -0.2, 0, 0.2, -0.1][i],
        a,
      },
    ]),
  )
export const PRESETS = {
  original: ORIGINAL,
  forest: family(152, 1, '#9ad06b'),
  ocean: family(228, 1.3, '#45c4ec'),
  sunset: family(32, 1.2, '#ff8456'),
  lavender: family(302, 1.3, '#bda2ff'),
  cherry: family(8, 1.2, '#ff7896'),
  honey: family(84, 0.9, '#f0b23c'),
  graphite: family(250, 0.12, '#a9b8c9'),
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export function oklch(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}
/** The closest colour a screen can show: the hue stays, the intensity gives way. */
export function hex(L, C, h) {
  let c = C
  let rgb = oklch(L, c, h)
  while (c > 0.001 && rgb.some((v) => v < -0.0005 || v > 1.0005)) rgb = oklch(L, (c *= 0.92), h)
  return `#${rgb
    .map((v) => clamp(v))
    .map((v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
const linear = (color) =>
  [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
export function toOklch(color) {
  const [r, g, b] = linear(color)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    C: Math.hypot(A, B),
    h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360,
  }
}
const luminance = (c) => linear(c).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
export const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** Shifts the lightness of `color` until it reads on `bg`. */
function readable(color, bg, ratio) {
  const { L, C, h } = toOklch(color)
  const step = luminance(bg) > 0.3 ? -0.015 : 0.015
  let l = L
  let out = color
  while (contrast(out, bg) < ratio && l > -0.01 && l < 1.01) out = hex((l += step), C, h)
  return out
}

export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v)

export function palette({ h, s, l, a }, dark) {
  const c = 0.045 * s
  const bg = dark ? hex(0.2 + 0.055 * l, c, h) : hex(0.984 + 0.012 * l, c * 0.2, h)
  const wash = dark ? hex(0.285 + 0.055 * l, c * 1.25, h) : hex(0.945 + 0.018 * l, c * 0.55, h)
  const inkDark = hex(0.27, c * 1.1, h)
  return {
    bg,
    wash,
    line: dark ? hex(0.4 + 0.05 * l, c * 1.4, h) : hex(0.875 + 0.02 * l, c * 0.8, h),
    ink: dark ? hex(0.972, 0.01, h) : inkDark,
    sub: readable(dark ? hex(0.8, c * 0.9, h) : hex(0.49, c * 1.1, h), wash, 4.6),
    accent: a,
    'on-accent':
      contrast(inkDark, a) >= 4.5
        ? inkDark
        : ['#ffffff', '#000000'].sort((p, q) => contrast(q, a) - contrast(p, a))[0],
    // the button colour when it has to be read as text or as a thin line
    mark: readable(a, wash, 3.4),
    // the deep version of the zone, used under photos in both modes
    shade: hex(0.2 + 0.055 * l, c, h),
    // the light in the middle of a star scene
    glow: hex(0.385 + 0.05 * l, Math.min(0.16, c * 2.7), h),
    nav: dark ? hex(0.235 + 0.055 * l, c, h) : '#ffffff',
    tile: hex(0.9, Math.min(0.05, c * 0.9 + 0.008), h),
  }
}

/** The four numbers of every zone after the preset and the personal changes. */
export function resolveZones({ preset, custom } = {}, ninja = false) {
  const base = PRESETS[preset] ?? PRESETS.original
  return Object.fromEntries(
    ZONES.map((z) => {
      const start = z === 'app' && ninja && base === ORIGINAL ? NINJA_APP : base[z]
      const own = custom?.[z] ?? {}
      const num = (k, lo, hi) => (Number.isFinite(own[k]) ? clamp(own[k], lo, hi) : start[k])
      return [
        z,
        {
          h: num('h', 0, 360),
          s: num('s', 0, 2),
          l: num('l', -1, 1),
          a: isHex(own.a) ? own.a : start.a,
        },
      ]
    }),
  )
}

/** The style sheet with all zones for one mode. */
export function themeCss(colors, { dark = false, ninja = false } = {}) {
  const zones = resolveZones(colors, ninja)
  const vars = (p) =>
    Object.entries(p)
      .map(([k, v]) => `--${k}:${v}`)
      .join(';')
  const bars = (p) => `--bar:${p.mark};--bar-bg:${p.bg}`
  const all = Object.fromEntries(ZONES.map((z) => [z, palette(zones[z], dark)]))
  const deep = palette(zones.mind, true)
  return [
    `html{color-scheme:${dark ? 'dark' : 'light'};background:${all.app.bg};${bars(all.app)}}`,
    `body{${vars(all.app)};--deep:${deep.bg};--deep-2:${deep.line};--deep-mark:${deep.mark};--deep-sub:${deep.sub}}`,
    ...ZONES.slice(1).flatMap((z) => [
      `html:has(.main.w-${z},.plain.w-${z}){background:${all[z].bg};${bars(all[z])}}`,
      `.w-${z}{${vars(all[z])}}`,
    ]),
  ].join('\n')
}
