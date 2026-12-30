/** localStorage that never throws (private mode, blocked storage, full disk). */
const memory = new Map()

export const storage = {
  get(key) {
    try {
      const v = localStorage.getItem(key)
      return v ? JSON.parse(v) : (memory.get(key) ?? null)
    } catch {
      return memory.get(key) ?? null
    }
  },
  set(key, value) {
    memory.set(key, value)
    try {
      localStorage.setItem(key, JSON.stringify(value))
      return true
    } catch {
      return false
    }
  },
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Keeps the shape of `base`, taking only values of a matching type from `saved`. */
export function mergeState(base, saved) {
  if (!isObj(saved)) return base
  const out = { ...base }
  for (const [k, v] of Object.entries(saved)) {
    if (!(k in base)) {
      // open-ended maps (keyed by day, date or id) start out empty
      if (Object.keys(base).length === 0) out[k] = v
      continue
    }
    const b = base[k]
    if (b === null || v === null) out[k] = v
    else if (isObj(b)) out[k] = mergeState(b, v)
    else if (Array.isArray(b) ? Array.isArray(v) : typeof b === typeof v) out[k] = v
  }
  return out
}
