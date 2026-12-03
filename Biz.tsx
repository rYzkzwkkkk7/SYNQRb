import { useEffect, useState } from 'react'
import { sb, run, trackView } from './store'
import { PromoList } from './Promo'
import { pri, sec, Field, Area, Pill, QR, Stars, Empty, Msg, rating, rub, go, uid, fmtD, nowStr, freeSlots, WD, BrandSelect } from './ui'
import { todayInZone } from './time.js'

export default function Biz({ db, save, user, slug, src }: any) {
  const b = db.biz.find((x: any) => x.slug === slug)
  const [svc, setSvc] = useState<any>(null), [emp, setEmp] = useState(''), [date, setDate] = useState(todayInZone(b?.timezone || 'Europe/Moscow')), [time, setTime] = useState(''), [res, setRes] = useState('')
  const [rv, setRv] = useState({ rating: 5, text: '' }), [rm, setRm] = useState('')
  const [section, setSection] = useState('services'), [bookingOpen, setBookingOpen] = useState(false)
  const [hideBusy, setHideBusy] = useState(false)
  const [ownerFrozenRemote, setOwnerFrozenRemote] = useState(false), [ownerStatusReady, setOwnerStatusReady] = useState(false)
  const [specialistProfiles, setSpecialistProfiles] = useState<any[]>([])
  useEffect(() => { trackView(slug, src === 'qr' ? 'qr' : 'link') }, [slug])
  useEffect(() => { setDate(todayInZone(b?.timezone || 'Europe/Moscow')); setTime('') }, [b?.id, b?.timezone])
  useEffect(() => { if (!sb || !b?.owner) { setOwnerStatusReady(true); return }; setOwnerStatusReady(false); sb.from('account_public_status').select('is_frozen,frozen_until').eq('user_id', b.owner).maybeSingle().then(({data}: any) => { setOwnerFrozenRemote(!!data?.is_frozen && (!data.frozen_until || new Date(data.frozen_until) > new Date())); setOwnerStatusReady(true) }, () => setOwnerStatusReady(true)) }, [b?.owner])
  useEffect(() => {
    let live = true
    const loadSpecialists = async () => {
      if (!sb || !b?.id) { setSpecialistProfiles([]); return }
      const { data, error } = await sb.rpc('get_public_specialist_profiles', { p_user_id: null, p_business_id: b.id })
      if (!live) return
      setSpecialistProfiles(error ? [] : data || [])
    }
    loadSpecialists()
    return () => { live = false }
  }, [b?.id])
  if (!b || (b.status !== 'approved' && b.owner !== user?.id && user?.role !== 'ADMIN')) return <Empty t="Бизнес не найден или ещё не опубликован." />
  const link = location.origin + location.pathname + '#/b/' + b.slug
  const emps = svc ? b.employees.filter((e: any) => e.active && e.svc.includes(svc.id)) : []
  const curEmp = emps.find((e: any) => e.id === emp) || emps[0] || null
  const slots = freeSlots(db, b, svc, curEmp, date)
  const rt = rating(db, b.id), revs = db.reviews.filter((x: any) => x.bizId === b.id).slice().reverse()
  const fav = (db.fav[user?.id] || []).includes(b.id)
  const hidden = (db.hiddenEntities || []).find((x: any) => x.target_business_id === b.id)
  const ownerProfile = (db.memberProfiles || []).find((x: any) => x.user_id === b.owner)
  const ownerFrozen = ownerFrozenRemote || (!!ownerProfile?.is_frozen && (!ownerProfile.frozen_until || new Date(ownerProfile.frozen_until) > new Date()))
  const bookingPaused = !ownerStatusReady || ownerFrozen
  const toggleHide = async () => {
    if (!user || !sb) return go('auth')
    setHideBusy(true)
    try {
      if (hidden) await run(sb.from('user_hidden_entities').delete().eq('id', hidden.id))
      else await run(sb.from('user_hidden_entities').insert({ owner_id: user.id, target_business_id: b.id }))
      setRes(hidden ? 'Бизнес снова будет отображаться.' : 'Бизнес скрыт. Его предложения NEXUS больше не будут поступать.')
    } catch (e: any) { setRes(e.message || 'Не удалось изменить блокировку.') }
    finally { setHideBusy(false) }
  }

  const canReview = user && db.bookings.find((x: any) => x.bizId === b.id && x.clientId === user.id && x.status === 'done' && !db.reviews.some((r: any) => r.bookingId === x.id))
  const toggleFav = () => user ? save((d: any) => { const a = d.fav[user.id] || []; d.fav[user.id] = fav ? a.filter((i: string) => i !== b.id) : [...a, b.id] }) : go('auth')
  const pick = (s: any) => { setSvc(s); setTime(''); setRes(''); setEmp(''); setBookingOpen(true) }
  const book = () => {
    if (bookingPaused) return setRes(ownerFrozen ? 'Бизнес заморожен. Онлайн-запись временно недоступна.' : 'Проверяем статус бизнеса. Повторите попытку через секунду.')
    if (!user) return go('auth')
    if (user.role === 'ADMIN') return setRes('Администратор не может записываться.')
    if (!svc || !slots.includes(time)) return setRes('Выберите услугу, дату и свободное время.')
    save((d: any) => { d.bookings.push({ id: uid(), bizId: b.id, svcId: svc.id, svcName: svc.name, price: svc.price, min: svc.min, empId: curEmp?.id || '', empName: curEmp?.name || '', clientId: user.id, clientName: user.name, date, time, status: 'pending', created: nowStr() }) })
    setRes('Готово! Заявка отправлена, статус смотрите в профиле.'); setSvc(null); setTime('')
  }

  const joinWaitlist = async () => {
    if (!user) return go('auth')
    if (!sb || !svc) return setRes('Не удалось подключиться к листу ожидания.')
    try {
      await run(sb.from('booking_waitlist').insert({
        business_id: b.id,
        service_id: svc.id,
        employee_id: curEmp?.id || null,
        client_id: user.id,
        requested_date: date
      }))
      setRes('Вы добавлены в лист ожидания. Бизнес сможет связаться с вами, когда появится место.')
    } catch (e: any) {
      setRes(e.code === '23505' ? 'Вы уже ожидаете свободное место на эту дату.' : (e.message || 'Не удалось добавить вас в лист ожидания.'))
    }
  }

  const sendReview = () => {
    if (rv.text.trim().length < 3) return setRm('Напишите отзыв (от 3 символов)')
    save((d: any) => { d.reviews.push({ id: uid(), bizId: b.id, bookingId: canReview.id, clientId: user.id, clientName: user.name, rating: rv.rating, text: rv.text.trim(), date: todayInZone(b.timezone || 'Europe/Moscow') }) })
    setRv({ rating: 5, text: '' }); setRm('Готово! Отзыв опубликован.')
  }
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: b.name + ' · SYNQR', text: b.desc || 'Профиль бизнеса SYNQR', url: link })
      else { await navigator.clipboard.writeText(link); setRes('Ссылка скопирована') }
    } catch {}
  }
  const address = [b.city,b.addr].filter(Boolean).join(', ')
  const gallery = [b.img, ...b.employees.filter((e:any)=>e.active && e.photo).map((e:any)=>e.photo)].filter(Boolean)
  return <div className="synqr-business-public mx-auto w-full max-w-6xl space-y-4 rounded-[30px] p-3 sm:p-5" data-theme={document.documentElement.dataset.synqrTheme || 'dark'}>
    <section className="synqr-business-hero overflow-hidden rounded-[26px] border border-blue-900 bg-[#061633]">
      <div className="synqr-business-cover relative h-44 sm:h-60 bg-gradient-to-br from-[#064BFF] to-[#020B2B]">
        {b.banner && <img src={b.banner} alt={b.name+' — обложка'} className="h-full w-full object-cover"/>}
        <div className="absolute inset-0 bg-gradient-to-t from-[#020B2B] via-[#020B2B]/15 to-transparent"/>
        <div className="absolute bottom-3 left-4 flex items-end gap-3">
          <div className="h-20 w-20 overflow-hidden rounded-2xl border-2 border-cyan-300 bg-[#0A2250] shadow-xl">{b.img ? <img src={b.img} alt="" className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-3xl font-black">{b.name[0]}</div>}</div>
          <div className="pb-1"><div className="text-[10px] font-bold tracking-[.2em] text-cyan-300">SYNQR BUSINESS</div><h1 className="synqr-business-title text-xl sm:text-2xl font-black">{b.name}</h1><div className="synqr-business-subtitle text-xs text-slate-300">{b.cat} · {b.city}</div>{ownerFrozen && <div className="mt-1 inline-flex rounded-full border border-cyan-300/40 bg-blue-950/70 px-3 py-1 text-xs font-bold text-cyan-200">❄ Заморожен</div>}</div>
        </div>
      </div>
      <div className="synqr-business-content space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {rt.n>0 && <span className="text-amber-300">★ <b>{rt.avg.toFixed(1)}</b> <span className="text-slate-400">({rt.n} отзывов)</span></span>}
          <button onClick={toggleFav} className="rounded-full border border-blue-700 bg-blue-900/40 px-3 py-1 text-xs text-cyan-100">{fav ? '★ В избранном' : '☆ В избранное'}</button>
          {user && user.id !== b.owner && <button disabled={hideBusy} onClick={toggleHide} className="rounded-full border border-blue-700 bg-blue-900/40 px-3 py-1 text-xs text-cyan-100">{hideBusy ? 'Сохраняем…' : hidden ? 'Разблокировать бизнес' : 'Заблокировать бизнес'}</button>}
          <span className={'rounded-full px-3 py-1 text-xs font-semibold '+(ownerFrozen?'bg-amber-500/15 text-amber-200':'bg-emerald-500/15 text-emerald-300')}>{ownerFrozen?'❄ Запись приостановлена':'● Принимает записи'}</span>
          {b.verified && <span className="rounded-full bg-blue-500/20 px-3 py-1 text-xs text-cyan-200">✓ Проверен SYNQR</span>}
        </div>
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-200">{b.desc || 'Информация о компании скоро появится.'}</p>
        <div className="grid grid-cols-3 gap-2">
          <a href={b.phone ? 'tel:'+b.phone : '#'} className="rounded-2xl border border-blue-800 bg-[#0B1E42] p-3 text-center text-xs synqr-business-action-label"><span className="block text-xl text-cyan-300">☎</span>Связь</a>
          <a href={address ? 'https://maps.google.com/?q='+encodeURIComponent(address) : '#'} target="_blank" rel="noreferrer" className="rounded-2xl border border-blue-800 bg-[#0B1E42] p-3 text-center text-xs synqr-business-action-label"><span className="block text-xl text-cyan-300">⌖</span>Адрес</a>
          <button onClick={share} className="rounded-2xl border border-blue-800 bg-[#0B1E42] p-3 text-center text-xs synqr-business-action-label"><span className="block text-xl text-cyan-300">↗</span>Поделиться</button>
        </div>
        <button onClick={()=>setBookingOpen(true)} disabled={bookingPaused} className="synqr-business-booking-cta w-full rounded-2xl bg-gradient-to-r from-[#064BFF] to-[#00AEEF] py-4 font-black text-white shadow-[0_12px_30px_-14px_#008BFF] disabled:opacity-40">▦ Записаться</button>
      </div>
    </section>
    <div className="synqr-business-tabs flex gap-2 overflow-x-auto rounded-2xl border border-blue-900 bg-[#061633] p-2">
      {([['services','Услуги'],['team','О команде'],['reviews','Отзывы'],['gallery','Галерея']] as any[]).map(([k,l])=><button key={k} onClick={()=>setSection(k)} className={'shrink-0 rounded-xl px-4 py-2 text-sm font-semibold '+(section===k?'bg-blue-600 text-white':'text-slate-300')}>{l}</button>)}
    </div>
    {section==='services' && <section className="synqr-business-section space-y-3">
      <h2 className="font-bold">Услуги</h2>
      {b.services.filter((s:any)=>s.active).length===0 && <div className="rounded-2xl bg-[#0B1E42] p-4 text-sm text-slate-400">Услуги пока не добавлены.</div>}
      {b.services.filter((s:any)=>s.active).map((s:any)=><button key={s.id} onClick={()=>pick(s)} className={'synqr-business-service-card flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left '+(svc?.id===s.id?'border-cyan-400 bg-blue-900/60':'border-blue-900 bg-[#081A39]')}><span><b>{s.name}</b><span className="mt-1 block text-xs text-slate-400">{s.min} мин{s.desc?' · '+s.desc:''}</span></span><b className="whitespace-nowrap text-cyan-200">{rub(s.price)}</b></button>)}
      <PromoList db={db} bizId={b.id} />
    </section>}
    {section==='team' && <section className="synqr-business-section grid grid-cols-2 gap-3">
      {b.employees.filter((e:any)=>e.active).map((e:any)=>{
        const linkedProfile = specialistProfiles.find((p:any)=>p.employee_id===e.id)
        const content = <>
          <div className="synqr-business-team-avatar">{(linkedProfile?.avatar_url || e.photo) ? <img src={linkedProfile?.avatar_url || e.photo} alt="" /> : <span>{(linkedProfile?.display_name || e.name)?.slice(0,1)?.toUpperCase()}</span>}</div>
          <b>{linkedProfile?.display_name || e.name}</b>
          <div className="text-xs synqr-business-team-role">{linkedProfile ? 'Специалист SYNQR' : 'Специалист команды'}</div>
          {linkedProfile?.syname && <small className="synqr-business-team-syname">@{linkedProfile.syname}</small>}
          {linkedProfile?.services?.length > 0 && <small className="synqr-business-team-services">{linkedProfile.services.map((s:any)=>s.name).filter(Boolean).join(' · ')}</small>}
        </>
        return linkedProfile
          ? <a key={e.id} href={'#/u/'+linkedProfile.syname} className="synqr-business-team-card">{content}<span className="synqr-business-team-open">Профиль специалиста ↗</span></a>
          : <div key={e.id} className="synqr-business-team-card">{content}</div>
      })}
      {!b.employees.some((e:any)=>e.active)&&<p className="text-sm text-slate-400">Информация о команде появится позже.</p>}
    </section>}
    {section==='reviews' && <section className="synqr-business-section space-y-3"><h2 className="font-bold">Отзывы</h2>{revs.length===0&&<p className="text-sm text-slate-400">Отзывов пока нет.</p>}{revs.map((x:any)=><div key={x.id} className="synqr-business-review-card rounded-2xl border border-blue-900 bg-[#081A39] p-4 text-sm"><b>{x.clientName}</b> <Stars n={x.rating}/><div className="text-xs text-slate-500">{fmtD(x.date)}</div><p className="mt-2 text-slate-200">{x.text}</p></div>)}{canReview&&<div className="space-y-2 rounded-2xl border border-blue-900 bg-[#081A39] p-4"><div className="flex gap-1">{[1,2,3,4,5].map(n=><Pill key={n} on={rv.rating===n} onClick={()=>setRv({...rv,rating:n})}>{n}★</Pill>)}</div><Area l="Ваш отзыв" value={rv.text} onChange={(e:any)=>setRv({...rv,text:e.target.value})}/><Msg t={rm}/><button className={pri} onClick={sendReview}>Отправить отзыв</button></div>}</section>}
    {section==='gallery' && <section className="synqr-business-section grid grid-cols-2 gap-2">{gallery.map((src:string,i:number)=><img key={i} src={src} className="aspect-square w-full rounded-2xl object-cover"/>)}{!gallery.length&&<p className="text-sm text-slate-400">Фотографии пока не добавлены.</p>}</section>}
    {bookingOpen && <div className="synqr-booking-modal-backdrop" onClick={()=>setBookingOpen(false)}>
      <section className="synqr-booking-modal" role="dialog" aria-modal="true" aria-labelledby="synqr-booking-title" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR · BOOKING</small><h2 id="synqr-booking-title">Онлайн-запись</h2><p>{b.name}</p></div><button type="button" aria-label="Закрыть окно" onClick={()=>setBookingOpen(false)}>✕</button></header>
        {ownerFrozen && <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm">❄ Бизнес временно не принимает записи.</div>}
        {!svc ? <div className="space-y-2"><h3 className="font-bold">Выберите услугу</h3>{b.services.filter((x:any)=>x.active).map((x:any)=><button key={x.id} onClick={()=>pick(x)} className="synqr-booking-service"><span><b>{x.name}</b><small>{x.min} мин{x.desc?' · '+x.desc:''}</small></span><strong>{rub(x.price)}</strong></button>)}{!b.services.some((x:any)=>x.active)&&<p className="text-sm opacity-70">Услуги пока не добавлены.</p>}</div>
        : <div className="space-y-3">
          <div className="synqr-booking-selected"><b>{svc.name}</b><span>{svc.min} мин · {rub(svc.price)}</span></div>
          {emps.length>0&&<div><label className="mb-2 block text-sm font-semibold">Специалист</label><div className="flex flex-wrap gap-2">{emps.map((e:any)=><Pill key={e.id} on={curEmp?.id===e.id} onClick={()=>{setEmp(e.id);setTime('')}}>{e.name}</Pill>)}</div></div>}
          <Field l="Дата (время бизнеса)" type="date" min={todayInZone(b.timezone||'Europe/Moscow')} value={date} onChange={(e:any)=>{setDate(e.target.value);setTime('')}}/>
          <div>{slots.length===0?<><label className="mb-2 block text-sm font-semibold">Свободное время</label><p className="text-sm opacity-70">На эту дату нет свободного времени.</p>{!bookingPaused && <button type="button" className={sec+' w-full'} onClick={joinWaitlist}>Встать в лист ожидания</button>}</>:<Field l="Свободное время" type="time" value={time} allowedValues={slots} onChange={(e:any)=>setTime(e.target.value)}/>}</div>
          <button disabled={ownerFrozen||!ownerStatusReady} className={pri+' w-full disabled:opacity-40'} onClick={book}>{ownerFrozen?'Запись недоступна':!ownerStatusReady?'Проверка статуса…':user?'Подтвердить запись':'Войти и записаться'}</button>
          <button className={sec+' w-full'} onClick={()=>{setSvc(null);setTime('');setRes('')}}>Выбрать другую услугу</button>
        </div>}
        <Msg t={res}/>
      </section>
    </div>}
    <section className="rounded-[26px] border border-blue-900 bg-[#071832] p-4 text-sm"><div>📍 {address || 'Адрес не указан'}</div><div className="mt-1">☎ {b.phone || 'Телефон не указан'}</div><div className="mt-1">◷ {b.days.map((d:number)=>WD[d]).join(', ')}: {b.open}–{b.close} · {b.timezone||'Europe/Moscow'}</div>{b.breakS&&b.breakE&&<div className="text-xs text-slate-400">Перерыв {b.breakS}–{b.breakE}</div>}</section>
    <QR link={link} id={'qr-'+b.id} name={'synqr-'+b.slug}/>
  </div>
}
