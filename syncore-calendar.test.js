import test from 'node:test'
import assert from 'node:assert/strict'
import { getCalendarRange, getMonthCalendarCells } from './syncore-calendar.js'

test('returns a single selected day', () => {
  assert.deepEqual(getCalendarRange('2026-12-03','day'),{start:'2026-12-03',end:'2026-12-03'})
})

test('calculates Monday and Sunday based weeks', () => {
  assert.deepEqual(getCalendarRange('2026-12-03','week',1),{start:'2026-11-30',end:'2026-12-06'})
  assert.deepEqual(getCalendarRange('2026-12-03','week',0),{start:'2026-11-29',end:'2026-12-05'})
})

test('uses leap-year month boundaries', () => {
  assert.deepEqual(getCalendarRange('2028-02-14','month'),{start:'2028-02-01',end:'2028-02-29'})
})

test('pads the month grid according to configured week start', () => {
  const monday = getMonthCalendarCells('2026-12-03',1)
  const sunday = getMonthCalendarCells('2026-12-03',0)
  assert.equal(monday[0],null)
  assert.equal(sunday[0],'2026-12-01')
  assert.equal(monday.filter(Boolean).length,31)
})

test('rejects invalid dates, modes and week starts', () => {
  assert.throws(()=>getCalendarRange('2026-02-31','week'),/Invalid date/)
  assert.throws(()=>getCalendarRange('2026-12-03','year'),/Invalid calendar mode/)
  assert.throws(()=>getCalendarRange('2026-12-03','week',7),/Invalid week start/)
})
