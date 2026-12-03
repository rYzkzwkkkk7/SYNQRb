import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarDays, shiftIsoDate, shiftMonth } from './crm-calendar.js'

test('day view returns only the selected business-local date',()=>{
  assert.deepEqual(calendarDays('2026-12-03','day'),['2026-12-03'])
})
test('week view starts Monday and spans seven days',()=>{
  assert.deepEqual(calendarDays('2026-12-03','week'),['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06'])
})
test('month view includes six full calendar weeks',()=>{
  const days=calendarDays('2026-12-03','month')
  assert.equal(days.length,42)
  assert.equal(days[0],'2026-11-30')
  assert.equal(days[41],'2027-01-10')
})
test('month navigation handles variable month lengths and year boundaries',()=>{
  assert.equal(shiftMonth('2026-12-18',1),'2027-01-01')
  assert.equal(shiftMonth('2026-12-18',-1),'2026-11-01')
  assert.equal(shiftMonth('2026-03-31',-1),'2026-02-01')
})
test('date navigation crosses leap day correctly',()=>{
  assert.equal(shiftIsoDate('2028-02-28',1),'2028-02-29')
  assert.equal(shiftIsoDate('2028-02-29',1),'2028-03-01')
})
