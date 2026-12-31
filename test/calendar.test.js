import { describe, expect, it } from 'vitest'
import { calendarFile, firstDate, googleLink } from '@/core/calendar'

const event = {
  date: '2026-12-31',
  time: '23:50',
  days: 40,
  title: 'Във Форма: време за тренировка, сега',
  text: 'Сложи постелката; после отвори днешния ден. '.repeat(3).trim(),
  url: 'https://gamebookhub.com/inshape/',
}

describe('the reminder', () => {
  it('starts today only while there is time and work left', () => {
    const now = new Date(2026, 11, 31, 8, 0)
    expect(firstDate('08:01', { now })).toBe('2026-12-31')
    expect(firstDate('08:00', { now })).toBe('2027-01-01')
    expect(firstDate('19:30', { now, doneToday: true })).toBe('2027-01-01')
  })
  it('writes a calendar file that follows the rules of the format', () => {
    const file = calendarFile(event)
    const lines = file.split('\r\n')
    expect(lines.at(-1)).toBe('')
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    const whole = file.replaceAll('\r\n ', '')
    expect(whole).not.toMatch(/[^\r]\n/)
    expect(whole).toContain('DTSTART:20261231T235000\r\nDTEND:20270101T001000')
    expect(whole).toContain('RRULE:FREQ=DAILY;COUNT=40')
    expect(whole).toContain('SUMMARY:Във Форма: време за тренировка\\, сега')
    expect(whole).toContain('постелката\\; после')
    expect(whole).toMatch(/SEQUENCE:\d+\r/)
  })
  it('fills in the page of Google Calendar', () => {
    const q = new URL(googleLink({ ...event, zone: 'Europe/Sofia' })).searchParams
    expect(q.get('dates')).toBe('20261231T235000/20270101T001000')
    expect(q.get('recur')).toBe('RRULE:FREQ=DAILY;COUNT=40')
    expect(q.get('ctz')).toBe('Europe/Sofia')
    expect(q.get('text')).toBe(event.title)
  })
})
