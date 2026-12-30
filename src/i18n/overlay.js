const isObj = (v) => v !== null && typeof v === 'object'

/** Lays `over` on top of `base`; arrays accept a full array or an { index: value } patch. */
export function overlay(base, over) {
  if (!isObj(over) || !isObj(base) || Array.isArray(over)) return over
  const out = Array.isArray(base) ? [...base] : { ...base }
  for (const [k, v] of Object.entries(over)) out[k] = overlay(base[k], v)
  return out
}
