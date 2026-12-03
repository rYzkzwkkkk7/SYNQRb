import { addIsoDays, listShiftDates, monthRange } from './shift-graphs.js'

function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Invalid date')
  const date = new Date(value + 'T00:00:00.000Z')
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new RangeError('Invalid date')
  return date
}

export function getCalendarRange(anchor, mode = 'week', weekStartsOn = 1) {
  const date = parseDate(anchor)
  const weekStart = Number(weekStartsOn)
  if (!Number.isInteger(weekStart) || weekStart < 0 || weekStart > 6) throw new RangeError('Invalid week start')
  if (mode === 'day') return { start: anchor, end: anchor }
  if (mode === 'month') return monthRange(anchor)
  if (mode !== 'week') throw new RangeError('Invalid calendar mode')
  const offset = (date.getUTCDay() - weekStart + 7) % 7
  const start = addIsoDays(anchor, -offset)
  return { start, end: addIsoDays(start, 6) }
}

export function getMonthCalendarCells(anchor, weekStartsOn = 1) {
  const { start, end } = monthRange(anchor)
  const weekStart = Number(weekStartsOn)
  if (!Number.isInteger(weekStart) || weekStart < 0 || weekStart > 6) throw new RangeError('Invalid week start')
  const leading = (parseDate(start).getUTCDay() - weekStart + 7) % 7
  return [...Array(leading).fill(null), ...listShiftDates(start, end)]
}
