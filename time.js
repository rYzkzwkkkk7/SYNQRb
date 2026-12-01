const parts = (date, zone, options) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options }).formatToParts(date).map((part) => [part.type, part.value]))

export function todayInZone(zone = 'Europe/Moscow', now = new Date()) {
  try {
    const p = parts(now, zone, { year: 'numeric', month: '2-digit', day: '2-digit' })
    return `${p.year}-${p.month}-${p.day}`
  } catch {
    const d = new Date(now)
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
  }
}

export function fromUtcToBusinessTime(timestamp, zone = 'Europe/Moscow') {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp)
  if (Number.isNaN(date.getTime())) throw new RangeError('Invalid timestamp')
  const d = parts(date, zone, { year: 'numeric', month: '2-digit', day: '2-digit' })
  const t = parts(date, zone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return { date: `${d.year}-${d.month}-${d.day}`, time: `${t.hour}:${t.minute}` }
}

export function wallTimeToUtc(date, time, zone = 'Europe/Moscow') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) throw new RangeError('Invalid local date or time')
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const target = Date.UTC(year, month - 1, day, hour, minute)
  const calendarCheck = new Date(target)
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || calendarCheck.getUTCFullYear() !== year || calendarCheck.getUTCMonth() !== month - 1 || calendarCheck.getUTCDate() !== day) throw new RangeError('Invalid local date or time')
  let guess = target
  for (let i = 0; i < 4; i++) {
    const p = parts(new Date(guess), zone, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    const represented = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute))
    const delta = target - represented
    if (delta === 0) return new Date(guess)
    guess += delta
  }
  const check = parts(new Date(guess), zone, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  if (Number(check.year) !== year || Number(check.month) !== month || Number(check.day) !== day || Number(check.hour) !== hour || Number(check.minute) !== minute) {
    throw new RangeError('This local time does not exist because of a timezone transition')
  }
  return new Date(guess)
}

export function employeeSlotConflicts(requestedEmployeeId, existingEmployeeId) {
  return !requestedEmployeeId || !existingEmployeeId || requestedEmployeeId === existingEmployeeId
}

export function intervalsOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB
}
