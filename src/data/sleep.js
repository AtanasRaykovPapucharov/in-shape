/** Sleep arithmetic. Adults need 7+ hours, so nothing shorter is ever suggested. */
export const CYCLE = 90
export const FALL_ASLEEP = 15
export const SLEEP_LENGTHS = [450, 540] // 5 and 6 cycles

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
export const toTime = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
export const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t ?? '')

/** When to lie down to get `length` minutes of sleep before `wake`. */
export const bedtime = (wake, length) => toTime(toMin(wake) - length - FALL_ASLEEP)

/** The evening, counted back from bedtime (minutes before). */
export const RITUAL = [
  { id: 'coffee', before: 480 },
  { id: 'dinner', before: 180 },
  { id: 'shower', before: 90 },
  { id: 'dim', before: 60 },
  { id: 'phone', before: 45 },
  { id: 'cool', before: 15 },
]
export const RITUAL_GOAL = 4
export const DAY_HABITS = ['light', 'rhythm', 'move', 'nap', 'alcohol', 'bed']
export const AWAKE = ['leave', 'slow', 'board', 'soften']
