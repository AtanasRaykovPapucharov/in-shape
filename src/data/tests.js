/** Self-tests. `dir` is the direction that usually means better fitness; 0 = just observe. */
export const TESTS = [
  { id: 'pulse', dir: -1, max: 120 },
  { id: 'breaths', dir: -1, max: 24 },
  { id: 'balance', dir: 1, max: 60 },
  { id: 'reach', dir: 1, max: 5, scale: 'reachLevels' },
  { id: 'energy', dir: 1, max: 4, scale: 'energyLevels' },
]
