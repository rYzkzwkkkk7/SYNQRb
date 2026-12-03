import test from 'node:test'
import assert from 'node:assert/strict'
import { addIsoDays, listShiftDates, monthRange, resolveShiftStatus, shiftStatusSymbol } from './shift-graphs.js'

test('builds an inclusive range across month boundaries', () => {
  assert.deepEqual(listShiftDates('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
})

test('supports leap days and validates calendar dates', () => {
  assert.equal(addIsoDays('2028-02-28', 1), '2028-02-29')
  assert.throws(() => listShiftDates('2026-02-31', '2026-03-02'), /Invalid date/)
})

test('rejects reversed and excessively long periods', () => {
  assert.throws(() => listShiftDates('2026-12-02', '2026-12-01'), /before/)
  assert.throws(() => listShiftDates('2026-01-01', '2027-01-02'), /366 дней/)
})

test('calculates the current month range', () => {
  assert.deepEqual(monthRange('2026-02-14'), { start: '2026-02-01', end: '2026-02-28' })
  assert.deepEqual(monthRange('2028-02-14'), { start: '2028-02-01', end: '2028-02-29' })
})

test('does not assign a status until the owner or administrator marks the employee day', () => {
  const rows = [{ employee_id: 'employee-2', shift_date: '2026-12-07', status: 'paid' }]
  assert.equal(resolveShiftStatus('2026-12-07', rows, 'employee-1'), null)
  assert.equal(resolveShiftStatus('2026-12-06', rows, 'employee-1'), null)
  assert.equal(resolveShiftStatus('2026-12-07', rows, 'employee-2'), 'paid')
})

test('saved status is individual to each employee and date and has the expected symbol', () => {
  const rows = [
    { employee_id: 'employee-1', shift_date: '2026-12-07', status: 'paid' },
    { employee_id: 'employee-1', shift_date: '2026-12-08', status: 'absent' },
  ]
  assert.equal(resolveShiftStatus('2026-12-07', rows, 'employee-1'), 'paid')
  assert.equal(resolveShiftStatus('2026-12-08', rows, 'employee-1'), 'absent')
  assert.equal(shiftStatusSymbol('paid'), '+')
  assert.equal(shiftStatusSymbol('unpaid'), '−')
  assert.equal(shiftStatusSymbol('absent'), 'Н')
  assert.equal(shiftStatusSymbol(null), '')
})
