import { useState } from 'react'
import { sb, run } from './store'
import { card, pri, sec, dng, inp, Pill, Badge, Empty, Msg, Ico, Verified, Avatar, BS, FT, FS, ST, fmtD } from './ui'
import { live } from './Promo'

const act = async (p: any, ok: string, set: (s: string) => void) => { try { await run(p); set(ok) } catch (e: any) { set(e.message) } }
const PERMS: any[] = [['moderate_business', 'Модерация бизнеса'], ['verify', 'Верификация'], ['block_users', 'Блокировка пользователей'], ['manage_businesses', 'Управление бизнесами'], ['manage_promos', 'Управление акциями'], ['manage_codes', 'Управление промокодами'], ['manage_tariffs', 'Управление тарифами'], ['manage_synqre', 'Управление SYNQRE'], ['view_analytics', 'Просмотр аналитики'], ['manage_content', 'Управление контентом'], ['view_complaints', 'Просмотр жалоб']]
const ROLE: any = { OWNER: 'Владелец', ADMIN: 'Админ', BUSINESS: 'Предприниматель', CLIENT: 'Пользователь' }
const now = () => new Date()

// Опасные действия требуют подтверждения
function Danger({ label, onGo, cls = dng }: any) {
  const [a, setA] = useState(false)
  return a ? <span className="flex gap-2"><button className={pri} onClick={() => { setA(false); onGo() }}>Подтвердить</button><button className={sec} onClick={() => setA(false)}>Отмена</button></span> : <button className={cls} onClick={() => setA(true)}>{label}</button>
}
function ReasonAction({ label, cls = dng, onGo }: any) {
  const [o, setO] = useState(false), [r, setR] = useState('')
  return o ? <div className="w-full space-y-2"><textarea className={inp} rows={2} placeholder="Причина (обязательно)" value={r} onChange={(e) => setR(e.target.value)} /><div className="flex gap-2"><button className={pri} onClick={() => { if (!r.trim()) return; setO(false); onGo(r.trim()); setR('') }}>Подтвердить</button><button className={sec} onClick={() => setO(false)}>Отмена</button></div></div> : <button className={cls} onClick={() => setO(true)}>{label}</button>
}
const Switch = ({ on, onClick }: any) => <button role="switch" aria-checked={on} onClick={onClick} className={'w-12 h-7 rounded-full transition relative ' + (on ? 'bg-brand' : 'bg-slate-300')}><span className={'absolute top-0.5 w-6 h-6 rounded-full bg-white transition-all ' + (on ? 'left-[22px]' : 'left-0.5')} /></button>
const Search = ({ v, on, ph }: any) => <label className="flex items-center gap-2 rounded-full bg-white/80 border border-sky-200 px-4 py-2.5 text-slate-400"><Ico n="search" s={18} /><input className="flex-1 min-w-0 bg-transparent outline-none text-sm text-ink" placeholder={ph} value={v} onChange={(e) => on(e.target.value)} /></label>
const biz = (db: any, id: string) => db.biz.find((b: any) => b.id === id)

