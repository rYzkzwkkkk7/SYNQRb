import test from 'node:test'
import assert from 'node:assert/strict'
import { todayInZone, fromUtcToBusinessTime, wallTimeToUtc } from './time.js'

test('converts Moscow business wall time to UTC', () => {
  assert.equal(wallTimeToUtc('2026-12-01', '09:00', 'Europe/Moscow').toISOString(), '2026-12-01T06:00:00.000Z')
})

test('handles Russian timezones with different UTC offsets', () => {
  assert.equal(wallTimeToUtc('2026-12-01', '09:00', 'Asia/Yekaterinburg').toISOString(), '2026-12-01T04:00:00.000Z')
  assert.equal(wallTimeToUtc('2026-12-01', '09:00', 'Asia/Vladivostok').toISOString(), '2026-11-30T23:00:00.000Z')
})

test('handles daylight-saving offsets in Europe/Amsterdam', () => {
  assert.equal(wallTimeToUtc('2026-07-01', '09:00', 'Europe/Amsterdam').toISOString(), '2026-07-01T07:00:00.000Z')
  assert.equal(wallTimeToUtc('2026-01-01', '09:00', 'Europe/Amsterdam').toISOString(), '2026-01-01T08:00:00.000Z')
})

test('rejects a nonexistent local time during the spring DST transition', () => {
  assert.throws(() => wallTimeToUtc('2026-03-29', '02:30', 'Europe/Amsterdam'), /does not exist/)
})

test('round-trips between UTC and business-local time', () => {
  const instant = wallTimeToUtc('2026-12-01', '09:30', 'Asia/Yekaterinburg')
  assert.deepEqual(fromUtcToBusinessTime(instant, 'Asia/Yekaterinburg'), { date: '2026-12-01', time: '09:30' })
})

test('calculates the calendar day in the business timezone', () => {
  assert.equal(todayInZone('Europe/Moscow', new Date('2026-12-01T22:30:00.000Z')), '2026-12-02')
})

test('rejects malformed dates and invalid timezones', () => {
  assert.throws(() => wallTimeToUtc('2026-02-31', '09:00', 'Europe/Moscow'), /does not exist|Invalid/)
  assert.throws(() => wallTimeToUtc('2026-12-01', '09:00', 'Not/A_Timezone'), RangeError)
})

test('unassigned appointments block every employee slot', async () => {
  const { employeeSlotConflicts } = await import('./time.js')
  assert.equal(employeeSlotConflicts(null, 'employee-a'), true)
  assert.equal(employeeSlotConflicts('employee-a', null), true)
  assert.equal(employeeSlotConflicts('employee-a', 'employee-a'), true)
  assert.equal(employeeSlotConflicts('employee-a', 'employee-b'), false)
})

test('intervals use half-open overlap semantics', async () => {
  const { intervalsOverlap } = await import('./time.js')
  assert.equal(intervalsOverlap(9*60, 10*60, 9*60+30, 10*60+30), true)
  assert.equal(intervalsOverlap(9*60, 10*60, 10*60, 11*60), false)
  assert.equal(intervalsOverlap(9*60, 10*60, 8*60, 9*60), false)
})
