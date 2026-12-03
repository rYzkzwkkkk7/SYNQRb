import { useEffect, useMemo, useState } from 'react'
import { sb, run } from './store'
import { BrandSelect, DateTimeField, Empty, Msg } from './ui'
import { fromUtcToBusinessTime, todayInZone } from './time.js'
import { pointsForCompletedBooking, loyaltyBalance, canRedeemPoints } from './business-loyalty.js'

const input='w-full rounded-xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] px-3 py-2.5 text-sm text-[var(--sc-text)] outline-none focus:border-[#155EEF]'
const primary='rounded-xl bg-[#155EEF] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50'
const secondary='rounded-xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] px-3 py-2 text-sm font-semibold text-[var(--sc-text)] disabled:opacity-50'
const rub=(v:any)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(Number(v)||0)
const dateLabel=(v:string)=>v?new Date(v+'T12:00:00').toLocaleDateString('ru-RU'):'—'
const offerLabel=(o:any)=>o.kind==='percent'?'Скидка '+o.value+'%':o.kind==='fixed'?'Скидка '+rub(o.value):'Специальное предложение'

export default function SYNCORELoyalty({business,user,bookings,can}:any){
  const [settings,setSettings]=useState<any>({enabled:false,points_per_100_rub:1})
  const [transactions,setTransactions]=useState<any[]>([])
  const [offers,setOffers]=useState<any[]>([])
  const [clientId,setClientId]=useState('')
  const [points,setPoints]=useState('')
  const [kind,setKind]=useState('earn')
  const [reason,setReason]=useState('')
  const [bookingId,setBookingId]=useState('')
  const [offerClient,setOfferClient]=useState('')
  const [offerTitle,setOfferTitle]=useState('')
  const [offerDescription,setOfferDescription]=useState('')
  const [offerKind,setOfferKind]=useState('percent')
  const [offerValue,setOfferValue]=useState('10')
  const [offerStart,setOfferStart]=useState(()=>todayInZone(business.timezone||'Europe/Moscow'))
  const [offerEnd,setOfferEnd]=useState(()=>todayInZone(business.timezone||'Europe/Moscow'))
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const zone=business.timezone||'Europe/Moscow'
  const canManage=can('loyalty.manage')
  const fetchAll=async(query:any)=>{const rows:any[]=[];let offset=0;while(true){const {data,error}=await query.range(offset,offset+999);if(error)throw error;rows.push(...(data||[]));if(!data||data.length<1000)break;offset+=1000;}return rows}
  const load=async()=>{
    if(!sb)return
    const [s,t,o]=await Promise.all([
      sb.from('business_loyalty_settings').select('*').eq('business_id',business.id).maybeSingle(),
      fetchAll(sb.from('business_loyalty_transactions').select('*').eq('business_id',business.id).order('created_at',{ascending:false})),
      fetchAll(sb.from('business_personal_offers').select('*').eq('business_id',business.id).order('created_at',{ascending:false}))
    ])
    if(s.error)throw s.error
    setSettings(s.data||{enabled:false,points_per_100_rub:1})
    setTransactions(t||[]);setOffers(o||[])
  }
  useEffect(()=>{load().catch((e:any)=>setMessage(e.message||'Не удалось загрузить лояльность.'))},[business.id])
  const clients=useMemo(()=>{
    const map=new Map<string,any>()
    bookings.forEach((b:any)=>{
      if(!b.client_id)return
      const old=map.get(b.client_id)||{id:b.client_id,name:b.client_name||'Клиент',phone:b.client_phone||'',lastVisit:'',completed:0}
      if(b.status==='done'){
        const d=fromUtcToBusinessTime(b.starts_at,zone).date
        if(!old.lastVisit||d>old.lastVisit)old.lastVisit=d
        old.completed+=1
      }
      map.set(b.client_id,old)
    })
    return [...map.values()].sort((a:any,b:any)=>a.name.localeCompare(b.name,'ru'))
  },[bookings,zone])
  const clientName=(id:string)=>clients.find((c:any)=>c.id===id)?.name||'Клиент'
  const balances=useMemo(()=>{
    const map=new Map<string,number>()
    transactions.forEach((x:any)=>map.set(x.client_id,(map.get(x.client_id)||0)+Number(x.amount_points||0)))
    return [...map.entries()].map(([id,balance])=>({id,balance,client:clients.find((c:any)=>c.id===id)})).sort((a:any,b:any)=>b.balance-a.balance)
  },[transactions,clients])
  const lapsed=clients.filter((c:any)=>c.lastVisit&&Math.floor((Date.parse(todayInZone(zone)+'T00:00:00Z')-Date.parse(c.lastVisit+'T00:00:00Z'))/86400000)>=30)
  const eligibleBookings=bookings.filter((b:any)=>b.status==='done'&&b.client_id===clientId&&!transactions.some((t:any)=>t.booking_id===b.id&&t.kind==='earn'))
  const saveSettings=async()=>{
    if(!sb||!canManage)return
    const rate=Number(settings.points_per_100_rub)
    if(!Number.isFinite(rate)||rate<0.1||rate>1000)return setMessage('Курс должен быть от 0,1 до 1000 баллов за 100 ₽.')
    setBusy(true);setMessage('')
    try{
      await run(sb.from('business_loyalty_settings').upsert({business_id:business.id,enabled:!!settings.enabled,points_per_100_rub:rate,updated_by:user.id,created_by:user.id},{onConflict:'business_id'}))
      await load();setMessage('Настройки лояльности сохранены.')
    }catch(e:any){setMessage(e.message||'Не удалось сохранить настройки.')}
    finally{setBusy(false)}
  }
  const addPoints=async()=>{
    if(!sb||!canManage)return
    const value=Math.floor(Number(points))
    if(!clientId||!Number.isFinite(value)||value<1)return setMessage('Выберите клиента и укажите целое число баллов больше нуля.')
    const booking=eligibleBookings.find((b:any)=>b.id===bookingId)
    if(bookingId&&!booking)return setMessage('Выберите завершённую запись этого клиента без начисления.')
    const currentBalance=loyaltyBalance(transactions,clientId)
    if(kind==='redeem'&&!canRedeemPoints(currentBalance,value))return setMessage('Недостаточно баллов для списания. Баланс: '+moneyPoints(currentBalance)+'.')
    const amount=kind==='redeem'?-value:value
    setBusy(true);setMessage('')
    try{
      await run(sb.from('business_loyalty_transactions').insert({business_id:business.id,client_id:clientId,amount_points:amount,kind,booking_id:booking?.id||null,reason:reason.trim()||(kind==='earn'?'Бонус за посещение':'Списание баллов'),created_by:user.id}))
      setPoints('');setReason('');setBookingId('');await load();setMessage(kind==='earn'?'Баллы начислены.':'Баллы списаны.')
    }catch(e:any){setMessage(e.code==='23505'?'За эту запись баллы уже начислялись.':e.message||'Не удалось провести операцию.')}
    finally{setBusy(false)}
  }
  const createOffer=async()=>{
    if(!sb||!canManage)return
    const value=Number(offerValue)
    if(!offerClient||offerTitle.trim().length<3)return setMessage('Выберите клиента и укажите название предложения.')
    if(offerEnd<offerStart)return setMessage('Дата окончания раньше начала.')
    if(offerKind==='percent'&&!(value>=1&&value<=99))return setMessage('Скидка должна быть от 1 до 99%.')
    if(offerKind==='fixed'&&!(value>0))return setMessage('Укажите сумму скидки больше нуля.')
    setBusy(true);setMessage('')
    try{
      await run(sb.from('business_personal_offers').insert({business_id:business.id,client_id:offerClient,title:offerTitle.trim(),description:offerDescription.trim()||null,kind:offerKind,value:offerKind==='special'?(value||null):value,starts_on:offerStart,ends_on:offerEnd,created_by:user.id}))
      setOfferTitle('');setOfferDescription('');await load();setMessage('Персональное предложение создано.')
    }catch(e:any){setMessage(e.message||'Не удалось создать предложение.')}
    finally{setBusy(false)}
  }
  const setOfferStatus=async(id:string,status:string)=>{
    if(!sb||!canManage)return
    try{await run(sb.from('business_personal_offers').update({status}).eq('id',id));await load()}catch(e:any){setMessage(e.message||'Не удалось изменить предложение.')}
  }
  const moneyPoints=(n:number)=>new Intl.NumberFormat('ru-RU').format(n)+' баллов'
  return <section className="space-y-4">
    <div><div className="syn-core-eyebrow">LOYALTY</div><h2 className="mt-1 text-2xl font-extrabold">Лояльность клиентов</h2><p className="syn-core-muted mt-1 text-sm">Бонусные баллы и персональные предложения внутри этого бизнеса. Баллы не являются деньгами.</p></div>
    <article className="syn-core-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-3"><h3 className="font-extrabold">Правила начисления</h3><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!settings.enabled} disabled={!canManage} onChange={e=>setSettings((p:any)=>({...p,enabled:e.target.checked}))}/>Включить</label></div>
      <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Баллов за каждые 100 ₽ завершённой услуги</span><input className={input} type="number" min="0.1" max="1000" step="0.1" value={settings.points_per_100_rub??1} disabled={!canManage} onChange={e=>setSettings((p:any)=>({...p,points_per_100_rub:e.target.value}))}/></label>
      <p className="syn-core-muted text-xs">Баллы начисляются вручную после завершения услуги. Это позволяет владельцу проверить факт посещения и не начислять бонусы за отменённые записи.</p>
      <button disabled={busy||!canManage} className={primary} onClick={saveSettings}>Сохранить правила</button>
    </article>
    <article className="syn-core-card p-4 sm:p-5 space-y-3">
      <h3 className="font-extrabold">Начислить или списать баллы</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Клиент</span><BrandSelect className={input} value={clientId} onChange={(e:any)=>{setClientId(e.target.value);setBookingId('')}} options={[{value:'',label:'Выберите клиента'},...clients.map((c:any)=>({value:c.id,label:c.name+(c.phone?' · '+c.phone:'')}))]}/></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Операция</span><BrandSelect className={input} value={kind} onChange={(e:any)=>setKind(e.target.value)} options={[{value:'earn',label:'Начислить'},{value:'redeem',label:'Списать'}]}/></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Баллы</span><input className={input} type="number" min="1" step="1" value={points} onChange={e=>setPoints(e.target.value)}/></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Завершённая запись (необязательно)</span><BrandSelect className={input} value={bookingId} onChange={(e:any)=>{const id=e.target.value;setBookingId(id);const selected=eligibleBookings.find((b:any)=>b.id===id);if(selected&&kind==='earn')setPoints(String(Math.floor(Number(selected.price_rub||0)/100*Number(settings.points_per_100_rub||1))))}} options={[{value:'',label:'Без привязки'},...eligibleBookings.map((b:any)=>({value:b.id,label:dateLabel(fromUtcToBusinessTime(b.starts_at,zone).date)+' · '+(b.svc_name||'Услуга')+' · '+rub(b.price_rub)}))]}/></label>
      </div>
      <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Комментарий</span><input className={input} value={reason} onChange={e=>setReason(e.target.value)} maxLength={240} placeholder="Например, бонус за повторное посещение"/></label>
      <button disabled={busy||!canManage||!settings.enabled} className={primary} onClick={addPoints}>Провести операцию</button>
      <p className="syn-core-muted text-xs">Списание отражает бонусную операцию по договорённости с клиентом. Онлайн-оплата и автоматическое применение баллов при записи пока не подключены.</p>
    </article>
    <article className="syn-core-card p-4 sm:p-5 space-y-3">
      <h3 className="font-extrabold">Клиенты и баланс</h3>
      {balances.length?balances.map((x:any)=><div key={x.id} className="flex flex-wrap justify-between gap-2 border-b border-[var(--sc-border)] py-2 text-sm"><span>{x.client?.name||'Клиент'}<small className="block syn-core-muted">{x.client?.lastVisit?'Последний визит: '+dateLabel(x.client.lastVisit):'Нет завершённых посещений'}</small></span><b className="text-[#12B8A6]">{moneyPoints(x.balance)}</b></div>):<Empty>Операций пока нет. Баланс появится после первого начисления.</Empty>}
    </article>
    <article className="syn-core-card p-4 sm:p-5 space-y-3">
      <h3 className="font-extrabold">Возврат клиентов</h3><p className="syn-core-muted text-sm">Клиенты, у которых не было завершённых посещений 30 дней и более.</p>
      {lapsed.length?lapsed.map((c:any)=><div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sc-border)] py-2 text-sm"><span>{c.name}<small className="block syn-core-muted">Последний визит: {dateLabel(c.lastVisit)}</small></span><button className={secondary} disabled={!canManage} onClick={()=>{setOfferClient(c.id);setOfferTitle('Рады видеть вас снова!');setMessage('Клиент выбран для персонального предложения.')}}>Создать предложение</button></div>):<Empty>Пока нет клиентов, которые не посещали бизнес 30 дней.</Empty>}
    </article>
    <article className="syn-core-card p-4 sm:p-5 space-y-3">
      <h3 className="font-extrabold">Персональное предложение</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Клиент</span><BrandSelect className={input} value={offerClient} onChange={(e:any)=>setOfferClient(e.target.value)} options={[{value:'',label:'Выберите клиента'},...clients.map((c:any)=>({value:c.id,label:c.name}))]}/></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Тип</span><BrandSelect className={input} value={offerKind} onChange={(e:any)=>setOfferKind(e.target.value)} options={[{value:'percent',label:'Скидка %'},{value:'fixed',label:'Скидка ₽'},{value:'special',label:'Спецпредложение'}]}/></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Название</span><input className={input} value={offerTitle} onChange={e=>setOfferTitle(e.target.value)} maxLength={100}/></label>
        <label className="block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">{offerKind==='percent'?'Размер скидки, %':offerKind==='fixed'?'Сумма скидки, ₽':'Значение, ₽ (необязательно)'}</span><input className={input} type="number" min="0" value={offerValue} onChange={e=>setOfferValue(e.target.value)}/></label>
        <label className="block sm:col-span-2"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Описание</span><textarea className={input} rows={2} value={offerDescription} onChange={e=>setOfferDescription(e.target.value)} maxLength={500}/></label>
        <DateTimeField label="Начало" type="date" value={offerStart} min={todayInZone(zone)} onChange={(e:any)=>setOfferStart(e.target.value)}/>
        <DateTimeField label="Окончание" type="date" value={offerEnd} min={offerStart} onChange={(e:any)=>setOfferEnd(e.target.value)}/>
      </div>
      <button disabled={busy||!canManage} className={primary} onClick={createOffer}>Создать персональное предложение</button>
      <Msg t={message}/>
      <h4 className="font-bold pt-2">Предложения бизнеса</h4>
      {offers.length?offers.map((o:any)=><div key={o.id} className="rounded-xl bg-[var(--sc-panel2)] p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><b>{o.title}</b><span className="text-xs syn-core-muted">{o.code}</span></div><p className="syn-core-muted text-xs">{clientName(o.client_id)} · {offerLabel(o)} · {dateLabel(o.starts_on)} — {dateLabel(o.ends_on)}</p><p className="text-xs syn-core-muted">{o.description||''}</p><div className="mt-2 flex gap-2">{o.status==='active'&&<button disabled={!canManage} className={secondary} onClick={()=>setOfferStatus(o.id,'redeemed')}>Отметить использованным</button>}{o.status==='active'&&<button disabled={!canManage} className={secondary} onClick={()=>setOfferStatus(o.id,'paused')}>Приостановить</button>}{o.status==='paused'&&<button disabled={!canManage} className={secondary} onClick={()=>setOfferStatus(o.id,'active')}>Возобновить</button>}</div></div>):<Empty>Персональных предложений пока нет.</Empty>}
    </article>
    <p className="syn-core-muted text-xs">Персональные предложения отображаются в профиле клиента как код для предъявления бизнесу. Автоматическое применение скидки при онлайн-записи пока не выполняется; общие акции и промокоды SYNQR продолжают работать отдельно.</p>
  </section>
}
