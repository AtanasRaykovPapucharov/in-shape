/**
 * What the face does while the body moves: it breathes through the nose, lets go of the smile and
 * frowns a little when it is hard, raises the brows now and then, laughs in the laughing yoga.
 */
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const wave = (t, a, b, c) => (Math.sin(t * a + c) + 0.7 * Math.sin(t * b + c * 2.3)) / 1.7
const chance = (n, seed) => {
  const x = Math.sin(n * 78.233 + seed * 37.719) * 43758.5453
  return x - Math.floor(x)
}
/** Something short that happens about every `beat` seconds, never like a clock. */
function moment(t, beat, long, seed) {
  const n = Math.floor(t / beat)
  if (chance(n, seed) < 0.35) return 0
  const x = (t - n * beat - chance(n, seed + 1) * (beat - long)) / long
  return x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0
}

/** Lids: 1 is shut. People blink every few seconds, sometimes twice in a row. */
export function blink(t) {
  const beat = 3.7
  const n = Math.floor(t / beat)
  const at = (0.2 + 0.55 * chance(n, 1)) * beat
  const one = (from) => {
    // shuts fast, opens slower
    const x = (t - n * beat - from) / (t - n * beat < from ? 0.07 : 0.16)
    return Math.abs(x) < 1 ? 1 - x * x : 0
  }
  return Math.max(one(at), chance(n, 5) > 0.8 ? one(at + 0.32) : 0)
}

/**
 * The face at second `t`: `strain` 0..1 how hard the body works, `breath` 0..1 with the last value
 * `was` `dt` seconds ago, `calm` for closed eyes, `laughing` for the laughing yoga.
 */
export function faceAt(t, { strain = 0, breath = 0, was = breath, dt = 0, calm, laughing }) {
  const flow = dt ? clamp((breath - was) / dt / 0.4, -1, 1) : 0
  if (laughing) {
    const ha = 0.5 + 0.5 * Math.sin(t * 13)
    const swell = 0.42 + 0.14 * wave(t, 0.9, 1.7, 1)
    return { smile: 0.5, laugh: clamp(swell + 0.12 * ha), blow: 0, effort: 0, brows: 0.2, flare: 0 }
  }
  const hard = clamp((strain - 0.35) / 0.55)
  return {
    smile: (calm ? -0.45 : 0.22 * wave(t, 0.23, 0.41, 0)) - 0.75 * hard,
    laugh: 0,
    blow: clamp(-flow) * (calm ? 0.12 : 0.14 + 0.5 * hard),
    effort: hard * (0.62 + 0.2 * wave(t, 0.8, 1.9, 2)),
    brows: calm ? 0 : (1 - hard) * 0.75 * moment(t, 7.3, 0.9, 3),
    flare: clamp(flow) * (0.65 + 0.35 * hard),
  }
}
