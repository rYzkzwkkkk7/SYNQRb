import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateBy, aggregateDays, toCsv } from './syncore-analytics.js'

test('aggregates service revenue by stable service identity',()=>{
  const rows=[{serviceKey:'s1',service:'Стрижка',amount:1200},{serviceKey:'s1',service:'Стрижка',amount:800},{serviceKey:'s2',service:'Окрашивание',amount:2500}]
  assert.deepEqual(aggregateBy(rows,'serviceKey','service'),[{key:'s2',label:'Окрашивание',count:1,amount:2500},{key:'s1',label:'Стрижка',count:2,amount:2000}])
})
test('keeps specialists with identical names as separate identities',()=>{
  const rows=[{employeeKey:'e1',employee:'Алексей',amount:1000},{employeeKey:'e2',employee:'Алексей',amount:500}]
  assert.equal(aggregateBy(rows,'employeeKey','employee').length,2)
})
test('aggregates daily completed-service totals in date order',()=>{
  const rows=[{date:'2026-12-03',amount:900},{date:'2026-12-01',amount:500},{date:'2026-12-03',amount:400}]
  assert.deepEqual(aggregateDays(rows),[{date:'2026-12-01',count:1,amount:500},{date:'2026-12-03',count:2,amount:1300}])
})
test('exports semicolon CSV with quoting and formula injection protection',()=>{
  assert.equal(toCsv([['Имя','Комментарий'],['Аня','текст; "важно"'],['=1+1','+cmd']]),'"Имя";"Комментарий"\r\n"Аня";"текст; ""важно"""\r\n"\'=1+1";"\'+cmd"')
})
