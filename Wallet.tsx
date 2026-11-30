import { useState } from 'react'
import { sb, run } from './store'
import { IMG } from './assets'
import { card, pri, sec, Field, Empty, Msg, Ico, Coin, fmtD, SITE, Support } from './ui'

const TABS: any[] = [['w', 'grid', 'Обзор'], ['e', 'star', 'Заработать'], ['s', 'wallet', 'Потратить'], ['h', 'history', 'История'], ['r', 'userplus', 'Рефералы']]
const Ticket = () => <svg viewBox="0 0 64 48" width="64" height="48"><path d="M8 8h48a4 4 0 0 1 4 4v8a5 5 0 0 0 0 8v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-8a5 5 0 0 0 0-8v-8a4 4 0 0 1 4-4z" fill="#2B7BFF" /><path d="M32 14l3.4 7 7.6 1.1-5.5 5.4 1.3 7.6L32 31.5l-6.8 3.6 1.3-7.6L21 22.1l7.6-1.1z" fill="#fff" /></svg>

export default function Wallet({ db, user }: any) {
  const [tab, setTab] = useState('w'), [m, setM] = useState(''), [code, setCode] = useState(''), [prev, setPrev] = useState(''), [ask, setAsk] = useState<any>(null), [bz, setBz] = useState(''), [inv, setInv] = useState('')
  if (!sb) return <Empty t="SYNQRE работает только при подключённой базе Supabase." />
  const L = db.ledger.filter((x: any) => x.userId === user.id)
  const bal = L.reduce((s: number, x: any) => s + x.amount, 0), earned = L.filter((x: any) => x.amount > 0).reduce((s: number, x: any) => s + x.amount, 0), spent = earned - bal
  const mine = db.biz.filter((b: any) => b.owner === user.id), bizId = bz || mine[0]?.id || ''
  const earn = db.rules.filter((r: any) => r.kind === 'earn' && r.active && (r.role === 'ALL' || r.role === user.role))
  const spend = db.rules.filter((r: any) => r.kind === 'spend' && r.active)
  const base = SITE + '/', isBiz = user.role === 'BUSINESS'
  const live = (t: string) => t && new Date(t) > new Date()
  const perks = [...mine.filter((b: any) => live(b.boostUntil) || live(b.promoUntil) || live(b.designUntil) || b.extraPromos).map((b: any) => ({ id: b.id, t: b.name, l: [live(b.boostUntil) && 'Поднятие в каталоге до ' + fmtD(b.boostUntil), live(b.promoUntil) && 'Продвижение до ' + fmtD(b.promoUntil), live(b.designUntil) && 'Оформление до ' + fmtD(b.designUntil), b.extraPromos > 0 && 'Дополнительных акций: ' + b.extraPromos].filter(Boolean) })),
    ...db.perks.filter((p: any) => p.user_id === user.id && !p.used).map((p: any) => ({ id: p.id, t: p.note, l: [] }))]
  const myInv = db.referrals.filter((r: any) => r.inviter === user.id)

  const check = async () => { setM(''); setPrev(''); if (!code.trim()) return setM('Введите промокод'); const { data, error } = await sb!.rpc('check_promo', { p_code: code.trim() }); error ? setM(error.message) : setPrev(data) }
  const redeem = async () => { try { const r = await run(sb!.rpc('redeem_promo', { p_code: code.trim(), p_business: bizId || null })); setM('Готово: ' + r); setPrev(''); setCode('') } catch (e: any) { setM(e.message) } }
  const buy = async () => { try { const r = await run(sb!.rpc('spend_synqre', { p_rule: ask.key, p_business: ask.key === 'tariff_discount' ? null : bizId || null })); setM('Готово: ' + r); setAsk(null) } catch (e: any) { setM(e.message); setAsk(null) } }
  const useInvite = async () => { try { await run(sb!.rpc('use_referral', { p_code: inv.trim() })); setM('Готово: приглашение принято'); setInv('') } catch (e: any) { setM(e.message) } }
  const Done = () => m.startsWith('Готово') ? <div className="pop flex items-center gap-3 rounded-2xl bg-aqua/10 p-3 text-sm"><Coin s={40} big /><span>{m}</span></div> : <Msg t={m} />

  return <>
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1555E8] via-[#1E86F0] to-[#18CDB5] text-white p-5 shadow-[0_14px_30px_-14px_rgba(21,94,239,.7)]">
      <div className="relative z-10 max-w-[62%]">
        <div className="flex items-center gap-1.5 text-lg font-semibold">Баланс SYNQRE <Ico n="info" s={16} /></div>
        <div className="flex items-end gap-2 mt-1"><span className="text-6xl font-black leading-none">{bal}</span><span className="text-xl font-bold pb-1.5">SYNQRE</span></div>
        <div className="h-px bg-white/30 my-3" />
        <div className="flex items-center gap-3 text-sm">
          <div className="flex items-center gap-2"><span className="w-8 h-8 rounded-full bg-white/25 flex items-center justify-center"><Ico n="star" s={16} /></span><div><div className="text-[11px] text-white/80">Заработано</div><b className="text-lg leading-none">{earned}</b></div></div>
          <span className="w-px h-8 bg-white/30" />
          <div className="flex items-center gap-2"><span className="w-8 h-8 rounded-full bg-white/25 flex items-center justify-center"><Ico n="minus" s={16} /></span><div><div className="text-[11px] text-white/80">Потрачено</div><b className="text-lg leading-none">{spent}</b></div></div>
        </div>
      </div>
      <img src={IMG.wallet} alt="" className="absolute right-1 top-6 h-[120px] floaty" />
      <img src={IMG.coin2} alt="" className="absolute right-2 top-2 w-9 floaty" />
      <img src={IMG.coin} alt="" className="absolute right-3 bottom-8 w-8 floaty" />
      <p className="relative z-10 mt-3 text-xs text-white/90 flex items-center gap-1.5"><Ico n="star" s={13} /> Бонусные баллы платформы, не деньги</p>
    </section>

    <div className="grid grid-cols-5 gap-2">{TABS.map(([k, ic, l]) => <button key={k} onClick={() => { setTab(k); setM('') }} className={'rounded-2xl py-2.5 flex flex-col items-center gap-1 text-[10.5px] font-semibold transition ' + (tab === k ? 'bg-brand text-white shadow-[0_8px_16px_-8px_rgba(21,94,239,.7)]' : 'bg-white/80 text-ink border border-sky-100')}><Ico n={ic} s={22} />{l}</button>)}</div>
    {isBiz && mine.length > 1 && ['w', 's'].includes(tab) && <div className="flex gap-2 overflow-x-auto">{mine.map((x: any) => <button key={x.id} onClick={() => setBz(x.id)} className={'px-3 py-1.5 rounded-full text-sm whitespace-nowrap ' + (x.id === bizId ? 'bg-brand text-white' : 'bg-white border border-sky-200')}>{x.name}</button>)}</div>}

    {tab === 'w' && <>
      <div className="flex justify-end"><Support label="Помощь с бонусами" /></div>
      <div className={card + ' space-y-3'}>
        <div className="flex items-center gap-3"><span className="w-14 h-14 rounded-2xl bg-sky-50 text-brand flex items-center justify-center"><Ico n="gift" s={32} /></span><div><b className="text-lg">Промокод</b><div className="text-sm text-slate-500 leading-snug">Введите код и получите бонусы или доступ к тарифу</div></div></div>
        <div className="flex gap-2"><input className="flex-1 min-w-0 rounded-full border border-sky-200 bg-white px-4 text-sm outline-none focus:ring-2 focus:ring-brand/30" placeholder="Введите промокод" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setPrev('') }} />
          {!prev ? <button className={pri + ' !rounded-full'} onClick={check}>Активировать</button> : <button className={pri + ' !rounded-full'} onClick={redeem}>Подтвердить</button>}</div>
        {prev && <div className="text-sm bg-brand/5 rounded-xl p-3 flex justify-between gap-2"><span>Награда: {prev}</span><button className="text-brand font-semibold" onClick={() => setPrev('')}>Отмена</button></div>}
        <Done />
      </div>
      <div className="flex justify-between items-center"><h2 className="flex items-center gap-2 text-lg font-black"><span className="text-brand"><Ico n="crown" s={24} /></span>Активные преимущества</h2><button onClick={() => setTab('s')} className="text-brand font-semibold text-sm">Все →</button></div>
      {perks.length === 0 ? <div className={card + ' flex flex-col items-center text-center py-6'}><Ticket /><b className="mt-2 text-lg">Пока здесь пусто</b><span className="text-sm text-slate-500">Активируйте бонусы, чтобы они появились здесь</span></div>
        : perks.map((p: any) => <div key={p.id} className={card + ' text-sm space-y-1'}><b>{p.t}</b>{p.l.map((x: string) => <div key={x}>{x}</div>)}</div>)}
    </>}

    {tab === 'e' && <>
      <div className="flex items-center gap-2"><Coin s={56} big /><div><b className="text-lg">Как заработать SYNQRE</b><div className="text-sm text-slate-500">Награды начисляются автоматически за подтверждённые действия.</div></div></div>
      {earn.map((r: any) => <div key={r.key} className={card + ' flex items-center gap-3 text-sm !py-3'}><Coin s={30} /><span className="flex-1">{r.title}</span><b className="text-aqua whitespace-nowrap">+{r.amount}</b></div>)}
      <p className="text-xs text-slate-500">Одноразовые награды выдаются один раз. За отменённые и дублирующиеся действия баллы не начисляются.</p></>}

    {tab === 's' && (!isBiz ? <Empty t="Траты SYNQRE доступны предпринимателям: продвижение бизнеса, акции, скидка на тариф." /> : <>
      {ask && <div className={card + ' space-y-2'}><b>Подтвердите списание</b><p className="text-sm">{ask.title}: {ask.amount} SYNQRE. Баланс после: {bal - ask.amount}.</p><div className="flex gap-2"><button className={pri} onClick={buy}>Потратить</button><button className={sec} onClick={() => setAsk(null)}>Отмена</button></div></div>}
      <Done />
      {spend.map((r: any) => <div key={r.key} className={card + ' flex items-center gap-3 text-sm !py-3'}><Coin s={30} /><span className="flex-1">{r.title}</span><button className={sec + ' !px-3 whitespace-nowrap'} disabled={bal < r.amount} onClick={() => { setAsk(r); setM('') }}>{r.amount}</button></div>)}</>)}

    {tab === 'h' && (L.length ? L.map((x: any) => <div key={x.id} className={card + ' flex items-center gap-3 text-sm !py-3'}><Coin s={34} /><div className="flex-1 min-w-0">{x.reason}<div className="text-xs text-slate-400">{x.date}</div></div><b className={x.amount > 0 ? 'text-aqua' : 'text-red-600'}>{x.amount > 0 ? '+' : ''}{x.amount}</b></div>) : <Empty t="Операций пока нет." />)}

    {tab === 'r' && <>
      <div className={card + ' space-y-2 text-sm'}><b className="text-lg">Ваши ссылки-приглашения</b>
        <p className="break-all bg-sky-50 rounded-xl p-3">Клиенту: {base}#/auth/client/{db.refCode}</p><p className="break-all bg-sky-50 rounded-xl p-3">Предпринимателю: {base}#/auth/business/{db.refCode}</p>
        <button className={sec} onClick={() => { navigator.clipboard?.writeText(base + '#/auth/client/' + db.refCode); setM('Готово: ссылка для клиента скопирована') }}>Копировать для клиента</button><Done />
        <p className="text-xs text-slate-500">Приглашено: {myInv.length}, наград получено: {myInv.filter((r: any) => r.rewarded).length}. Один уровень, без цепочек.</p></div>
      <div className={card + ' space-y-2'}><b>Меня пригласили</b><Field l="Код приглашения" value={inv} onChange={(e: any) => setInv(e.target.value)} /><button className={pri} onClick={useInvite}>Применить</button></div></>}
  </>
}
