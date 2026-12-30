const pad = (n) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD (never UTC, so midnight is the user's midnight). */
export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const utc = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Whole calendar days from a to b; safe across daylight saving changes. */
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5)

export const addDays = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10)