export function Overview({ db, can }: any) {
  const c = (a: any[], f: (x: any) => boolean) => a.filter(f).length
  const S: any[] = [['Бизнесов', db.biz.length], ['Опубликовано', c(db.biz, (b) => b.status === 'approved')], ['На модерации', c(db.biz, (b) => b.status === 'pending')], ['С галочкой', c(db.biz, (b) => b.verified)], ['Записей', db.bookings.filter((x: any) => !x.busy).length], ['Ждут ответа', c(db.bookings, (x) => x.status === 'pending' && !x.busy)], ['Завершено', c(db.bookings, (x) => x.status === 'done')], ['Активных акций', c(db.promotions, live)]]
  if (can('block_users') || can('manage_synqre') || can('manage_codes')) S.unshift(['Пользователей', db.users.length])
  if (can('verify')) S.push(['Заявок на галочку', c(db.verifs, (v) => v.status === 'pending')])
  if (can('view_complaints')) S.push(['Новых обращений', c(db.feedback, (x) => x.status === 'new')])
  if (can('block_users')) S.push(['Блокировок', c(db.blocks, (b) => !b.lifted_at && (!b.until || new Date(b.until) > now()))])
  return <>
    <div className="grid grid-cols-2 gap-3">{S.map(([l, v]) => <div key={l} className={card + ' !py-3'}><div className="text-2xl font-black text-brand">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>
    <h2 className="font-bold">Последние действия</h2>
    {db.log.length ? db.log.slice(0, 15).map((l: any) => <div key={l.id} className={card + ' text-sm !py-3'}>{l.text}<div className="text-xs text-slate-400">{l.date}</div></div>) : <Empty t="Журнал пуст: действия администраторов появятся здесь." />}
  </>
}

export function VerifyAdmin({ db }: any) {
  const [tab, setTab] = useState('p'), [m, setM] = useState('')
  const pend = db.verifs.filter((v: any) => v.status === 'pending'), done = db.verifs.filter((v: any) => v.status !== 'pending')
  const verified = db.biz.filter((b: any) => b.verified)
  const row = (v: any, actions: boolean) => { const b = biz(db, v.business_id); if (!b) return null; return <div key={v.id} className={card + ' space-y-2'}>
    <div className="flex items-center gap-3"><span className="w-12 h-12 rounded-2xl overflow-hidden shrink-0"><Avatar b={b} cls="text-lg" /></span><div className="min-w-0 flex-1"><b className="truncate flex items-center gap-1">{b.name}{b.verified && <Verified s={16} />}</b><div className="text-xs text-slate-500">{b.city} · {(v.created_at || '').slice(0, 16).replace('T', ' ')}</div></div>{!actions && <Badge t={v.status === 'approved' ? 'Одобрена' : 'Отклонена'} />}</div>
    <a className="block text-sm text-brand break-all underline" href={v.link} target="_blank" rel="noreferrer">{v.link}</a>
    {v.reason && <div className="text-xs text-slate-500">Причина: {v.reason}</div>}
    {actions && <div className="flex gap-2 flex-wrap items-start"><Danger label="Одобрить" cls={pri} onGo={() => act(sb!.rpc('admin_decide_verification', { p_id: v.id, p_ok: true }), 'Готово: галочка выдана', setM)} /><ReasonAction label="Отклонить" onGo={(r: string) => act(sb!.rpc('admin_decide_verification', { p_id: v.id, p_ok: false, p_reason: r }), 'Готово: заявка отклонена', setM)} /><a className={sec} href={'#/b/' + b.slug}>Профиль</a></div>}
  </div> }
  return <>
    <div className="flex gap-2 overflow-x-auto"><Pill on={tab === 'p'} onClick={() => setTab('p')}>На проверке ({pend.length})</Pill><Pill on={tab === 'h'} onClick={() => setTab('h')}>История</Pill><Pill on={tab === 'v'} onClick={() => setTab('v')}>С галочкой ({verified.length})</Pill></div>
    <Msg t={m} />
    {tab === 'p' && (pend.length ? pend.map((v: any) => row(v, true)) : <Empty t="Новых заявок нет." />)}
    {tab === 'h' && (done.length ? done.map((v: any) => row(v, false)) : <Empty t="Решений пока нет." />)}
    {tab === 'v' && (verified.length ? verified.map((b: any) => <div key={b.id} className={card + ' space-y-2'}><b className="flex items-center gap-1">{b.name}<Verified s={16} /></b><ReasonAction label="Снять галочку" onGo={(r: string) => act(sb!.rpc('admin_revoke_verification', { p_biz: b.id, p_reason: r }), 'Готово: галочка снята', setM)} /></div>) : <Empty t="Бизнесов с галочкой пока нет." />)}
    <p className="text-xs text-slate-500">Галочка означает проверку SYNQR, а не государственную сертификацию. Каждое решение записывается в журнал.</p>
  </>
}

export function Businesses({ db, can }: any) {
  const [q, setQ] = useState(''), [f, setF] = useState('all'), [m, setM] = useState('')
  const owner = (b: any) => db.users.find((u: any) => u.id === b.owner)?.name || b.ownerName || ''
  const l = db.biz.filter((b: any) => (f === 'all' || b.status === f) && (b.name + ' ' + b.city + ' ' + owner(b)).toLowerCase().includes(q.toLowerCase()))
  const ok = can('manage_businesses') || can('moderate_business')
  return <>
    <Search v={q} on={setQ} ph="Поиск по названию, городу, владельцу" />
    <div className="flex gap-2 overflow-x-auto">{[['all', 'Все'], ['approved', 'Опубликованные'], ['pending', 'На проверке'], ['suspended', 'Заблокированные'], ['rejected', 'Отклонённые']].map(([k, n]) => <Pill key={k} on={f === k} onClick={() => setF(k)}>{n}</Pill>)}</div>
    <Msg t={m} />
    {l.length === 0 && <Empty t="Ничего не найдено." />}
    {l.map((b: any) => <div key={b.id} className={card + ' space-y-2'}>
      <div className="flex items-center gap-3"><span className="w-12 h-12 rounded-2xl overflow-hidden shrink-0"><Avatar b={b} cls="text-lg" /></span><div className="min-w-0 flex-1"><b className="truncate flex items-center gap-1">{b.name}{b.verified && <Verified s={16} />}</b><div className="text-xs text-slate-500 truncate">{b.cat} · {b.city} · {owner(b)}</div></div><Badge t={BS[b.status]} /></div>
      <div className="flex gap-2 flex-wrap items-start"><a className={sec} href={'#/b/' + b.slug}>Открыть</a>
        {ok && b.status === 'approved' && <ReasonAction label="Заблокировать" onGo={(r: string) => act(sb!.rpc('admin_set_business_status', { p_biz: b.id, p_status: 'blocked', p_reason: r }), 'Готово: бизнес заблокирован', setM)} />}
        {ok && b.status === 'suspended' && <Danger label="Разблокировать" cls={sec} onGo={() => act(sb!.rpc('admin_set_business_status', { p_biz: b.id, p_status: 'approved' }), 'Готово: бизнес разблокирован', setM)} />}</div></div>)}
  </>
}

export function Moderation({ db, can }: any) {
  const [m, setM] = useState('')
  const l = db.biz.filter((b: any) => b.status === 'pending'), ok = can('moderate_business')
  return <>
    <Msg t={m} />
    {l.length === 0 && <Empty t="Новых бизнесов на проверке нет." />}
    {l.map((b: any) => <div key={b.id} className={card + ' space-y-2'}>
      <div className="flex items-center gap-3"><span className="w-12 h-12 rounded-2xl overflow-hidden shrink-0"><Avatar b={b} cls="text-lg" /></span><div className="min-w-0 flex-1"><b className="truncate">{b.name}</b><div className="text-xs text-slate-500">{b.cat} · {b.city} · {b.phone}</div></div></div>
      {b.desc && <p className="text-sm">{b.desc}</p>}
      <div className="flex gap-2 flex-wrap items-start"><a className={sec} href={'#/b/' + b.slug}>Открыть</a>
        {ok && <><Danger label="Одобрить" cls={pri} onGo={() => act(sb!.rpc('admin_set_business_status', { p_biz: b.id, p_status: 'approved' }), 'Готово: бизнес одобрен', setM)} /><ReasonAction label="Отклонить" onGo={(r: string) => act(sb!.rpc('admin_set_business_status', { p_biz: b.id, p_status: 'rejected', p_reason: r }), 'Готово: бизнес отклонён', setM)} /></>}</div></div>)}
  </>
}

function BlockForm({ onGo }: any) {
  const [o, setO] = useState(false), [r, setR] = useState(''), [d, setD] = useState('7')
  return o ? <div className="space-y-2"><textarea className={inp} rows={2} placeholder="Причина блокировки (обязательно)" value={r} onChange={(e) => setR(e.target.value)} />
    <select className={inp} value={d} onChange={(e) => setD(e.target.value)}><option value="1">1 день</option><option value="7">7 дней</option><option value="30">30 дней</option><option value="">Бессрочно</option></select>
    <div className="flex gap-2"><button className={dng} onClick={() => { if (!r.trim()) return; setO(false); onGo(r.trim(), d ? +d : null) }}>Заблокировать</button><button className={sec} onClick={() => setO(false)}>Отмена</button></div></div>
    : <button className={dng + ' w-full flex items-center justify-center gap-2'} onClick={() => setO(true)}><Ico n="lock" s={18} />Заблокировать пользователя</button>
}

export function Users({ db, user, can, sub }: any) {
  const [q, setQ] = useState(''), [f, setF] = useState('all'), [m, setM] = useState('')
  const blockOf = (id: string) => db.blocks.find((b: any) => b.user_id === id && !b.lifted_at && (!b.until || new Date(b.until) > now()))
  if (sub) {
    const u = db.users.find((x: any) => x.id === sub)
    if (!u) return <Empty t="Пользователь не найден." />
    const bl = blockOf(u.id), isOwner = user.role === 'OWNER', mine = db.biz.filter((b: any) => b.owner === u.id), bks = db.bookings.filter((x: any) => x.clientId === u.id)
    const has = (p: string) => db.perms.some((x: any) => x.user_id === u.id && x.perm === p)
    const hist = db.blocks.filter((b: any) => b.user_id === u.id).slice().reverse()
    return <>
      <a href="#/admin" className={sec + ' inline-flex'}>← К списку пользователей</a>
      <div className="text-center space-y-1"><div className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-brand to-aqua text-white text-4xl font-black flex items-center justify-center">{(u.name || '?').slice(0, 2).toUpperCase()}</div><h2 className="text-2xl font-black">{u.name}</h2><div className="text-sm text-slate-500">{u.email}</div><Badge t={ROLE[u.role]} /></div>
      <div className="grid grid-cols-3 gap-2 text-center">{[['Бизнесов', mine.length], ['Записей', bks.length], ['Статус', bl ? 'Блок' : 'Активен']].map(([l, v]) => <div key={l as string} className={card + ' !p-2'}><div className="text-lg font-black text-brand">{v}</div><div className="text-[11px] text-slate-500">{l}</div></div>)}</div>
      <div className={card + ' text-sm space-y-1'}><b>Статус аккаунта: {bl ? 'заблокирован' : 'активен'}</b>{bl ? <><div>Причина: {bl.reason}</div><div>Срок: {bl.until ? 'до ' + fmtD(bl.until) : 'бессрочно'}</div></> : <div className="text-slate-500">Пользователь имеет полный доступ к своей роли.</div>}</div>
      <Msg t={m} />
      {isOwner && u.role !== 'OWNER' && <div className={card + ' space-y-3'}><b>Роль и права</b>
        <div className="flex gap-2 flex-wrap">{[['CLIENT', 'Пользователь'], ['BUSINESS', 'Предприниматель'], ['ADMIN', 'Администратор']].map(([k, l]) => <Pill key={k} on={u.role === k} onClick={() => u.role !== k && act(sb!.rpc('owner_set_role', { p_user: u.id, p_role: k }), 'Готово: роль изменена', setM)}>{l}</Pill>)}</div>
        {u.role === 'ADMIN' && PERMS.map(([k, l]) => <div key={k} className="flex items-center justify-between gap-2 text-sm"><span>{l}</span><Switch on={has(k)} onClick={() => act(sb!.rpc('owner_set_perm', { p_user: u.id, p_perm: k, p_on: !has(k) }), 'Готово: права обновлены', setM)} /></div>)}
        <p className="text-xs text-slate-500">Администратор не может менять роли и права. Последнего владельца убрать нельзя.</p></div>}
      {can('block_users') && u.id !== user.id && u.role !== 'OWNER' && (bl ? <Danger label="Разблокировать пользователя" cls={sec + ' w-full'} onGo={() => act(sb!.rpc('admin_unblock_user', { p_user: u.id }), 'Готово: пользователь разблокирован', setM)} /> : <BlockForm onGo={(r: string, d: number | null) => act(sb!.rpc('admin_block_user', { p_user: u.id, p_reason: r, p_days: d }), 'Готово: пользователь заблокирован', setM)} />)}
      <h3 className="font-bold">История блокировок</h3>
      {hist.length ? hist.map((b: any) => <div key={b.id} className={card + ' text-sm !py-3'}>{b.reason}<div className="text-xs text-slate-500">{(b.created_at || '').slice(0, 10)} · {b.until ? 'до ' + fmtD(b.until) : 'бессрочно'}{b.lifted_at ? ' · снята ' + fmtD(b.lifted_at) : ''}</div></div>) : <Empty t="Блокировок не было." />}
    </>
  }
  const l = db.users.filter((u: any) => (f === 'all' || (f === 'blocked' ? blockOf(u.id) : f === 'staff' ? ['ADMIN', 'OWNER'].includes(u.role) : !blockOf(u.id))) && (u.name + ' ' + u.email + ' ' + u.id).toLowerCase().includes(q.toLowerCase()))
  return <>
    <Search v={q} on={setQ} ph="Поиск по имени, ID или почте" />
    <div className="flex gap-2 overflow-x-auto">{[['all', 'Все (' + db.users.length + ')'], ['active', 'Активные'], ['blocked', 'Заблокированные'], ['staff', 'Администрация']].map(([k, n]) => <Pill key={k} on={f === k} onClick={() => setF(k)}>{n}</Pill>)}</div>
    {l.length === 0 && <Empty t="Ничего не найдено." />}
    {l.slice(0, 60).map((u: any) => <a key={u.id} href={'#/admin/users/' + u.id} className={card + ' !py-3 flex items-center gap-3'}><span className="w-11 h-11 rounded-full bg-gradient-to-br from-brand to-aqua text-white font-black flex items-center justify-center shrink-0">{(u.name || '?')[0].toUpperCase()}</span><div className="min-w-0 flex-1"><b className="truncate block">{u.name}</b><div className="text-xs text-slate-500 truncate">{u.email}</div></div>{blockOf(u.id) ? <span className="text-[11px] px-2 py-1 rounded-full bg-red-100 text-red-600">Заблокирован</span> : <Badge t={ROLE[u.role]} />}<Ico n="chevron" s={18} /></a>)}
    <p className="text-xs text-slate-500">Показано {Math.min(60, l.length)} из {l.length}</p>
  </>
}

export function Complaints({ db }: any) {
  const [f, setF] = useState('complaint'), [m, setM] = useState(''), [rep, setRep] = useState<any>({})
  const l = db.feedback.filter((x: any) => f === 'all' || x.type === f)
  const set = async (x: any, status: string, reply?: string) => { await act(sb!.from('feedback').update(reply !== undefined ? { status, reply } : { status }).eq('id', x.id), 'Готово: обращение обновлено', setM) }
  return <>
    <div className="flex gap-2"><Pill on={f === 'complaint'} onClick={() => setF('complaint')}>Жалобы</Pill><Pill on={f === 'all'} onClick={() => setF('all')}>Все обращения</Pill></div>
    <Msg t={m} />{l.length === 0 && <Empty t="Обращений нет." />}
    {l.map((x: any) => <div key={x.id} className={card + ' space-y-2 text-sm'}><div className="flex justify-between gap-2"><b>{x.topic}</b><Badge t={FS[x.status]} /></div><div className="text-xs text-slate-500">{FT[x.type]} · {x.userName} · {x.date}</div><p>{x.text}</p>{x.reply && <p className="text-brand">Ответ: {x.reply}</p>}
      <textarea className={inp} rows={2} placeholder="Ответ" value={rep[x.id] ?? ''} onChange={(e) => setRep({ ...rep, [x.id]: e.target.value })} />
      <div className="flex gap-2 flex-wrap"><button className={pri} onClick={() => (rep[x.id] || '').trim() ? set(x, 'answered', rep[x.id].trim()) : setM('Напишите ответ')}>Ответить</button><button className={sec} onClick={() => set(x, 'progress')}>В работу</button><Danger label="Закрыть" cls={sec} onGo={() => set(x, 'closed')} /></div></div>)}
  </>
}
