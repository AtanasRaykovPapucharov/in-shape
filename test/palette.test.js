import { describe, expect, it } from 'vitest'
import {
  PRESETS,
  ZONES,
  contrast,
  palette,
  resolveZones,
  themeCss,
  toOklch,
  hex,
} from '@/core/palette'

const check = (zone, dark, label) => {
  const p = palette(zone, dark)
  for (const [a, b, min] of [
    ['ink', 'bg', 7],
    ['ink', 'wash', 6],
    ['sub', 'bg', 4.5],
    ['sub', 'wash', 4.5],
    ['on-accent', 'accent', 4.5],
    ['mark', 'wash', 3],
    ['mark', 'bg', 3],
  ])
    expect(
      contrast(p[a], p[b]),
      `${label} ${dark ? 'dark' : 'light'} ${a}/${b}`,
    ).toBeGreaterThanOrEqual(min)
}
describe('colours', () => {
  it('stay readable in every preset, light and dark', () => {
    for (const [name, preset] of Object.entries(PRESETS))
      for (const z of ZONES)
        for (const dark of [false, true]) check(preset[z], dark, `${name}.${z}`)
  })
  it('stay readable for any personal choice', () => {
    for (let h = 0; h <= 360; h += 24)
      for (const s of [0, 1, 2])
        for (const l of [-1, 0, 1])
          for (const a of ['#ffffff', '#000000', '#7f7f7f', '#ffff00', '#0000ff', hex(0.6, 0.2, h)])
            for (const dark of [false, true]) check({ h, s, l, a }, dark, `${h} ${s} ${l} ${a}`)
  })
  it('ignores broken saved colours', () => {
    const z = resolveZones({ preset: 'nope', custom: { home: { h: 9999, a: 'red;}' } } })
    expect(z.home.h).toBe(360)
    expect(z.home.a).toBe(PRESETS.original.home.a)
    expect(themeCss(undefined)).toContain('.w-sleep{')
  })
  it('converts there and back', () => {
    const { L, C, h } = toOklch('#ff7fae')
    expect(hex(L, C, h)).toBe('#ff7fae')
  })
})
