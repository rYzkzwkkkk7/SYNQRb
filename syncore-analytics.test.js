import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateBy, aggregateDays, toCsv } from './syncore-analytics.js'

test('aggregates service and specialist revenue by label',()=>{
  const rows=[{service:'Стрижка',employee:'Аня',amount:1200},{service:'Стрижка',employee:'Аня',amount:800},{service:'Окрашивание',employee:'Борис',amount:2500}]
  assert.deepEqual(aggregateBy(rows,'service'),[{label:'Окрашивание',count:1,amount:2500},{label:'Стрижка',count:2,amount:2000}])
  assert.equal(aggregateBy(rows,'employee')[0].label,'Борис')
})
test('aggregates daily completed-service totals in date order',()=>{
  const rows=[{date:'2026-12-03',amount:900},{date:'2026-12-01',amount:500},{date:'2026-12-03',amount:400}]
  assert.deepEqual(aggregateDays(rows),[{date:'2026-12-01',count:1,amount:500},{date:'2026-12-03',count:2,amount:1300}])
})
test('exports semicolon CSV with quoting and formula injection protection',()=>{
  assert.equal(toCsv([['Имя','Комментарий'],['Аня','текст; "важно"'],['=1+1','+cmd']]),'"Имя";"Комментарий"\r\n"Аня";"текст; ""важно"""\r\n"\'=1+1";"\'+cmd"')
})
