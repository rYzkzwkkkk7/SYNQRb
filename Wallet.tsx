import { useState } from 'react'
import { sb, run } from './store'
import { card, pri, sec, Field, Pill, Badge, Empty, Msg, fmtD } from './ui'

export default function Wallet({ db, user }: any) {
  const [tab, setTab] = useState('w'), [m, setM] = useState(''), [code, setCode] = useState(''), [prev, setPrev] = useState(''), [ask, setAsk] = useState<any>(null), [bz, setBz] = useState(''), [inv, setInv] = useState('')
  if (!sb) return <Empty t="SYNQRE работает только при подключённой базе Supabase." />
  const L = db.ledger.filter((x: any) => x.userId === user.id)
  const bal = L.reduce((s: number, x: any) => s + x.amount, 0), earned = L.filter((x: any) => x.amount > 0).reduce((s: number, x: any) => s + x.amount, 0), spent = earned - bal
  const mine = db.biz.filter((b: any) => b.owner === user.id), bizId = bz || mine[0]?.id || ''
  const earn = db.rules.filter((r: any) => r.kind === 'earn' && r.active && (r.role === 'ALL' || r.role === user.role))
  const spend = db.rules.filter((r: any) => r.kind === 'spend' && r.active)
  const base = location.origin + location.pathname, isBiz = user.role === 'BUSINESS'
  const live = (t: string) => t && new Date(t) > new Date()

  const check = async () => {
    setM(''); setPrev(''); if (!code.trim()) return setM('Введите промокод')
    const { data, error } = await sb!.rpc('check_promo', { p_code: code.trim() })
    error ? setM(error.message) : setPrev(data)
  }
  const redeem = async () => { try { const r = await run(sb!.rpc('redeem_promo', { p_code: code.trim(), p_business: bizId || null })); setM('Готово: ' + r); setPrev(''); setCode('') } catch (e: any) { setM(e.message) } }
  const buy = async () => { try { const r = await run(sb!.rpc('spend_synqre', { p_rule: ask.key, p_business: ask.key === 'tariff_discount' ? null : bizId || null })); setM('Готово: ' + r); setAsk(null) } catch (e: any) { setM(e.message); setAsk(null) } }
  const useRef = async () => { try { await run(sb!.rpc('use_referral', { p_code: inv.trim() })); setM('Готово: приглашение принято'); setInv('') } catch (e: any) { setM(e.message) } }
  const myInv = db.referrals.filter((r: any) => r.inviter === user.id)

  return <>
    <div className="rounded-3xl bg-ink text-white p-5"><div className="text-xs text-white/60">Баланс SYNQRE</div><div className="text-4xl font-black">{bal}</div>
      <div className="flex gap-4 text-xs text-white/70 mt-2"><span>Заработано: {earned}</span><span>Потрачено: {spent}</span></div>
      <p className="text-[11px] text-white/50 mt-2">Внутренние бонусные баллы платформы. Не деньги: вывести и обменять на рубли нельзя.</p></div>
    <div className="flex gap-2 overflow-x-auto">{[['w', 'Wallet'], ['e', 'Earn'], ['s', 'Spend'], ['h', 'History'], ['r', 'Referral']].map(([k, l]) => <Pill key={k} on={tab === k} onClick={() => { setTab(k); setM('') }}>{l}</Pill>)}</div>
    {isBiz && mine.length > 1 && ['w', 's'].includes(tab) && <div className="flex gap-2 overflow-x-auto">{mine.map((x: any) => <Pill key={x.id} on={x.id === bizId} onClick={() => setBz(x.id)}>{x.name}</Pill>)}</div>}
    {tab === 'w' && <>
      <div className={card + ' space-y-2'}><b>Введите промокод</b><Field l="Промокод" value={code} onChange={(e: any) => { setCode(e.target.value.toUpperCase()); setPrev('') }} />
        {prev && <p className="text-sm bg-brand/5 rounded-xl p-3">Награда: {prev}</p>}<Msg t={m} />
        <div className="flex gap-2">{!prev ? <button className={pri} onClick={check}>Проверить</button> : <><button className={pri} onClick={redeem}>Активировать</button><button className={sec} onClick={() => setPrev('')}>Отмена</button></>}</div></div>
      <h2 className="font-bold">Активные преимущества</h2>
      {mine.filter((b: any) => live(b.boostUntil) || live(b.promoUntil) || live(b.designUntil) || b.extraPromos).map((b: any) => <div key={b.id} className={card + ' text-sm space-y-1'}><b>{b.name}</b>{live(b.boostUntil) && <div>Поднятие в каталоге до {fmtD(b.boostUntil)}</div>}{live(b.promoUntil) && <div>Продвижение до {fmtD(b.promoUntil)}</div>}{live(b.designUntil) && <div>Оформление до {fmtD(b.designUntil)}</div>}{b.extraPromos > 0 && <div>Дополнительных акций: {b.extraPromos}</div>}</div>)}
      {db.perks.filter((p: any) => p.user_id === user.id && !p.used).map((p: any) => <div key={p.id} className={card + ' text-sm'}>{p.note}</div>)}
    </>}
    {tab === 'e' && <>{earn.map((r: any) => <div key={r.key} className={card + ' flex justify-between gap-2 text-sm'}><span>{r.title}</span><b className="text-aqua whitespace-nowrap">+{r.amount}</b></div>)}<p className="text-xs text-slate-500">Награды начисляются автоматически и только за подтверждённые действия. Одноразовые — один раз.</p></>}
    {tab === 's' && (!isBiz ? <Empty t="Траты SYNQRE доступны предпринимателям: продвижение бизнеса, акции, скидка на тариф." /> : <>
      {ask && <div className={card + ' space-y-2'}><b>Подтвердите списание</b><p className="text-sm">{ask.title}: {ask.amount} SYNQRE. Баланс после: {bal - ask.amount}.</p><div className="flex gap-2"><button className={pri} onClick={buy}>Потратить</button><button className={sec} onClick={() => setAsk(null)}>Отмена</button></div></div>}
      <Msg t={m} />
      {spend.map((r: any) => <div key={r.key} className={card + ' flex justify-between items-center gap-2 text-sm'}><span>{r.title}</span><button className={sec} disabled={bal < r.amount} onClick={() => { setAsk(r); setM('') }}>{r.amount}</button></div>)}</>)}
    {tab === 'h' && (L.length ? L.map((x: any) => <div key={x.id} className={card + ' flex justify-between gap-2 text-sm'}><div>{x.reason}<div className="text-xs text-slate-400">{x.date}</div></div><b className={x.amount > 0 ? 'text-aqua' : 'text-red-600'}>{x.amount > 0 ? '+' : ''}{x.amount}</b></div>) : <Empty t="Операций пока нет." />)}
    {tab === 'r' && <>
      <div className={card + ' space-y-2 text-sm'}><b>Ваши ссылки-приглашения</b><p className="break-all">Клиенту: {base}#/auth/client/{db.refCode}</p><p className="break-all">Предпринимателю: {base}#/auth/business/{db.refCode}</p>
        <button className={sec} onClick={() => { navigator.clipboard?.writeText(base + '#/auth/client/' + db.refCode); setM('Готово: ссылка для клиента скопирована') }}>Копировать для клиента</button><Msg t={m} />
        <p className="text-xs text-slate-500">Приглашено: {myInv.length}, наград получено: {myInv.filter((r: any) => r.rewarded).length}. Один уровень, без цепочек.</p></div>
      <div className={card + ' space-y-2'}><b>Меня пригласили</b><Field l="Код приглашения" value={inv} onChange={(e: any) => setInv(e.target.value)} /><button className={pri} onClick={useRef}>Применить</button></div></>}
  </>
}
