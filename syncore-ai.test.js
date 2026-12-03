import test from 'node:test'
import assert from 'node:assert/strict'
import { buildBusinessInsights, answerBusinessQuestion } from './syncore-ai.js'

const business={timezone:'Europe/Moscow',open_time:'09:00',close_time:'18:00',days:[1,2,3,4,5],break_start:'13:00',break_end:'14:00'}
const employees=[{id:'e1',is_active:true,open_time:null,close_time:null},{id:'e2',is_active:true,open_time:null,close_time:null}]
const booking=(id,day,status,client='c1',service='svc1',price=1000)=>({id,business_id:'b1',client_id:client,service_id:service,svc_name:service==='svc1'?'Стрижка':'Укладка',starts_at:day+'T08:00:00.000Z',ends_at:day+'T09:00:00.000Z',duration_min:60,status,price_rub:price})
test('calculates schedule capacity with business days, staff and breaks',()=>{
  const result=buildBusinessInsights({business,employees,bookings:[],start:'2026-12-07',end:'2026-12-07'})
  assert.equal(result.metrics.capacityMinutes,2*8*60)
  assert.equal(result.metrics.utilizationPct,0)
})
test('calculates completed service value, repeat clients and statuses',()=>{
  const bookings=[booking('1','2026-12-07','done','c1','svc1',1000),booking('2','2026-12-07','done','c1','svc1',1000),booking('3','2026-12-08','cancelled','c2')]
  const result=buildBusinessInsights({business,employees,bookings,start:'2026-12-07',end:'2026-12-08'})
  assert.equal(result.metrics.completedCount,2)
  assert.equal(result.metrics.estimatedRevenue,2000)
  assert.equal(result.metrics.repeatClients,1)
  assert.equal(result.metrics.cancellationRate,33)
  assert.equal(result.metrics.repeatRate,100)
})
test('does not present booking value as confirmed cash income',()=>{
  const result=buildBusinessInsights({business,employees,bookings:[booking('1','2026-12-07','done')],finance:[{occurred_on:'2026-12-07',kind:'income',amount:500}],start:'2026-12-07',end:'2026-12-07'})
  assert.equal(result.metrics.estimatedRevenue,1000)
  assert.equal(result.metrics.manualIncome,500)
  const answer=answerBusinessQuestion('Сколько выручки?',result)
  assert.match(answer,/не является подтверждением оплаты/)
})
test('reports invalid ranges and provides a useful answer for no data',()=>{
  assert.match(buildBusinessInsights({business,start:'2026-12-10',end:'2026-12-01'}).error,/период/)
  const result=buildBusinessInsights({business,employees,bookings:[],start:'2026-12-07',end:'2026-12-07'})
  assert.match(answerBusinessQuestion('Как загружено расписание?',result),/Загрузка за период/)
  assert.match(answerBusinessQuestion('Где теряем записи?',result),/Отмены и отклонённые записи/)
})
