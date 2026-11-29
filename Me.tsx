import { useState } from 'react'
import { card, pri, sec, dng, Field, Pill, Badge, Empty, Msg, Notes, FeedbackForm, ST, rub, today, fmtD, freeSlots, notify, go } from './ui'

export default function Me({ db, save, user }: any) {
  const [tab, setTab] = useState('bk'), [rs, setRs] = useState<any>(null), [nd, setNd] = useState(today()), [nt, setNt] = useState(''), [m, setM] = useState('')
  const p = db.prof[user.id] || {}
  const [f, setF] = useState({ name: p.name || user.name || '', phone: p.phone || '', city: p.city || '', avatar: p.avatar || '' })
  const all = db.bookings.filter((x: any) => x.clientId === user.id).sort((a: any, b: any) => (b.date + b.time).localeCompare(a.date + a.time))
  const act = all.filter((x: any) => ['pending', 'confirmed'].includes(x.status)), hist = all.filter((x: any) => !act.includes(x))
  const biz = (id: string) => db.biz.find((b: any) => b.id === id)
  const setSt = (x: any, st: string) => save((d: any) => { const y = d.bookings.find((i: any) => i.id === x.id); y.status = st; const b = d.biz.find((i: any) => i.id === x.bizId); if (b) notify(d, b.owner, `Клиент ${user.name}: запись ${fmtD(x.date)} ${x.time} — ${ST[st].toLowerCase()}`) })
  const rsCtx = (x: any) => { const b = biz(x.bizId); return { b, svc: { min: x.min }, emp: b?.employees.find((e: any) => e.id === x.empId) || null } }
  const slots = rs ? (() => { const c = rsCtx(rs); return freeSlots(db, c.b, c.svc, c.emp, nd, rs.id) })() : []
  const doResched = () => {
    if (!slots.includes(nt)) return setM('Выберите свободное время')
    save((d: any) => { const y = d.bookings.find((i: any) => i.id === rs.id); y.date = nd; y.time = nt; y.status = 'pending'; const b = d.biz.find((i: any) => i.id === rs.bizId); notify(d, b.owner, `Клиент ${user.name} перенёс запись на ${fmtD(nd)} ${nt}`) })
    setRs(null); setNt(''); setM('Готово! Запись перенесена и ожидает подтверждения.')
  }
  const Row = ({ x, c }: any) => <div className={card + ' space-y-2'}>
    <div className="flex justify-between gap-2"><div><a className="font-bold" href={'#/b/' + biz(x.bizId)?.slug}>{biz(x.bizId)?.name}</a><div className="text-sm">{x.svcName}{x.empName ? ' · ' + x.empName : ''}</div><div className="text-sm">{fmtD(x.date)} {x.time} · {rub(x.price)}</div></div><Badge t={ST[x.status]} /></div>
    {c && <div className="flex gap-2"><button className={sec} onClick={() => { setRs(x); setNd(x.date); setNt(''); setM('') }}>Перенести</button><button className={dng} onClick={() => setSt(x, 'cancelled')}>Отменить</button></div>}
  </div>
  const favs = db.biz.filter((b: any) => (db.fav[user.id] || []).includes(b.id))
  const saveProf = () => {
    if (f.name.trim().length < 2) return setM('Введите имя')
    save((d: any) => { d.prof[user.id] = { ...f, name: f.name.trim() }; const u = d.users.find((i: any) => i.id === user.id); if (u) u.name = f.name.trim() }); setM('Сохранено')
  }
  const unread = db.notes.filter((n: any) => n.userId === user.id && !n.read).length
  return <>
    <div className={card + ' flex gap-3 items-center'}>{f.avatar ? <img src={f.avatar} className="w-14 h-14 rounded-full object-cover" /> : <div className="w-14 h-14 rounded-full bg-brand text-white font-black text-xl flex items-center justify-center">{(f.name || '?')[0]}</div>}<div><b>{p.name || user.name}</b><div className="text-sm text-slate-500">{user.email}</div></div></div>
    <div className="flex gap-2 overflow-x-auto">{[['bk', 'Записи'], ['fav', 'Избранное'], ['nt', 'Уведомления' + (unread ? ' (' + unread + ')' : '')], ['set', 'Настройки'], ['fb', 'Обратная связь']].map(([k, l]) => <Pill key={k} on={tab === k} onClick={() => { setTab(k); setM('') }}>{l}</Pill>)}</div>
    {tab === 'bk' && <>
      <Msg t={m} />
      {rs && <div className={card + ' space-y-3'}><b>Перенос записи: {rs.svcName}</b><Field l="Новая дата" type="date" min={today()} value={nd} onChange={(e: any) => { setNd(e.target.value); setNt('') }} />{slots.length ? <div className="flex flex-wrap gap-2">{slots.map((t) => <Pill key={t} on={t === nt} onClick={() => setNt(t)}>{t}</Pill>)}</div> : <p className="text-sm text-slate-500">Нет свободного времени на эту дату.</p>}<div className="flex gap-2"><button className={pri} onClick={doResched}>Перенести</button><button className={sec} onClick={() => setRs(null)}>Закрыть</button></div></div>}
      <h2 className="font-bold">Предстоящие</h2>{act.length ? act.map((x: any) => <Row key={x.id} x={x} c />) : <p className="text-sm text-slate-500">Активных записей нет. <a className="text-brand" href="#/catalog">Выбрать бизнес</a></p>}
      <h2 className="font-bold">История и отменённые</h2>{hist.length ? hist.map((x: any) => <Row key={x.id} x={x} />) : <p className="text-sm text-slate-500">История пуста.</p>}
    </>}
    {tab === 'fav' && (favs.length ? favs.map((b: any) => <a key={b.id} href={'#/b/' + b.slug} className={card + ' block'}>{b.name} <span className="text-xs text-slate-500">{b.city}</span></a>) : <Empty t="Добавляйте бизнесы в избранное на их страницах." />)}
    {tab === 'nt' && <Notes db={db} save={save} user={user} />}
    {tab === 'set' && <div className={card + ' space-y-3'}><Field l="Имя и фамилия" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} /><Field l="Телефон" value={f.phone} onChange={(e: any) => setF({ ...f, phone: e.target.value })} /><Field l="Город" value={f.city} onChange={(e: any) => setF({ ...f, city: e.target.value })} /><Field l="Ссылка на аватар (необязательно)" value={f.avatar} onChange={(e: any) => setF({ ...f, avatar: e.target.value })} /><Msg t={m} /><button className={pri + ' w-full'} onClick={saveProf}>Сохранить</button></div>}
    {tab === 'fb' && <FeedbackForm db={db} save={save} user={user} />}
  </>
}
