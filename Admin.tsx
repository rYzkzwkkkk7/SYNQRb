import { useState } from 'react'
import { card, pri, sec, dng, inp, Field, Area, Pill, Badge, Empty, Msg, BS, ST, FT, FS, PLANS, uid, today, fmtD, notify, logA } from './ui'

export default function Admin({ db, save }: any) {
  const [tab, setTab] = useState('st'), [nc, setNc] = useState(''), [m, setM] = useState(''), [rep, setRep] = useState<any>({})
  const setB = (b: any, st: string, why: string) => save((d: any) => { const x = d.biz.find((i: any) => i.id === b.id); x.status = st; logA(d, `${why}: «${b.name}»`); notify(d, b.owner, `Статус вашей компании «${b.name}»: ${BS[st]}`) })
  const setPlan = (b: any, p: string) => save((d: any) => { const x = d.biz.find((i: any) => i.id === b.id); x.plan = p; x.planStart = today(); x.planLog.unshift({ d: today(), p, by: 'администратор (тест)' }); logA(d, `Тариф ${p} назначен: «${b.name}»`); notify(d, b.owner, `Вам назначен тариф ${p}`) })
  const setFb = (x: any, st: string, reply?: string) => save((d: any) => { const y = d.feedback.find((i: any) => i.id === x.id); y.status = st; if (reply !== undefined) { y.reply = reply; notify(d, y.userId, `Ответ на обращение «${y.topic}»`) } logA(d, `Обращение «${x.topic}»: ${FS[st]}`) })
  const addCat = () => { const n = nc.trim(); if (n.length < 2 || db.cats.includes(n)) return setM('Введите новое название категории'); save((d: any) => { d.cats.push(n); logA(d, `Добавлена категория «${n}»`) }); setNc(''); setM('Готово') }
  const delCat = (c: string) => db.biz.some((b: any) => b.cat === c) ? setM('Категория используется компаниями, удалить нельзя') : save((d: any) => { d.cats = d.cats.filter((x: string) => x !== c); logA(d, `Удалена категория «${c}»`) })
  const pend = db.biz.filter((b: any) => b.status === 'pending').length, newFb = db.feedback.filter((x: any) => x.status === 'new').length
  const tabs = [['st', 'Статистика'], ['mod', 'Модерация' + (pend ? ' (' + pend + ')' : '')], ['usr', 'Пользователи'], ['sub', 'Подписки'], ['fb', 'Обращения' + (newFb ? ' (' + newFb + ')' : '')], ['cat', 'Категории'], ['bk', 'Записи'], ['log', 'Журнал']]
  const biz = (id: string) => db.biz.find((b: any) => b.id === id)?.name
  return <>
    <h1 className="text-xl font-bold">Администрирование</h1>
    <div className="flex gap-2 overflow-x-auto">{tabs.map(([k, l]) => <Pill key={k} on={tab === k} onClick={() => { setTab(k); setM('') }}>{l}</Pill>)}</div>
    {tab === 'st' && <div className="grid grid-cols-2 gap-3">{[['Пользователей', db.users.length], ['Компаний', db.biz.length], ['На проверке', pend], ['Записей', db.bookings.length], ['Отзывов', db.reviews.length], ['Новых обращений', newFb]].map(([l, v]) => <div key={l as string} className={card}><div className="text-2xl font-black text-brand">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>}
    {tab === 'mod' && db.biz.map((b: any) => <div key={b.id} className={card + ' space-y-2'}><div className="flex justify-between"><div><b>{b.name}</b><div className="text-xs text-slate-500">{b.cat} · {b.city} · {b.ownerName || 'владелец не указан'} · {b.phone}</div></div><Badge t={BS[b.status]} /></div>
      {b.desc && <p className="text-sm">{b.desc}</p>}
      <div className="flex gap-2 flex-wrap">
        {['pending', 'rejected', 'draft'].includes(b.status) && <button className={pri} onClick={() => setB(b, 'approved', 'Одобрена')}>Одобрить</button>}
        {b.status === 'pending' && <button className={dng} onClick={() => setB(b, 'rejected', 'Отклонена')}>Отклонить</button>}
        {b.status === 'approved' && <button className={dng} onClick={() => setB(b, 'suspended', 'Заблокирована')}>Заблокировать</button>}
        {b.status === 'suspended' && <button className={sec} onClick={() => setB(b, 'approved', 'Разблокирована')}>Разблокировать</button>}
        <a className={sec} href={'#/b/' + b.slug}>Открыть</a></div></div>)}
    {tab === 'usr' && db.users.map((u: any) => <div key={u.id} className={card + ' text-sm'}><b>{u.name}</b> <Badge t={u.role} /><div className="text-xs text-slate-500">{u.email}{db.biz.filter((b: any) => b.owner === u.id).map((b: any) => ' · ' + b.name).join('')}</div></div>)}
    {tab === 'sub' && <><p className="text-xs text-slate-500">Тестовое назначение тарифа. Платежи не подключены.</p>{db.biz.map((b: any) => <div key={b.id} className={card + ' space-y-2'}><div className="flex justify-between"><b>{b.name}</b><Badge t={b.plan} /></div><select className={inp} value={b.plan} onChange={(e) => setPlan(b, e.target.value)}>{Object.keys(PLANS).map((p) => <option key={p} value={p}>{p} — {PLANS[p].price} ₽/мес</option>)}</select></div>)}</>}
    {tab === 'fb' && (db.feedback.length ? db.feedback.map((x: any) => <div key={x.id} className={card + ' space-y-2 text-sm'}><div className="flex justify-between"><b>{x.topic}</b><Badge t={FS[x.status]} /></div><div className="text-xs text-slate-500">{FT[x.type]} · {x.userName} · {x.date}</div><p>{x.text}</p>{x.reply && <p className="text-brand">Ответ: {x.reply}</p>}
      <Area l="Ответ" value={rep[x.id] ?? ''} onChange={(e: any) => setRep({ ...rep, [x.id]: e.target.value })} />
      <div className="flex gap-2 flex-wrap"><button className={pri} onClick={() => (rep[x.id] || '').trim() ? setFb(x, 'answered', rep[x.id].trim()) : setM('Напишите ответ')}>Ответить</button><button className={sec} onClick={() => setFb(x, 'progress')}>В работу</button><button className={sec} onClick={() => setFb(x, 'closed')}>Закрыть</button></div></div>) : <Empty t="Обращений пока нет." />)}
    {tab === 'cat' && <><div className={card + ' space-y-2'}><Field l="Новая категория" value={nc} onChange={(e: any) => setNc(e.target.value)} /><button className={pri + ' w-full'} onClick={addCat}>Добавить</button></div>{db.cats.map((c: string) => <div key={c} className={card + ' flex justify-between items-center'}>{c}<button className={dng} onClick={() => delCat(c)}>Удалить</button></div>)}</>}
    {tab === 'bk' && (db.bookings.length ? db.bookings.slice().reverse().map((x: any) => <div key={x.id} className={card + ' text-sm'}><b>{biz(x.bizId)}</b> · {x.svcName}<div className="text-xs text-slate-500">{fmtD(x.date)} {x.time} · {x.clientName} · {ST[x.status]}</div></div>) : <Empty t="Записей пока нет." />)}
    {tab === 'log' && (db.log.length ? db.log.map((l: any) => <div key={l.id} className={card + ' text-sm'}>{l.text}<div className="text-xs text-slate-400">{l.date}</div></div>) : <Empty t="Журнал пуст: действия администратора появятся здесь." />)}
    <Msg t={m} />
  </>
}
