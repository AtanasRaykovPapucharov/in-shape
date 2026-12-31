/**
 * A daily reminder that lives in the calendar of the phone, so it rings while the app is closed
 * and nothing has to be sent to a server.
 */
import { addDays, isoDate } from './dates'

export const TRAINING_MIN = 20
const pad = (n) => String(n).padStart(2, '0')

/** The first morning it should ring: today if there is still time and work left, else tomorrow. */
export function firstDate(time, { doneToday = false, now = new Date() } = {}) {
  const today = isoDate(now)
  const late = time <= `${pad(now.getHours())}:${pad(now.getMinutes())}`
  return doneToday || late ? addDays(today, 1) : today
}

/** Start and end as the wall clock shows them, wherever the phone is. */
function span(date, time) {
  const [h, m] = time.split(':').map(Number)
  const end = h * 60 + m + TRAINING_MIN
  const stamp = (d, min) =>
    `${d.replaceAll('-', '')}T${pad(Math.floor(min / 60))}${pad(min % 60)}00`
  return [
    stamp(date, h * 60 + m),
    end < 1440 ? stamp(date, end) : stamp(addDays(date, 1), end - 1440),
  ]
}
const rule = (days) => `RRULE:FREQ=DAILY;COUNT=${days}`

const escaped = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n')
/** A line of a calendar file holds 75 bytes; the rest goes on after a space. */
function fold(line) {
  const size = (s) => new TextEncoder().encode(s).length
  const out = []
  let now = ''
  for (const c of line) {
    if (size(now + c) > 75) {
      out.push(now)
      now = ' '
    }
    now += c
  }
  return [...out, now].join('\r\n')
}

/** The file that Apple Calendar, Outlook, Samsung and the others open. */
export function calendarFile({ date, time, days, title, text, url, now = new Date() }) {
  const [start, end] = span(date, time)
  const made = now.toISOString().replace(/[-:]|\.\d+/g, '')
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Game Book Hub//In Shape//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      // the same name every time: a calendar that knows it moves the reminder instead of adding one
      'UID:40-days@inshape.gamebookhub.com',
      `SEQUENCE:${Math.floor(now.getTime() / 60000) - 29000000}`,
      `DTSTAMP:${made}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      rule(days),
      `SUMMARY:${escaped(title)}`,
      `DESCRIPTION:${escaped(`${text}\n${url}`)}`,
      `URL:${url}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escaped(title)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  )
}

/** The same event, filled in on the page of Google Calendar. */
export function googleLink({ date, time, days, title, text, url, zone }) {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: span(date, time).join('/'),
    recur: rule(days),
    details: `${text}\n${url}`,
  })
  if (zone) query.set('ctz', zone)
  return `https://calendar.google.com/calendar/render?${query}`
}
