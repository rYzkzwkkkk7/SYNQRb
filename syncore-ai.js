import { fromUtcToBusinessTime } from './time.js'

const timeMinutes=value=>{
  if(!/^\d{2}:\d{2}$/.test(String(value||'')))return null
  const [h,m]=String(value).split(':').map(Number)
  return h<24&&m<60?h*60+m:null
}
const durationOf=booking=>{
  const stored=Number(booking.duration_min)
  if(Number.isFinite(stored)&&stored>0)return stored
  const start=Date.parse(booking.starts_at),end=Date.parse(booking.ends_at)
  return Number.isFinite(start)&&Number.isFinite(end)&&end>start?(end-start)/60000:0
}
const datesBetween=(start,end)=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<start)return []
  const a=new Date(start+'T12:00:00Z'),b=new Date(end+'T12:00:00Z'),out=[]
  while(a<=b&&out.length<367){out.push(a.toISOString().slice(0,10));a.setUTCDate(a.getUTCDate()+1)}
  return out
}
const dayCapacity=(business,employees,date)=>{
  const day=new Date(date+'T12:00:00Z').getUTCDay()
  const days=Array.isArray(business.days)?business.days:[1,2,3,4,5,6]
  if(!days.includes(day))return 0
  const team=(employees||[]).filter(e=>e.is_active!==false)
  const workers=team.length?team:[null]
  return workers.reduce((sum,employee)=>{
    const employeeOpen=timeMinutes(employee?.open_time),businessOpen=timeMinutes(business.open_time)
    const employeeClose=timeMinutes(employee?.close_time),businessClose=timeMinutes(business.close_time)
    const open=employeeOpen!==null?employeeOpen:businessOpen!==null?businessOpen:540
    const close=employeeClose!==null?employeeClose:businessClose!==null?businessClose:1080
    const end=close<=open?close+1440:close
    let pauseStart=timeMinutes(business.break_start),pauseEnd=timeMinutes(business.break_end),pause=0
    if(pauseStart!==null&&pauseEnd!==null){
      if(pauseStart<open)pauseStart+=1440
      if(pauseEnd<=pauseStart)pauseEnd+=1440
      pause=Math.max(0,Math.min(end,pauseEnd)-Math.max(open,pauseStart))
    }
    return sum+Math.max(0,end-open-pause)
  },0)
}
const safePercent=(part,total)=>total>0?Math.round(part/total*100):null
const dayName=date=>new Intl.DateTimeFormat('ru-RU',{weekday:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'))

export function buildBusinessInsights({business={},bookings=[],services=[],employees=[],finance=[],start,end}){
  if(!start||!end||end<start)return {error:'Проверьте выбранный период.',metrics:{},insights:[]}
  const dates=datesBetween(start,end)
  if(!dates.length||dates.length>366)return {error:'Выберите период от 1 до 366 дней.',metrics:{},insights:[]}
  const timezone=business.timezone||'Europe/Moscow'
  const inRange=(bookings||[]).filter(b=>{
    try{const d=fromUtcToBusinessTime(b.starts_at,timezone).date;return d>=start&&d<=end}catch{return false}
  })
  const completed=inRange.filter(b=>b.status==='done')
  const noShows=inRange.filter(b=>b.status==='noshow'||b.status==='no_show')
  const cancelled=inRange.filter(b=>b.status==='cancelled'||b.status==='rejected')
  const finalCount=completed.length+noShows.length+cancelled.length
  const reserved=inRange.filter(b=>['pending','confirmed','done','noshow','no_show'].includes(b.status))
  const bookedMinutes=reserved.reduce((sum,b)=>sum+durationOf(b),0)
  const capacityMinutes=dates.reduce((sum,date)=>sum+dayCapacity(business,employees,date),0)
  const utilizationPct=safePercent(bookedMinutes,capacityMinutes)
  const estimatedRevenue=completed.reduce((sum,b)=>sum+(Number(b.price_rub)||0),0)
  const clients=new Map()
  completed.forEach(b=>{if(b.client_id)clients.set(b.client_id,(clients.get(b.client_id)||0)+1)})
  const uniqueClients=clients.size
  const repeatClients=[...clients.values()].filter(count=>count>1).length
  const repeatRate=safePercent(repeatClients,uniqueClients)
  const serviceMap=new Map()
  completed.forEach(b=>{
    const key=String(b.service_id||b.svc_name||'unknown')
    const item=serviceMap.get(key)||{id:key,name:b.svc_name||services.find(s=>s.id===b.service_id)?.name||'Услуга',count:0,revenue:0}
    item.count+=1;item.revenue+=Number(b.price_rub)||0;serviceMap.set(key,item)
  })
  const serviceStats=[...serviceMap.values()].sort((a,b)=>b.count-a.count||b.revenue-a.revenue)
  const topService=serviceStats[0]||null
  const topServiceShare=safePercent(topService?.count||0,completed.length)
  const hours=new Map(),weekdays=new Map()
  completed.forEach(b=>{
    try{
      const local=fromUtcToBusinessTime(b.starts_at,timezone)
      const hour=local.time.slice(0,2)+':00'
      hours.set(hour,(hours.get(hour)||0)+1)
      weekdays.set(local.date,(weekdays.get(local.date)||0)+1)
    }catch{}
  })
  const peakHour=[...hours.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]||null
  const peakDate=[...weekdays.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]||null
  const manualIncome=(finance||[]).filter(x=>x.occurred_on>=start&&x.occurred_on<=end&&x.kind==='income').reduce((s,x)=>s+(Number(x.amount)||0),0)
  const manualExpense=(finance||[]).filter(x=>x.occurred_on>=start&&x.occurred_on<=end&&x.kind==='expense').reduce((s,x)=>s+(Number(x.amount)||0),0)
  const metrics={
    totalBookings:inRange.length,completedCount:completed.length,cancelledCount:cancelled.length,noShowCount:noShows.length,
    cancellationRate:safePercent(cancelled.length,finalCount),noShowRate:safePercent(noShows.length,finalCount),
    utilizationPct,bookedMinutes,capacityMinutes,estimatedRevenue,averageTicket:completed.length?Math.round(estimatedRevenue/completed.length):0,
    uniqueClients,repeatClients,repeatRate,topService,topServiceShare,peakHour,peakDay:peakDate?dayName(peakDate[0]):null,
    manualIncome,manualExpense,manualResult:manualIncome-manualExpense
  }
  const insights=[]
  if(!inRange.length){
    insights.push({level:'info',title:'Пока мало данных',body:'За выбранный период нет записей. Выберите более широкий период, чтобы увидеть загрузку, спрос и повторные визиты.'})
  }else{
    if(utilizationPct===null)insights.push({level:'info',title:'Не задан график бизнеса',body:'Для расчёта загрузки укажите рабочие дни и часы бизнеса, а также активных специалистов.'})
    else if(utilizationPct<35)insights.push({level:'warning',title:'Есть свободная мощность',body:'Расписание загружено примерно на '+utilizationPct+'%. Попробуйте продвигать услуги на менее загруженные дни и часы.'})
    else if(utilizationPct>=80)insights.push({level:'success',title:'Высокая загрузка',body:'Загрузка около '+utilizationPct+'%. Проверьте, хватает ли времени команды, и не перегружайте расписание.'})
    if(metrics.cancellationRate!==null&&metrics.cancellationRate>=15)insights.push({level:'warning',title:'Много отмен',body:'Отмены и отклонённые записи составляют '+metrics.cancellationRate+'% завершённых по статусу записей. Проверьте причины отмен и доступность времени.'})
    if(metrics.noShowRate!==null&&metrics.noShowRate>=8)insights.push({level:'warning',title:'Есть риск неявок',body:'Неявки составляют '+metrics.noShowRate+'%. Используйте напоминания и подтверждение записи заранее.'})
    if(uniqueClients>=5&&repeatRate!==null&&repeatRate<25)insights.push({level:'warning',title:'Низкая повторяемость',body:'Повторно вернулись '+repeatClients+' из '+uniqueClients+' клиентов. Попробуйте персональные предложения после завершения услуги.'})
    if(topService&&topServiceShare>=50)insights.push({level:'info',title:'Сильная зависимость от одной услуги',body:'Услуга «'+topService.name+'» даёт '+topServiceShare+'% завершённых посещений. Продумайте дополнительные услуги для диверсификации спроса.'})
    if(peakHour)insights.push({level:'info',title:'Пиковое время',body:'Чаще всего завершённые услуги приходятся на '+peakHour[0]+(peakDate?' · '+dayName(peakDate[0]):'')+'. Учитывайте это при планировании смен.'})
    if(!insights.length)insights.push({level:'success',title:'Критичных сигналов не найдено',body:'По выбранному периоду показатели выглядят ровно. Продолжайте отслеживать загрузку, повторные визиты и отмены.'})
  }
  return {error:null,metrics,insights,serviceStats,period:{start,end},timezone}
}

export function answerBusinessQuestion(question,analysis){
  const q=String(question||'').toLowerCase(),m=analysis?.metrics||{}
  if(!q.trim())return 'Напишите вопрос о загрузке, клиентах, услугах или финансовых показателях.'
  if(/загруз|загруж|свобод|занят|мощност/.test(q)){
    return m.utilizationPct===null||m.utilizationPct===undefined?'Для расчёта загрузки сначала задайте рабочие дни и часы бизнеса.':'Загрузка за период — '+m.utilizationPct+'%. Занято '+Math.round((m.bookedMinutes||0)/60)+' ч из '+Math.round((m.capacityMinutes||0)/60)+' ч доступного времени. '+(m.utilizationPct<50?'Есть запас для привлечения записей в менее загруженные дни.':m.utilizationPct>=80?'Проверьте, не перегружены ли специалисты в пиковые часы.':'Сохраняйте текущий баланс и следите за отменами.')
  }
  if(/отмен|неяв|пропуск|срыв|теряем|потер/.test(q))return 'Отмены и отклонённые записи: '+(m.cancellationRate??'н/д')+'%. Неявки: '+(m.noShowRate??'н/д')+'%. '+((m.noShowRate||0)>=8?'Усильте напоминания и подтверждение записи.':'Сравнивайте причины отмен по дням и услугам.')
  if(/популяр|услуг|спрос/.test(q))return m.topService?'Самая востребованная услуга по завершённым визитам — «'+m.topService.name+'» ('+m.topService.count+' посещений, '+m.topServiceShare+'% всех завершённых). Стоимость этих услуг — '+Math.round(m.topService.revenue).toLocaleString('ru-RU')+' ₽.':'За период пока нет завершённых услуг для сравнения.'
  if(/выруч|доход|финанс|прибыл|расход/.test(q))return 'Стоимость завершённых услуг по ценам записей: '+Math.round(m.estimatedRevenue||0).toLocaleString('ru-RU')+' ₽. Вручную внесённый доход: '+Math.round(m.manualIncome||0).toLocaleString('ru-RU')+' ₽, расходы: '+Math.round(m.manualExpense||0).toLocaleString('ru-RU')+' ₽. Это разные показатели; стоимость услуг не является подтверждением оплаты.'
  if(/клиент|возврат|повтор|лояль/.test(q))return 'Уникальных клиентов с завершёнными посещениями: '+(m.uniqueClients||0)+'. Повторно возвращались: '+(m.repeatClients||0)+' ('+(m.repeatRate??'н/д')+'%). Используйте персональные предложения и напоминания после визита.'
  return 'За период завершено '+(m.completedCount||0)+' услуг, стоимость по ценам записей — '+Math.round(m.estimatedRevenue||0).toLocaleString('ru-RU')+' ₽. Загрузка: '+(m.utilizationPct??'н/д')+'%, отмены: '+(m.cancellationRate??'н/д')+'%, повторные клиенты: '+(m.repeatRate??'н/д')+'%. Уточните, что именно хотите улучшить: загрузку, отмены, спрос или возврат клиентов.'
}
