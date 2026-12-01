import { useState } from 'react'
import { sb, run } from './store'
import { card, pri, sec, dng, inp, Field, Area, Pill, Badge, Empty, Msg, PLANS, rub, today, fmtD } from './ui'
import { ImageUpload } from './Upload'

export const live = (p: any) => p.status === 'active' && p.start <= today() && p.end >= today()
export const offer = (p: any) => p.kind === 'percent' ? `Скидка ${p.value}%` : p.kind === 'fixed' ? `Скидка ${rub(p.value)}` : 'Специальное предложение' + (p.value ? ` · ${rub(p.value)}` : '')

export function PromoCard({ p, db, showBiz }: any) {
  const b = db.biz.find((x: any) => x.id === p.bizId), s = b?.services.find((x: any) => x.id === p.svcId)
  return <div className={card + ' space-y-1'}>
    {p.img && <img src={p.img} className="w-full h-28 object-cover rounded-xl" />}
    <div className="flex justify-between gap-2"><b>{p.title}</b><Badge t={offer(p)} /></div>
    {p.desc && <p className="text-sm">{p.desc}</p>}
    <div className="text-xs text-slate-500">{s ? 'Услуга: ' + s.name + ' · ' : ''}Действует {fmtD(p.start)} — {fmtD(p.end)}</div>
    {showBiz && b && <a className="text-sm text-brand" href={'#/b/' + b.slug}>{b.name} · {b.city}</a>}
  </div>
}
export function PromoList({ db, bizId }: any) {
  const l = db.promotions.filter((p: any) => p.bizId === bizId && live(p))
  return l.length ? <div className={card + ' space-y-2'}><h2 className="font-bold">Акции</h2>{l.map((p: any) => <PromoCard key={p.id} p={p} db={db} />)}</div> : null
}

export default function Promo({ db, user }: any) {
  const mine = user?.role === 'BUSINESS' ? db.biz.filter((b: any) => b.owner === user.id) : []
  const [bz, setBz] = useState(''), [m, setM] = useState('')
  const end = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)
  const [f, setF] = useState<any>({ title: '', desc: '', img: '', kind: 'percent', value: '', svc: '', start: today(), end })
  const b = mine.find((x: any) => x.id === bz) || mine[0]
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  const all = db.promotions.filter(live)
  const own = b ? db.promotions.filter((p: any) => p.bizId === b.id) : []
  const cap = b ? (PLANS[b.plan]?.promo ?? 1) + (b.extraPromos || 0) : 0, used = own.filter((p: any) => p.status !== 'disabled' && p.end >= today()).length

  const create = async () => {
    if (!sb) return setM('Акции работают только при подключённой базе.')
    if (f.title.trim().length < 3) return setM('Введите название (от 3 символов)')
    if (used >= cap) return setM(`Лимит тарифа ${b.plan}: ${cap} активных акций. Увеличьте тариф или используйте дополнительный слот.`)
    if (f.end < f.start) return setM('Дата окончания раньше начала')
    const v = +f.value
    if (f.kind === 'percent' && !(v >= 1 && v <= 99)) return setM('Скидка: от 1 до 99%')
    if (f.kind === 'fixed' && !(v > 0)) return setM('Укажите сумму скидки')
    try {
      await run(sb.from('promotions').insert({ business_id: b.id, service_id: f.svc || null, title: f.title.trim(), description: f.desc, image_url: f.img || null, kind: f.kind, value: f.value === '' ? null : v, starts_on: f.start, ends_on: f.end }))
      setF({ ...f, title: '', desc: '', img: '', value: '', svc: '' }); setM('Готово: акция создана')
    } catch (e: any) { setM(e.message) }
  }
  const upd = async (id: string, status: string) => { try { await run(sb!.from('promotions').update({ status }).eq('id', id)) } catch (e: any) { setM(e.message) } }
  const del = async (id: string) => { try { await run(sb!.from('promotions').delete().eq('id', id)) } catch (e: any) { setM(e.message) } }
  const label = (p: any) => p.status === 'disabled' ? 'Отключена администратором' : p.end < today() ? 'Истекла' : p.status === 'paused' ? 'Приостановлена' : p.start > today() ? 'Ещё не началась' : 'Активна'

  return <>
    <h1 className="text-xl font-bold">Акции</h1>
    {user?.role === 'BUSINESS' && (b ? <>
      {mine.length > 1 && <div className="flex gap-2 overflow-x-auto">{mine.map((x: any) => <Pill key={x.id} on={x.id === b.id} onClick={() => setBz(x.id)}>{x.name}</Pill>)}</div>}
      <div className={card + ' space-y-3'}><div className="flex justify-between"><b>Новая акция</b><span className="text-xs text-slate-500">{used} из {cap}</span></div>
        <Field l="Название" value={f.title} onChange={set('title')} /><Area l="Условия" value={f.desc} onChange={set('desc')} />
        <div className="flex gap-2 flex-wrap">{[['percent', 'Скидка %'], ['fixed', 'Скидка ₽'], ['special', 'Спецпредложение']].map(([k, l]) => <Pill key={k} on={f.kind === k} onClick={() => setF({ ...f, kind: k })}>{l}</Pill>)}</div>
        <Field l={f.kind === 'percent' ? 'Размер, %' : f.kind === 'fixed' ? 'Сумма, ₽' : 'Цена, ₽ (необязательно)'} type="number" value={f.value} onChange={set('value')} />
        <label className="block"><span className="text-xs text-slate-500">Услуга (необязательно)</span><select className={inp} value={f.svc} onChange={set('svc')}><option value="">Все услуги</option>{b.services.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <div className="flex gap-2"><Field l="Начало" type="date" value={f.start} onChange={set('start')} /><Field l="Окончание" type="date" value={f.end} onChange={set('end')} /></div>
        <ImageUpload label="Изображение акции" kind="promotion" user={user} bizId={b.id} current={f.img || ''} onDone={(url:string)=>setF((p:any)=>({...p,img:url}))} ratio={16/9} out={1200} />
        <Msg t={m} /><button className={pri + ' w-full'} onClick={create}>Создать акцию</button></div>
      <h2 className="font-bold">Мои акции</h2>
      {own.length === 0 && <Empty t="Акций пока нет." />}
      {own.map((p: any) => <div key={p.id} className="space-y-2"><PromoCard p={p} db={db} /><div className="flex gap-2 items-center flex-wrap"><Badge t={label(p)} />
        {p.status === 'active' && <button className={sec} onClick={() => upd(p.id, 'paused')}>Приостановить</button>}{p.status === 'paused' && <button className={sec} onClick={() => upd(p.id, 'active')}>Возобновить</button>}<button className={dng} onClick={() => del(p.id)}>Удалить</button></div></div>)}
      <h2 className="font-bold">Все акции платформы</h2>
    </> : <Empty t="Создайте бизнес в кабинете, чтобы запускать акции." />)}
    {all.length === 0 ? <Empty t="Активных акций пока нет." /> : all.map((p: any) => <PromoCard key={p.id} p={p} db={db} showBiz />)}
  </>
}
