/** Throwing star with n curved blades and a round hole, drawn in a 100×100 box around 0,0. */
function star(n, { tip = 49, valley = 15, bend = 17, sweep = 0.16, hole = 6.5, from = -90 } = {}) {
  const at = (r, deg) => {
    const a = (deg * Math.PI) / 180
    return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`
  }
  const step = 360 / n
  let d = ''
  for (let i = 0; i < n; i++) {
    const a = from + i * step
    d += `${i ? 'L' : 'M'}${at(tip, a)}Q${at(bend, a + step * sweep)} ${at(valley, a + step / 2)}`
    d += `Q${at(bend, a + step * (1 - sweep))} ${at(tip, a + step)}`
  }
  return `${d}ZM0 ${-hole}A${hole} ${hole} 0 1 0 0 ${hole}A${hole} ${hole} 0 1 0 0 ${-hole}Z`
}

export const FOUR = star(4, { valley: 17, bend: 22 })
export const SIX = star(6, { valley: 20, bend: 25, sweep: 0.2 })
