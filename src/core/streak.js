import { addDays, daysBetween } from './dates.js'

export const MAX_SHIELDS = 3
export const SHIELD_EVERY = 5

/**
 * A streak is { count, best, last, shields }: `last` is the latest covered date,
 * `shields` the rest passes in the bag. Each one hides a single missed day.
 */
export function settleStreak(s, today) {
  if (!s.last) return { ...s, used: 0 }
  const missed = daysBetween(s.last, today) - 1
  if (missed <= 0) return { ...s, used: 0 }
  if (s.count > 0 && missed <= s.shields) {
    return { ...s, shields: s.shields - missed, last: addDays(today, -1), used: missed }
  }
  return { ...s, count: 0, used: 0 }
}

/** Marks `today` as an active day. */
export function hitStreak(streak, today) {
  const s = settleStreak(streak, today)
  if (s.last && daysBetween(s.last, today) <= 0 && s.count > 0) return { ...s, earned: false }
  const count = s.count + 1
  const earned = count % SHIELD_EVERY === 0 && s.shields < MAX_SHIELDS
  return {
    count,
    best: Math.max(s.best, count),
    last: today,
    shields: s.shields + (earned ? 1 : 0),
    used: s.used,
    earned,
  }
}
