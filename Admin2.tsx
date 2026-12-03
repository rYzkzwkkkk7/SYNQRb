import { useState } from 'react'
import { sb, run } from './store'
import { card, pri, sec, dng, inp, Field, Area, Pill, Badge, Empty, Msg, PLANS, rub, fmtD, BrandSelect , BrandSelect } from './ui'
import { live, offer } from './Promo'

const A = async (p: any, ok: string, set: (s: string) => void) => { try { await run(p); set(ok) } catch (e: any) { set(e.message) } }
const sel = (v: string, on: any, opts: any[]) => <BrandSelect className={inp} value={v} onChange={on}>{opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</BrandSelect>

export function Tariffs({ db }: any) {
  const [m, setM] = useState(''), [e, setE] = useState<any>({}), [a, setA] = useState({ biz: '', plan: 'START', days: '30' })
  const g = (k: string, f: string, d: any) => e[k + f] ?? d
  const put = (k: string, f: string) => (ev: any) => setE({ ...e, [k + f]: ev.target.value })
  const savePlan = (k: string) => A(sb!.from('subscription_plans').update({ price_rub: +g(k, 'p', PLANS[k].price), max_services: +g(k, 's', PLANS[k].svc), max_employees: +g(k, 'e', PLANS[k].emp), max_promos: +g(k, 'a', PLANS[k].promo), features: g(k, 'f', (PLANS[k].features || []).join('\n')) }).eq('plan', k), 'Готово: тариф ' + k + ' сохранён', setM)
  const assign = () => { if (!a.biz) return setM('Выберите бизнес'); if (a.plan !== 'FREE' && !(+a.days > 0)) return setM('Укажите срок в днях'); A(sb!.rpc('admin_set_plan', { p_biz: a.biz, p_plan: a.plan, p_days: +a.days }), 'Готово: тариф назначен или продлён', setM) }
  return <>
    <Msg t={m} />
    <div className={card + ' space-y-2'}><b>Назначить или продлить тариф</b>
      {sel(a.biz, (x: any) => setA({ ...a, biz: x.target.value }), [['', 'Выберите бизнес'], ...db.biz.map((b: any) => [b.id, b.name + ' (' + b.plan + ')'])])}
      {sel(a.plan, (x: any) => setA({ ...a, plan: x.target.value }), Object.keys(PLANS).map((k) => [k, k]))}
      <Field l="Срок, дней" type="number" value={a.days} onChange={(x: any) => setA({ ...a, days: x.target.value })} />
      <button className={pri + ' w-full'} onClick={assign}>Назначить</button>
      <p className="text-xs text-slate-500">Тот же тариф продлевается с даты окончания. FREE снимает платный тариф.</p></div>
    {Object.keys(PLANS).map((k) => <div key={k} className={card + ' space-y-2'}><b>{k}</b>
      <div className="grid grid-cols-2 gap-2"><Field l="Цена, ₽/мес" type="number" value={g(k, 'p', PLANS[k].price)} onChange={put(k, 'p')} /><Field l="Услуг" type="number" value={g(k, 's', PLANS[k].svc)} onChange={put(k, 's')} /><Field l="Сотрудников" type="number" value={g(k, 'e', PLANS[k].emp)} onChange={put(k, 'e')} /><Field l="Акций" type="number" value={g(k, 'a', PLANS[k].promo)} onChange={put(k, 'a')} /></div>
      <Area l="Возможности (по строке)" value={g(k, 'f', (PLANS[k].features || []).join('\n'))} onChange={put(k, 'f')} />
      <button className={sec} onClick={() => savePlan(k)}>Сохранить</button></div>)}
    <h2 className="font-bold">Подписки бизнесов</h2>
    {db.biz.map((b: any) => <div key={b.id} className={card + ' text-sm space-y-1'}><div className="flex justify-between"><b>{b.name}</b><Badge t={b.plan} /></div><div className="text-xs text-slate-500">Окончание: {b.planEnd ? fmtD(b.planEnd) : 'не ограничено'}</div>
      {(b.planLog || []).slice(0, 4).map((l: any, i: number) => <div key={i} className="text-xs text-slate-500">{fmtD(l.d)} — {l.p}{l.days ? ' на ' + l.days + ' дн.' : ''} ({l.by})</div>)}</div>)}
  </>
}

const emptyC = { code: '', description: '', type: 'synqre', value: '', plan: 'PRO', days: '30', aud: 'ALL', starts: '', ends: '', max: '', per: '1', status: 'active' }
export function Codes({ db }: any) {
  const [f, setF] = useState<any>(emptyC), [eid, setEid] = useState(''), [m, setM] = useState(''), [open, setOpen] = useState('')
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  const uses = (id: string) => db.redemptions.filter((r: any) => r.code_id === id)
  const save = async () => {
    const code = f.code.trim().toUpperCase()
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return setM('Код: 3–32 символа, латиница, цифры, _ и -')
    if (f.type === 'synqre' && !(+f.value > 0)) return setM('Укажите количество SYNQRE')
    if (f.type === 'discount' && !(+f.value >= 1 && +f.value <= 100)) return setM('Скидка: от 1 до 100%')
    if (f.type === 'plan' && !(+f.days > 0)) return setM('Для тарифа укажите срок в днях')
    if (+f.per < 1) return setM('Лимит на пользователя — минимум 1')
    const row: any = { code, description: f.description, reward_type: f.type, reward_value: f.type === 'plan' ? 0 : +f.value, reward_plan: f.type === 'plan' ? f.plan : null, reward_days: f.type === 'plan' ? +f.days : null, audience: f.aud, starts_at: f.starts ? new Date(f.starts + 'T00:00').toISOString() : new Date().toISOString(), ends_at: f.ends ? new Date(f.ends + 'T23:59').toISOString() : null, max_uses: f.max === '' ? null : +f.max, per_user: +f.per, status: f.status }
    await A(eid ? sb!.from('promo_codes').update(row).eq('id', eid) : sb!.from('promo_codes').insert(row), 'Готово: промокод сохранён', setM)
    setF(emptyC); setEid('')
  }
  const edit = (c: any) => { setEid(c.id); setF({ code: c.code, description: c.description || '', type: c.reward_type, value: String(c.reward_value || ''), plan: c.reward_plan || 'PRO', days: String(c.reward_days || 30), aud: c.audience, starts: (c.starts_at || '').slice(0, 10), ends: (c.ends_at || '').slice(0, 10), max: c.max_uses ?? '', per: String(c.per_user), status: c.status }) }
  const reward = (c: any) => c.reward_type === 'synqre' ? c.reward_value + ' SYNQRE' : c.reward_type === 'plan' ? c.reward_plan + ', ' + c.reward_days + ' дн.' : 'скидка ' + c.reward_value + '%'
  return <>
    <div className={card + ' space-y-2'}><b>{eid ? 'Изменить промокод' : 'Новый промокод'}</b>
      <Field l="Код" value={f.code} onChange={set('code')} disabled={!!eid} /><Field l="Описание" value={f.description} onChange={set('description')} />
      {sel(f.type, set('type'), [['synqre', 'Награда: SYNQRE'], ['plan', 'Награда: тариф'], ['discount', 'Награда: скидка на тариф']])}
      {f.type === 'plan' ? <><div>{sel(f.plan, set('plan'), [['START', 'START'], ['PRO', 'PRO'], ['BUSINESS', 'BUSINESS']])}</div><Field l="Срок тарифа, дней" type="number" value={f.days} onChange={set('days')} /></> : <Field l={f.type === 'synqre' ? 'Количество SYNQRE' : 'Скидка, %'} type="number" value={f.value} onChange={set('value')} />}
      {sel(f.aud, set('aud'), [['ALL', 'Для всех'], ['CLIENT', 'Только клиенты'], ['BUSINESS', 'Только предприниматели']])}
      <div className="flex gap-2"><Field l="Начало" type="date" value={f.starts} onChange={set('starts')} /><Field l="Окончание" type="date" value={f.ends} onChange={set('ends')} /></div>
      <div className="flex gap-2"><Field l="Всего активаций" type="number" value={f.max} onChange={set('max')} /><Field l="На пользователя" type="number" value={f.per} onChange={set('per')} /></div>
      {sel(f.status, set('status'), [['active', 'Активен'], ['paused', 'Приостановлен'], ['finished', 'Завершён']])}
      <Msg t={m} /><div className="flex gap-2"><button className={pri} onClick={save}>Сохранить</button>{eid && <button className={sec} onClick={() => { setEid(''); setF(emptyC) }}>Отмена</button>}</div></div>
    {db.codes.length === 0 && <Empty t="Промокодов пока нет." />}
    {db.codes.map((c: any) => { const u = uses(c.id); return <div key={c.id} className={card + ' space-y-2 text-sm'}>
      <div className="flex justify-between"><b>{c.code}</b><Badge t={{ active: 'Активен', paused: 'Приостановлен', finished: 'Завершён' }[c.status as string] as string} /></div>
      <div>{reward(c)} · {c.audience === 'ALL' ? 'все' : c.audience === 'CLIENT' ? 'клиенты' : 'предприниматели'} · активаций {u.length}/{c.max_uses ?? '∞'}, на человека {c.per_user}</div>
      {c.description && <div className="text-xs text-slate-500">{c.description}</div>}
      <div className="flex gap-2 flex-wrap">
        {u.length === 0 && <button className={sec} onClick={() => edit(c)}>Изменить</button>}
        {c.status === 'active' ? <button className={sec} onClick={() => A(sb!.from('promo_codes').update({ status: 'paused' }).eq('id', c.id), 'Готово', setM)}>Приостановить</button> : c.status === 'paused' && <button className={sec} onClick={() => A(sb!.from('promo_codes').update({ status: 'active' }).eq('id', c.id), 'Готово', setM)}>Возобновить</button>}
        {c.status !== 'finished' && <button className={sec} onClick={() => A(sb!.from('promo_codes').update({ status: 'finished' }).eq('id', c.id), 'Готово', setM)}>Завершить</button>}
        {u.length === 0 && <button className={dng} onClick={() => A(sb!.from('promo_codes').delete().eq('id', c.id), 'Готово', setM)}>Удалить</button>}
        {u.length > 0 && <button className={sec} onClick={() => setOpen(open === c.id ? '' : c.id)}>Активации ({u.length})</button>}</div>
      {open === c.id && u.map((r: any) => <div key={r.id} className="text-xs text-slate-600">{db.users.find((x: any) => x.id === r.user_id)?.name || r.user_id} — {(r.created_at || '').slice(0, 16).replace('T', ' ')} — {reward(c)}</div>)}</div> })}
  </>
}

export function Rewards({ db }: any) {
  const [m, setM] = useState(''), [e, setE] = useState<any>({}), [adj, setAdj] = useState({ user: '', amount: '', reason: '' })
  const name = (id: string) => db.users.find((u: any) => u.id === id)?.name || id.slice(0, 6)
  const saveRule = (r: any) => A(sb!.from('synqre_rules').update({ amount: +(e[r.key + 'a'] ?? r.amount), active: e[r.key + 'x'] ?? r.active }).eq('key', r.key), 'Готово: правило сохранено', setM)
  const adjust = () => { if (!adj.user || !+adj.amount) return setM('Выберите пользователя и укажите количество'); if (!adj.reason.trim()) return setM('Укажите причину'); A(sb!.rpc('admin_adjust_synqre', { p_user: adj.user, p_amount: +adj.amount, p_reason: adj.reason.trim() }), 'Готово: операция записана', setM).then(() => setAdj({ user: '', amount: '', reason: '' })) }
  return <>
    <Msg t={m} />
    <div className={card + ' space-y-2'}><b>Корректировка баланса</b>
      {sel(adj.user, (x: any) => setAdj({ ...adj, user: x.target.value }), [['', 'Пользователь'], ...db.users.map((u: any) => [u.id, u.name + ' (' + u.role + ')'])])}
      <Field l="Количество (минус — списать)" type="number" value={adj.amount} onChange={(x: any) => setAdj({ ...adj, amount: x.target.value })} /><Field l="Причина (обязательно)" value={adj.reason} onChange={(x: any) => setAdj({ ...adj, reason: x.target.value })} />
      <button className={pri + ' w-full'} onClick={adjust}>Записать операцию</button></div>
    <h2 className="font-bold">Правила начислений и стоимость</h2>
    {db.rules.map((r: any) => <div key={r.key} className={card + ' space-y-2 text-sm'}><div className="flex justify-between gap-2"><span>{r.title}</span><Badge t={r.kind === 'earn' ? 'начисление' : 'трата'} /></div>
      <div className="flex gap-2 items-end"><Field l="SYNQRE" type="number" value={e[r.key + 'a'] ?? r.amount} onChange={(x: any) => setE({ ...e, [r.key + 'a']: x.target.value })} /><Pill on={e[r.key + 'x'] ?? r.active} onClick={() => setE({ ...e, [r.key + 'x']: !(e[r.key + 'x'] ?? r.active) })}>{(e[r.key + 'x'] ?? r.active) ? 'Включено' : 'Выключено'}</Pill><button className={sec} onClick={() => saveRule(r)}>Сохранить</button></div></div>)}
    <h2 className="font-bold">История операций</h2>
    {db.ledger.length === 0 ? <Empty t="Операций пока нет." /> : db.ledger.slice(0, 100).map((x: any) => <div key={x.id} className={card + ' flex justify-between gap-2 text-sm'}><div>{name(x.userId)} · {x.reason}<div className="text-xs text-slate-400">{x.date} · {x.kind}</div></div><b className={x.amount > 0 ? 'text-aqua' : 'text-red-600'}>{x.amount > 0 ? '+' : ''}{x.amount}</b></div>)}
  </>
}

export function PromosMod({ db }: any) {
  const [m, setM] = useState('')
  return <>
    <Msg t={m} />{db.promotions.length === 0 && <Empty t="Акций пока нет." />}
    {db.promotions.map((p: any) => { const b = db.biz.find((x: any) => x.id === p.bizId); return <div key={p.id} className={card + ' space-y-2 text-sm'}><div className="flex justify-between gap-2"><b>{p.title}</b><Badge t={p.status === 'disabled' ? 'Отключена' : live(p,b?.timezone || 'Europe/Moscow') ? 'Активна' : p.status === 'paused' ? 'Приостановлена' : 'Не действует'} /></div>
      <div className="text-xs text-slate-500">{b?.name} · {offer(p)} · {fmtD(p.start)}—{fmtD(p.end)}</div>
      {p.status === 'disabled' ? <button className={sec} onClick={() => A(sb!.from('promotions').update({ status: 'paused' }).eq('id', p.id), 'Готово: акция разблокирована (на паузе)', setM)}>Разблокировать</button> : <button className={dng} onClick={() => A(sb!.from('promotions').update({ status: 'disabled' }).eq('id', p.id), 'Готово: акция отключена', setM)}>Отключить</button>}</div> })}
  </>
}
