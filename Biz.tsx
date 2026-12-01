import { useEffect, useState } from 'react'
import { trackView } from './store'
import { PromoList } from './Promo'
import { card, pri, sec, Field, Area, Pill, Logo, QR, Stars, Empty, Msg, rating, rub, go, uid, fmtD, nowStr, freeSlots, WD } from './ui'
import { todayInZone } from './time.js'

export default function Biz({ db, save, user, slug, src }: any) {
  const b = db.biz.find((x: any) => x.slug === slug)
  const [svc, setSvc] = useState<any>(null), [emp, setEmp] = useState(''), [date, setDate] = useState(todayInZone(b?.timezone || 'Europe/Moscow')), [time, setTime] = useState(''), [res, setRes] = useState('')
  const [rv, setRv] = useState({ rating: 5, text: '' }), [rm, setRm] = useState('')
  useEffect(() => { trackView(slug, src === 'qr' ? 'qr' : 'link') }, [slug])
  useEffect(() => { setDate(todayInZone(b?.timezone || 'Europe/Moscow')); setTime('') }, [b?.id, b?.timezone])
  if (!b || (b.status !== 'approved' && b.owner !== user?.id && user?.role !== 'ADMIN')) return <Empty t="Бизнес не найден или ещё не опубликован." />
  const link = location.origin + location.pathname + '#/b/' + b.slug
  const emps = svc ? b.employees.filter((e: any) => e.active && e.svc.includes(svc.id)) : []
  const curEmp = emps.find((e: any) => e.id === emp) || emps[0] || null
  const slots = freeSlots(db, b, svc, curEmp, date)
  const rt = rating(db, b.id), revs = db.reviews.filter((x: any) => x.bizId === b.id).slice().reverse()
  const fav = (db.fav[user?.id] || []).includes(b.id)
  const canReview = user && db.bookings.find((x: any) => x.bizId === b.id && x.clientId === user.id && x.status === 'done' && !db.reviews.some((r: any) => r.bookingId === x.id))
  const toggleFav = () => user ? save((d: any) => { const a = d.fav[user.id] || []; d.fav[user.id] = fav ? a.filter((i: string) => i !== b.id) : [...a, b.id] }) : go('auth')
  const pick = (s: any) => { setSvc(s); setTime(''); setRes(''); setEmp('') }
  const book = () => {
    if (!user) return go('auth')
    if (user.role === 'ADMIN') return setRes('Администратор не может записываться.')
    if (!svc || !slots.includes(time)) return setRes('Выберите услугу, дату и свободное время.')
    save((d: any) => { d.bookings.push({ id: uid(), bizId: b.id, svcId: svc.id, svcName: svc.name, price: svc.price, min: svc.min, empId: curEmp?.id || '', empName: curEmp?.name || '', clientId: user.id, clientName: user.name, date, time, status: 'pending', created: nowStr() }) })
    setRes('Готово! Заявка отправлена, статус смотрите в профиле.'); setSvc(null); setTime('')
  }
  const sendReview = () => {
    if (rv.text.trim().length < 3) return setRm('Напишите отзыв (от 3 символов)')
    save((d: any) => { d.reviews.push({ id: uid(), bizId: b.id, bookingId: canReview.id, clientId: user.id, clientName: user.name, rating: rv.rating, text: rv.text.trim(), date: todayInZone(b.timezone || 'Europe/Moscow') }) })
    setRv({ rating: 5, text: '' }); setRm('Готово! Отзыв опубликован.')
  }
  return <>
    {b.banner && <img src={b.banner} alt={b.name + ' — обложка'} className="w-full max-h-56 object-cover rounded-2xl" />}
    <Logo b={b} big />
    <div className="flex justify-between items-start gap-2"><div><h1 className="text-2xl font-black">{b.name}</h1><p className="text-sm text-slate-500">{b.cat} · {b.city}</p>{rt.n > 0 && <p className="text-sm"><Stars n={rt.avg} /> {rt.avg.toFixed(1)} ({rt.n})</p>}</div><button className={sec} onClick={toggleFav}>{fav ? '★ В избранном' : '☆ В избранное'}</button></div>
    <p className="text-sm">{b.desc}</p>
    <div className={card + ' text-sm space-y-1'}><div>📍 {b.city}{b.addr ? ', ' + b.addr : ''}</div><div>📞 {b.phone}</div><div>🕒 {b.days.map((d: number) => WD[d]).join(', ')}: {b.open}–{b.close} · время бизнеса ({b.timezone || 'Europe/Moscow'}){b.breakS && b.breakE ? ` (перерыв ${b.breakS}–${b.breakE})` : ''}</div></div>
    <div className={card + ' space-y-2'}>
      <h2 className="font-bold">Услуги</h2>
      {b.services.filter((s: any) => s.active).length === 0 && <p className="text-sm text-slate-500">Услуги пока не добавлены.</p>}
      {b.services.filter((s: any) => s.active).map((s: any) => <button key={s.id} onClick={() => pick(s)} className={'w-full flex justify-between text-left p-3 rounded-xl border ' + (svc?.id === s.id ? 'border-brand bg-brand/5' : 'border-slate-200')}><span>{s.name}<span className="block text-xs text-slate-500">{s.min} мин{s.desc ? ' · ' + s.desc : ''}</span></span><b>{rub(s.price)}</b></button>)}
    </div>
    <PromoList db={db} bizId={b.id} />
    {b.employees.some((e: any) => e.active) && <div className={card + ' text-sm'}><b>Специалисты:</b> {b.employees.filter((e: any) => e.active).map((e: any) => e.name).join(', ')}</div>}
    {svc && <div className={card + ' space-y-3'}>
      <h2 className="font-bold">Запись: {svc.name}</h2>
      {emps.length > 0 && <div className="flex gap-2 flex-wrap">{emps.map((e: any) => <Pill key={e.id} on={curEmp?.id === e.id} onClick={() => { setEmp(e.id); setTime('') }}>{e.name}</Pill>)}</div>}
      <Field l="Дата (время бизнеса)" type="date" min={todayInZone(b.timezone || 'Europe/Moscow')} value={date} onChange={(e: any) => { setDate(e.target.value); setTime('') }} />
      {slots.length === 0 ? <p className="text-sm text-slate-500">На эту дату нет свободного времени (выходной, перерыв или всё занято).</p> : <div className="flex flex-wrap gap-2">{slots.map((t) => <Pill key={t} on={t === time} onClick={() => setTime(t)}>{t}</Pill>)}</div>}
      <button className={pri + ' w-full'} onClick={book}>{user ? 'Записаться' : 'Войти и записаться'}</button>
    </div>}
    <Msg t={res} />
    <div className={card + ' space-y-3'}>
      <h2 className="font-bold">Отзывы</h2>
      {revs.length === 0 && <p className="text-sm text-slate-500">Отзывов пока нет. Оставить отзыв можно после завершённой записи.</p>}
      {revs.map((x: any) => <div key={x.id} className="text-sm"><b>{x.clientName}</b> <Stars n={x.rating} /><div className="text-xs text-slate-400">{fmtD(x.date)}</div><p>{x.text}</p></div>)}
      {canReview && <div className="space-y-2 border-t pt-3"><div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <Pill key={n} on={rv.rating === n} onClick={() => setRv({ ...rv, rating: n })}>{n}★</Pill>)}</div><Area l="Ваш отзыв" value={rv.text} onChange={(e: any) => setRv({ ...rv, text: e.target.value })} /><Msg t={rm} /><button className={pri} onClick={sendReview}>Отправить отзыв</button></div>}
    </div>
    <QR link={link} id={'qr-' + b.id} name={'synqr-' + b.slug} />
  </>
}
