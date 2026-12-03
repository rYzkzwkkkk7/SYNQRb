const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function parseIsoDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) throw new RangeError('Invalid date')
  const date = new Date(value + 'T00:00:00.000Z')
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new RangeError('Invalid date')
  return date
}

export function addIsoDays(value, amount = 1) {
  const date = parseIsoDate(value)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export function listShiftDates(start, end, maxDays = 366) {
  const first = parseIsoDate(start)
  const last = parseIsoDate(end)
  if (last < first) throw new RangeError('End date must not be before start date')
  const count = Math.floor((last.getTime() - first.getTime()) / 86400000) + 1
  if (count > maxDays) throw new RangeError('Выберите период не длиннее 366 дней.')
  return Array.from({ length: count }, (_, index) => addIsoDays(start, index))
}

export function monthRange(value) {
  const date = parseIsoDate(value)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + 1
  const start = year + '-' + String(month).padStart(2, '0') + '-01'
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  return { start, end }
}

export function isBusinessWorkday(value, businessDays) {
  const weekday = parseIsoDate(value).getUTCDay()
  return Array.isArray(businessDays) && businessDays.includes(weekday)
}

export function resolveShiftStatus(value, businessDays, rows, employeeId) {
  const saved = (rows || []).find(row => row.employee_id === employeeId && row.shift_date === value)
  if (saved) return saved.status
  return isBusinessWorkday(value, businessDays) ? 'unpaid' : null
}

export function shiftStatusSymbol(status) {
  return ({ paid: '+', unpaid: '−', absent: 'Н' })[status] || ''
}

export function shiftDayParts(value) {
  const date = parseIsoDate(value)
  const day = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: '2-digit' }).format(date)
  const month = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', month: 'short' }).format(date).replace('.', '')
  const weekday = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', weekday: 'short' }).format(date).replace('.', '')
  const long = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(date)
  return { day, month, weekday, long }
}
