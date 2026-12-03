import { useMemo, useState } from 'react'
import { DateTimeField } from './ui'
import { todayInZone } from './time.js'
import { answerBusinessQuestion, buildBusinessInsights } from './syncore-ai.js'

const card='syn-core-card p-4 sm:p-5'
const input='w-full rounded-xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] px-3 py-2.5 text-sm text-[var(--sc-text)] outline-none focus:border-[#155EEF]'
const rub=(value:any)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(Number(value)||0)
const levelClass={warning:'border-amber-400/40 bg-amber-500/10',info:'border-[var(--sc-border)] bg-[var(--sc-panel2)]',success:'border-emerald-400/30 bg-emerald-500/10'}

export default function SYNCOREAI({business,bookings,services,employees,finance}:any){
  const zone=business.timezone||'Europe/Moscow'
  const [end,setEnd]=useState(()=>todayInZone(zone))
  const [start,setStart]=useState(()=>todayInZone(zone).slice(0,8)+'01')
  const [question,setQuestion]=useState('')
  const [answer,setAnswer]=useState('')
  const analysis=useMemo(()=>buildBusinessInsights({business,bookings,services,employees,finance,start,end}),[business,bookings,services,employees,finance,start,end])
  const m=analysis.metrics||{}
  const ask=()=>setAnswer(answerBusinessQuestion(question,analysis))
  const quick=(q:string)=>{setQuestion(q);setAnswer(answerBusinessQuestion(q,analysis))}
  const cards=[
    {label:'Загрузка расписания',value:m.utilizationPct===null||m.utilizationPct===undefined?'—':m.utilizationPct+'%',note:'Занятые минуты / доступное время'},
    {label:'Завершённые услуги',value:m.completedCount??0,note:'По статусу записей'},
    {label:'Стоимость услуг',value:rub(m.estimatedRevenue),note:'По ценам завершённых записей, не подтверждение оплаты'},
    {label:'Повторные клиенты',value:m.repeatRate===null||m.repeatRate===undefined?'—':m.repeatRate+'%',note:(m.repeatClients||0)+' из '+(m.uniqueClients||0)+' клиентов'}
  ]
  return <section className="space-y-4">
    <div><div className="syn-core-eyebrow">SYNQR AI</div><h2 className="mt-1 text-2xl font-extrabold">Умный анализ бизнеса</h2><p className="syn-core-muted mt-1 text-sm">Анализирует реальные записи, график команды и ручные финансовые операции. Внешняя AI-модель и отправка данных стороннему провайдеру не используются.</p></div>
    <article className={card}>
      <h3 className="font-extrabold">Период анализа</h3>
      <div className="mt-3 grid sm:grid-cols-2 gap-3"><DateTimeField label="С даты" type="date" value={start} onChange={(e:any)=>setStart(e.target.value)}/><DateTimeField label="По дату" type="date" min={start} value={end} onChange={(e:any)=>setEnd(e.target.value)}/></div>
      {analysis.error&&<p role="alert" className="mt-3 text-sm text-red-400">{analysis.error}</p>}
    </article>
    {!analysis.error&&<>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">{cards.map(x=><article key={x.label} className={card}><div className="text-xl sm:text-2xl font-black text-[#12B8A6] tabular-nums">{x.value}</div><h3 className="mt-2 text-sm font-bold">{x.label}</h3><p className="syn-core-muted mt-1 text-[11px]">{x.note}</p></article>)}</div>
      <article className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-extrabold">Что показывает анализ</h3><span className="syn-core-muted text-xs">{analysis.period.start} — {analysis.period.end}</span></div>
        <div className="mt-3 space-y-3">{analysis.insights.map((x:any,i:number)=><div key={i} className={'rounded-xl border p-3 '+(levelClass[x.level as keyof typeof levelClass]||levelClass.info)}><b className="text-sm">{x.title}</b><p className="mt-1 text-sm syn-core-muted">{x.body}</p></div>)}</div>
      </article>
      <article className={card}>
        <h3 className="font-extrabold">Услуги по спросу</h3>
        {analysis.serviceStats?.length?<div className="mt-3 space-y-3">{analysis.serviceStats.slice(0,5).map((x:any)=><div key={x.id}><div className="flex flex-wrap justify-between gap-2 text-sm"><b>{x.name}</b><span className="syn-core-muted">{x.count} посещ. · {rub(x.revenue)}</span></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--sc-panel2)]"><div className="h-full rounded-full bg-[#12B8A6]" style={{width:Math.max(3,Math.round(x.count/Math.max(1,m.completedCount)*100))+'%'}}/></div></div>)}</div>:<p className="syn-core-muted mt-2 text-sm">Нет завершённых услуг за выбранный период.</p>}
      </article>
      <article className={card}>
        <h3 className="font-extrabold">Спросить SYNQR AI</h3>
        <p className="syn-core-muted mt-1 text-xs">Ответ формируется по данным выбранного периода. Не заменяет бухгалтерский или финансовый учёт.</p>
        <div className="mt-3 flex flex-wrap gap-2">{['Как загружено расписание?','Где теряем записи?','Какая услуга популярнее?','Как вернуть клиентов?','Что с доходами и расходами?'].map(q=><button type="button" key={q} className="rounded-full border border-[var(--sc-border)] bg-[var(--sc-panel2)] px-3 py-2 text-xs font-semibold" onClick={()=>quick(q)}>{q}</button>)}</div>
        <textarea className={input+' mt-3 min-h-20'} value={question} onChange={e=>setQuestion(e.target.value)} maxLength={300} placeholder="Например: как уменьшить отмены?"/>
        <button type="button" className="mt-3 rounded-xl bg-[#155EEF] px-4 py-2.5 text-sm font-bold text-white" onClick={ask}>Получить ответ</button>
        {answer&&<div className="mt-3 rounded-xl border border-[#155EEF]/30 bg-[#155EEF]/10 p-4 text-sm leading-relaxed">{answer}</div>}
      </article>
      <article className={card}><h3 className="font-extrabold">Финансовая сводка</h3><div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm"><div><span className="syn-core-muted block text-xs">Внесённый доход</span><b>{rub(m.manualIncome)}</b></div><div><span className="syn-core-muted block text-xs">Внесённые расходы</span><b>{rub(m.manualExpense)}</b></div><div><span className="syn-core-muted block text-xs">Результат учёта</span><b>{rub(m.manualResult)}</b></div></div><p className="syn-core-muted mt-2 text-xs">Только операции, вручную внесённые в SYNCORE. Банковские данные не подключены.</p></article>
    </>}
  </section>
}
