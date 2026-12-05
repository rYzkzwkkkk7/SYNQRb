import { useEffect, useMemo, useState } from 'react'
import { sb, run } from './store'
import { BrandSelect, DateTimeField, Empty, Pill, Badge, Msg, pri, sec, inp, rub, fmtD, freeSlots } from './ui'
import { todayInZone, wallTimeToUtc, fromUtcToBusinessTime } from './time.js'
import { shiftIsoDate, shiftMonth, calendarDays } from './crm-calendar.js'

const statusName:Record<string,string>={pending:'Ожидает',confirmed:'Подтверждена',done:'Завершена',cancelled:'Отменена',rejected:'Отклонена',noshow:'Не пришёл'}
const shortDays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']

export default function CRM({db,business,user}:any){
  const [view,setView]=useState<'day'|'week'|'month'>('week')
  const [date,setDate]=useState(()=>todayInZone(business.timezone||'Europe/Moscow'))
  const [employee,setEmployee]=useState('')
  const [section,setSection]=useState<'calendar'|'clients'|'waitlist'>('calendar')
  const [notes,setNotes]=useState<any[]>([])
  const [waitlist,setWaitlist]=useState<any[]>([])
  const [selectedClient,setSelectedClient]=useState('')
  const [noteDraft,setNoteDraft]=useState('')
  const [move,setMove]=useState<any>(null)
  const [moveDate,setMoveDate]=useState('')
  const [moveTime,setMoveTime]=useState('')
  const [message,setMessage]=useState('')
  const [loading,setLoading]=useState(false)
  const [repeat,setRepeat]=useState<any>(null)
  const [repeatDate,setRepeatDate]=useState(()=>todayInZone(business.timezone||'Europe/Moscow'))
  const [repeatTime,setRepeatTime]=useState('')
  const [repeatEmployee,setRepeatEmployee]=useState('')
  const [createdBookings,setCreatedBookings]=useState<any[]>([])
  const zone=business.timezone||'Europe/Moscow'
  const bookings=useMemo(()=>{const base=db.bookings.filter((x:any)=>x.bizId===business.id&&!x.busy);return [...base,...createdBookings.filter((x:any)=>!base.some((b:any)=>b.id===x.id))]},[db.bookings,business.id,createdBookings])
  const employees=business.employees.filter((e:any)=>e.active)
  const loadExtras=async()=>{
    if(!sb)return
    const [n,w]=await Promise.all([
      sb.from('business_client_notes').select('*').eq('business_id',business.id).order('updated_at',{ascending:false}),
      sb.from('booking_waitlist').select('*').eq('business_id',business.id).eq('status','waiting').order('created_at',{ascending:true})
    ])
    if(!n.error)setNotes(n.data||[])
    if(!w.error)setWaitlist(w.data||[])
  }
  useEffect(()=>{setDate(todayInZone(zone));loadExtras()},[business.id])
  const clients=useMemo(()=>{
    const map=new Map<string,any>()
    bookings.forEach((b:any)=>{
      if(!b.clientId)return
      const old=map.get(b.clientId)||{id:b.clientId,name:b.clientName||'Клиент',phone:b.clientPhone||db.prof[b.clientId]?.phone||'',items:[]}
      old.items.push(b);if(!old.phone)old.phone=b.clientPhone||db.prof[b.clientId]?.phone||''
      map.set(b.clientId,old)
    })
    return [...map.values()].map((c:any)=>({...c,items:c.items.sort((a:any,b:any)=>(b.date+b.time).localeCompare(a.date+a.time))})).sort((a:any,b:any)=>a.name.localeCompare(b.name,'ru'))
  },[bookings,db.prof])
  const days=useMemo(()=>calendarDays(date,view),[date,view])
  const visible=bookings.filter((b:any)=>days.includes(b.date)&&(!employee||b.empId===employee)).sort((a:any,b:any)=>(a.date+a.time).localeCompare(b.date+b.time))
  const dayBookings=(d:string)=>visible.filter((b:any)=>b.date===d)
  const moveSlots=move?freeSlots({...db,bookings:db.bookings.filter((b:any)=>b.id!==move.id)},business,business.services.find((s:any)=>s.id===move.svcId),business.employees.find((e:any)=>e.id===move.empId)||null,moveDate):[]
  const openMove=(b:any)=>{setMove(b);setMoveDate(b.date);setMoveTime(b.time);setMessage('')}
  const saveMove=async()=>{
    if(!move||!moveSlots.includes(moveTime))return setMessage('Выберите свободное время для переноса.')
    if(!sb)return setMessage('База данных недоступна.')
    setLoading(true);setMessage('')
    try{
      const start=wallTimeToUtc(moveDate,moveTime,zone)
      await run(sb.from('bookings').update({starts_at:start.toISOString(),ends_at:new Date(start.getTime()+Number(move.min||0)*60000).toISOString(),status:'pending'}).eq('id',move.id))
      setMove(null);setMessage('Запись перенесена и ожидает подтверждения.')
    }catch(e:any){setMessage(e.code==='23P01'?'Это время уже занято. Выберите другое.':e.message||'Не удалось перенести запись.')}
    finally{setLoading(false)}
  }
  const selectClient=(id:string)=>{setSelectedClient(id);setNoteDraft(notes.find((n:any)=>n.client_id===id)?.note||'')}
  const saveNote=async()=>{
    if(!sb||!selectedClient)return
    setLoading(true);setMessage('')
    try{
      const value=noteDraft.trim()
      if(value)await run(sb.from('business_client_notes').upsert({business_id:business.id,client_id:selectedClient,note:value,created_by:user.id},{onConflict:'business_id,client_id'}))
      else await run(sb.from('business_client_notes').delete().eq('business_id',business.id).eq('client_id',selectedClient))
      await loadExtras();setMessage('Заметка клиента сохранена.')
    }catch(e:any){setMessage(e.message||'Не удалось сохранить заметку.')}
    finally{setLoading(false)}
  }
  const updateWaitlist=async(id:string,status:string)=>{
    if(!sb)return
    try{await run(sb.from('booking_waitlist').update({status}).eq('id',id));await loadExtras()}catch(e:any){setMessage(e.message||'Не удалось обновить лист ожидания.')}
  }
  const client=clients.find((c:any)=>c.id===selectedClient)
  const repeatService=repeat?business.services.find((s:any)=>s.id===repeat.svcId):null
  const repeatEmployeeRow=repeat?employees.find((e:any)=>e.id===repeatEmployee)||null:null
  const repeatSlots=repeat&&repeatService?freeSlots({...db,bookings},business,repeatService,repeatEmployeeRow,repeatDate):[]
  const openRepeat=(booking:any)=>{setRepeat(booking);setRepeatDate(todayInZone(zone));setRepeatTime('');setRepeatEmployee(employees.some((e:any)=>e.id===booking.empId)?booking.empId:'');setMessage('')}
  const saveRepeat=async()=>{
    if(!repeat||!repeatService)return setMessage('Услуга из исходной записи больше недоступна.')
    if(!repeatTime||!repeatSlots.includes(repeatTime))return setMessage('Выберите свободное время.')
    if(!sb)return setMessage('База данных недоступна.')
    setLoading(true);setMessage('')
    try{
      const startsAt=wallTimeToUtc(repeatDate,repeatTime,zone)
      const {data:bookingId,error}=await sb.rpc('syncore_create_repeat_booking',{p_business_id:business.id,p_source_booking_id:repeat.id,p_employee_id:repeatEmployee||null,p_starts_at:startsAt.toISOString()})
      if(error)throw error
      const {data:row,error:fetchError}=await sb.from('bookings').select('*').eq('id',bookingId).single()
      if(fetchError)throw fetchError
      const local=fromUtcToBusinessTime(row.starts_at,zone)
      setCreatedBookings((prev:any[])=>[...prev,{id:row.id,bizId:row.business_id,svcId:row.service_id,empId:row.employee_id,clientId:row.client_id,date:local.date,time:local.time,status:row.status,svcName:row.svc_name,empName:row.emp_name,clientName:row.client_name,clientPhone:row.client_phone,price:row.price_rub,min:row.duration_min,busy:false}])
      setSelectedClient(row.client_id);setRepeat(null);setRepeatTime('');setMessage('Повторная запись создана и ожидает подтверждения.')
    }catch(e:any){setMessage(e.code==='23P01'?'Это время уже занято. Выберите другое.':e.message||'Не удалось создать повторную запись.')}
    finally{setLoading(false)}
  }
  const nav=(step:number)=>setDate(view==='month'?shiftMonth(date,step):shiftIsoDate(date,step*(view==='week'?7:1)))
  return <div className="synqr-crm space-y-4">
    <div className="flex flex-wrap gap-2">
      {(['calendar','clients','waitlist'] as const).map(x=><Pill key={x} on={section===x} onClick={()=>setSection(x)}>{x==='calendar'?'Календарь':x==='clients'?'Клиенты':'Лист ожидания'}</Pill>)}
    </div>
    {section==='calendar'&&<>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2"><button className={sec} onClick={()=>nav(-1)}>‹</button><button className={sec} onClick={()=>setDate(todayInZone(zone))}>Сегодня</button><button className={sec} onClick={()=>nav(1)}>›</button></div>
        <div className="flex gap-2">{(['day','week','month'] as const).map(x=><Pill key={x} on={view===x} onClick={()=>setView(x)}>{x==='day'?'День':x==='week'?'Неделя':'Месяц'}</Pill>)}</div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2"><b>{view==='month'?new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):fmtD(days[0])+(view==='week'?' — '+fmtD(days[6]):'')}</b><div className="w-full sm:w-56"><BrandSelect className={inp} value={employee} onChange={(e:any)=>setEmployee(e.target.value)} options={[{value:'',label:'Все специалисты'},...employees.map((e:any)=>({value:e.id,label:e.name}))]}/></div></div>
      {view==='month'?<div className="grid grid-cols-7 gap-1">{shortDays.map(d=><div key={d} className="py-2 text-center text-xs font-bold text-slate-500">{d}</div>)}{days.map(d=><button key={d} onClick={()=>{setDate(d);setView('day')}} className={'min-h-16 rounded-xl border p-1 text-left '+(d.slice(0,7)===date.slice(0,7)?'border-sky-100 bg-white':'border-transparent bg-slate-50/60')+(d===date?' ring-2 ring-brand':'')}><span className="text-xs font-bold">{Number(d.slice(8,10))}</span>{dayBookings(d).length>0&&<span className="mt-1 block rounded-md bg-blue-50 px-1 text-[10px] text-blue-700">{dayBookings(d).length} зап.</span>}</button>)}</div>:<div className="space-y-3">{days.map(d=><section key={d} className="rounded-2xl border border-sky-100 bg-white p-3"><button className="mb-2 font-bold text-sm" onClick={()=>{setDate(d);setView('day')}}>{new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})}</button>{dayBookings(d).length?dayBookings(d).map((b:any)=><article key={b.id} className="mb-2 rounded-xl bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2"><b>{b.time} · {b.svcName}</b><Badge t={statusName[b.status]||b.status}/></div><div className="mt-1 text-sm">{b.clientName} · {b.empName||'Без специалиста'}</div><div className="text-xs text-slate-500">{b.clientPhone||db.prof[b.clientId]?.phone||'Телефон не указан'} · {rub(b.price)}</div><button className={sec+' mt-2'} onClick={()=>openMove(b)}>Перенести запись</button></article>):<p className="text-xs text-slate-400">Нет записей</p>}</section>)}</div>}
      {move&&<div className="rounded-2xl border border-brand/30 bg-white p-4 space-y-3"><div className="flex justify-between"><b>Перенос записи</b><button onClick={()=>setMove(null)}>✕</button></div><DateTimeField label="Новая дата" type="date" min={todayInZone(zone)} value={moveDate} onChange={(e:any)=>{setMoveDate(e.target.value);setMoveTime('')}}/><div><span className="mb-1 block text-xs font-semibold">Свободное время</span><div className="flex flex-wrap gap-2">{moveSlots.map((t:string)=><Pill key={t} on={moveTime===t} onClick={()=>setMoveTime(t)}>{t}</Pill>)}</div>{!moveSlots.length&&<p className="text-xs text-slate-500">На эту дату нет свободного времени.</p>}</div><Msg t={message}/><div className="flex gap-2"><button disabled={loading} className={pri} onClick={saveMove}>Сохранить перенос</button><button className={sec} onClick={()=>setMove(null)}>Отмена</button></div></div>}
    </>}
    {section==='clients'&&<div className="space-y-3"><h3 className="font-bold">Клиентская база · {clients.length}</h3>{clients.length?clients.map((c:any)=><button key={c.id} onClick={()=>selectClient(c.id)} className={'w-full rounded-2xl border p-3 text-left '+(selectedClient===c.id?'border-brand bg-blue-50':'border-sky-100 bg-white')}><div className="flex justify-between gap-2"><b>{c.name}</b><span className="text-xs text-slate-500">{c.items.length} записей</span></div><div className="text-xs text-slate-500">{c.phone||'Телефон не указан'} · Последний визит: {fmtD(c.items[0].date)}</div></button>):<Empty t="Клиенты появятся после первых записей."/>}
      {client&&<div className="rounded-2xl border border-sky-100 bg-white p-4 space-y-3"><b>{client.name} · История посещений</b>{client.items.map((b:any)=><div key={b.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2 text-sm"><span>{fmtD(b.date)} · {b.svcName} · {statusName[b.status]||b.status}</span>{b.status==='done'&&<button type="button" className={sec} onClick={()=>openRepeat(b)}>Повторить запись</button>}</div>)}<label className="block"><span className="text-xs font-semibold">Внутренняя заметка о клиенте</span><textarea rows={3} className={inp+' mt-1'} value={noteDraft} maxLength={2000} onChange={e=>setNoteDraft(e.target.value)} placeholder="Предпочтения, важные детали обслуживания…"/></label><button disabled={loading} className={pri} onClick={saveNote}>Сохранить заметку</button><Msg t={message}/></div>}
      {repeat&&<div className="synqr-cab-section-backdrop" onClick={()=>{if(!loading)setRepeat(null)}}><section className="synqr-cab-section-modal" role="dialog" aria-modal="true" aria-labelledby="synqr-repeat-title" onClick={e=>e.stopPropagation()}><header><div><small>SYNQR CRM · REBOOKING</small><h2 id="synqr-repeat-title">Повторная запись</h2></div><button type="button" aria-label="Закрыть окно" disabled={loading} onClick={()=>setRepeat(null)}>✕</button></header><div className="space-y-3 p-4"><p className="text-sm text-slate-500">{repeat.svcName} · {client?.name||repeat.clientName||'Клиент'} · {rub(repeat.price)}</p><DateTimeField label="Новая дата" type="date" min={todayInZone(zone)} value={repeatDate} onChange={(e:any)=>{setRepeatDate(e.target.value);setRepeatTime('')}}/><BrandSelect className={inp} value={repeatEmployee} onChange={(e:any)=>{setRepeatEmployee(e.target.value);setRepeatTime('')}} options={[{value:'',label:'Любой доступный специалист'},...employees.map((e:any)=>({value:e.id,label:e.name}))]}/><div><span className="mb-1 block text-xs font-semibold">Свободное время</span><div className="flex flex-wrap gap-2">{repeatSlots.map((t:string)=><Pill key={t} on={repeatTime===t} onClick={()=>setRepeatTime(t)}>{t}</Pill>)}</div>{!repeatSlots.length&&<p className="text-xs text-slate-500">На эту дату нет свободного времени.</p>}</div><Msg t={message}/><div className="flex flex-wrap gap-2"><button type="button" disabled={loading||!repeatTime} className={pri} onClick={saveRepeat}>{loading?'Создаём…':'Создать запись'}</button><button type="button" disabled={loading} className={sec} onClick={()=>setRepeat(null)}>Отмена</button></div></div></section></div>}
    </div>}
    {section==='waitlist'&&<div className="space-y-3"><h3 className="font-bold">Ожидают свободное время · {waitlist.length}</h3>{waitlist.length?waitlist.map((w:any)=><article key={w.id} className="rounded-2xl border border-sky-100 bg-white p-3"><b>{w.client_name||'Клиент'}</b><p className="text-sm text-slate-500">{business.services.find((s:any)=>s.id===w.service_id)?.name||'Услуга'} · {fmtD(w.requested_date)}</p><p className="text-xs text-slate-500">{business.employees.find((e:any)=>e.id===w.employee_id)?.name||'Любой специалист'}{w.client_phone?' · '+w.client_phone:''}</p><div className="mt-2 flex gap-2"><button className={sec} onClick={()=>updateWaitlist(w.id,'contacted')}>Связались</button><button className={pri} onClick={()=>updateWaitlist(w.id,'booked')}>Записан</button></div></article>):<Empty t="Лист ожидания пока пуст."/>}</div>}
  </div>
}
