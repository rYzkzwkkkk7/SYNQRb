import { useEffect, useMemo, useState } from 'react'
import { sb } from './store'
import { todayInZone } from './time.js'
import { isOfferActive } from './business-loyalty.js'

const rub=(v:any)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(Number(v)||0)
const offerText=(o:any)=>o.kind==='percent'?'Скидка '+o.value+'%':o.kind==='fixed'?'Скидка '+rub(o.value):'Специальное предложение'

export default function BusinessLoyalty({db,user}:any){
  const [transactions,setTransactions]=useState<any[]>([])
  const [offers,setOffers]=useState<any[]>([])
  const fetchAll=async(query:any)=>{const rows:any[]=[];let offset=0;while(true){const {data,error}=await query.range(offset,offset+999);if(error)throw error;rows.push(...(data||[]));if(!data||data.length<1000)break;offset+=1000;}return rows}
  useEffect(()=>{
    if(!sb||!user?.id)return
    let alive=true
    const load=async()=>{
      const [t,o]=await Promise.all([
        fetchAll(sb.from('business_loyalty_transactions').select('id,business_id,amount_points,kind,reason,created_at').eq('client_id',user.id).order('created_at',{ascending:false})),
        fetchAll(sb.from('business_personal_offers').select('id,business_id,title,description,kind,value,code,starts_on,ends_on').eq('client_id',user.id).eq('status','active').order('ends_on',{ascending:true}))
      ])
      if(!alive)return
      setTransactions(t||[])
      setOffers(o||[])
    }
    load().catch(()=>{if(alive){setTransactions([]);setOffers([])}})
    return()=>{alive=false}
  },[user?.id])
  const balances=useMemo(()=>{
    const map=new Map<string,number>()
    transactions.forEach((x:any)=>map.set(x.business_id,(map.get(x.business_id)||0)+Number(x.amount_points||0)))
    return [...map.entries()].map(([businessId,balance])=>({businessId,balance,transactions:transactions.filter((x:any)=>x.business_id===businessId).slice(0,4)}))
  },[transactions])
  if(!balances.length&&!offers.length)return null
  return <section className="synqr-profile-businesses synqr-business-loyalty">
    <div className="synqr-business-heading"><span className="synqr-business-link-icon">✦</span><span><strong>Бонусы и предложения бизнесов</strong><small>Отдельные баллы в каждом бизнесе SYNQR</small></span></div>
    {balances.map((x:any)=>{
      const b=db.biz.find((item:any)=>item.id===x.businessId)
      return <article key={x.businessId} className="synqr-business-card block">
        <div className="flex items-center justify-between gap-3"><div className="synqr-business-info"><strong>{b?.name||'Бизнес SYNQR'}</strong><small>{b?.city||'Баланс бонусов'}</small></div><b className="text-[#12B8A6]">{x.balance.toLocaleString('ru-RU')} баллов</b></div>
        {x.transactions.map((t:any)=><div key={t.id} className="mt-2 flex justify-between gap-2 text-xs"><span>{t.reason||'Операция'}</span><b className={t.amount_points>0?'text-[#12B8A6]':'text-red-400'}>{t.amount_points>0?'+':''}{t.amount_points}</b></div>)}
      </article>
    })}
    {offers.filter((o:any)=>{const b=db.biz.find((item:any)=>item.id===o.business_id);return isOfferActive(o,todayInZone(b?.timezone||'Europe/Moscow'))}).map((o:any)=>{
      const b=db.biz.find((item:any)=>item.id===o.business_id)
      return <article key={o.id} className="synqr-business-card block">
        <div className="flex flex-wrap items-center justify-between gap-2"><strong>{o.title}</strong><span className="text-xs text-[#12B8A6]">{offerText(o)}</span></div>
        <p className="mt-1 text-xs text-slate-400">{b?.name||'Бизнес SYNQR'} · до {new Date(o.ends_on+'T12:00:00').toLocaleDateString('ru-RU')}</p>
        {o.description&&<p className="mt-2 text-sm">{o.description}</p>}
        <div className="mt-2 rounded-xl border border-[#294A7B] bg-[#08172F] px-3 py-2 text-center font-mono tracking-widest">{o.code}</div>
        <p className="mt-1 text-[11px] text-slate-400">Покажите код бизнесу при посещении.</p>
      </article>
    })}
  </section>
}
