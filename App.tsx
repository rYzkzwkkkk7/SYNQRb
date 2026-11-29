import { useEffect, useState } from 'react'
import { sb, useDB, run } from './store'
import Promo from './Promo'
import Wallet from './Wallet'
import { QRSection } from './qr'
import { card, pri, sec, inp, Field, Area, Pill, Logo, Empty, Stars, rating, rub, uid, go, seed, newBiz } from './ui'
import Biz from './Biz'
import Cab from './Cab'
import Me from './Me'
import Admin from './Admin'

const useRoute = () => {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => { const f = () => setH(location.hash || '#/'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return h.slice(2).split('/')
}
const mapU = (u: any) => !u ? null : { id: u.id, email: u.email, name: u.user_metadata?.name || u.email, role: u.app_metadata?.role === 'ADMIN' ? 'ADMIN' : u.user_metadata?.role === 'BUSINESS' ? 'BUSINESS' : 'CLIENT' }

export default function App() {
  const [user, setUser] = useState<any>(null)
  const [db, save, st] = useDB(user)
  const [tg, setTg] = useState<any>(null)
  const r = useRoute()

  useEffect(() => {
    if (sb) {
      sb.auth.getSession().then(({ data }) => setUser(mapU(data.session?.user)))
      const { data } = sb.auth.onAuthStateChange((_e, s) => setUser(mapU(s?.user)))
      return () => data.subscription.unsubscribe()
    }
    const id = localStorage.getItem('synqr_session')
    setUser(db.users.find((u: any) => u.id === id) || null)
  }, [])
  useEffect(() => {
    const w = (window as any).Telegram?.WebApp
    if (!w?.initData) return
    w.ready(); w.expand(); setTg(w)
    if (w.themeParams?.secondary_bg_color) document.body.style.background = w.themeParams.secondary_bg_color
  }, [])
  useEffect(() => {
    if (!tg) return
    const back = () => history.back()
    r[0] ? tg.BackButton.show() : tg.BackButton.hide()
    tg.BackButton.onClick(back)
    return () => tg.BackButton.offClick(back)
  }, [tg, r.join('/')])

  useEffect(() => { if (r[0] === 'auth' && r[2]) localStorage.setItem('synqr_ref', r[2]) }, [r.join('/')])
  useEffect(() => { const c = localStorage.getItem('synqr_ref'); if (sb && user && c) { localStorage.removeItem('synqr_ref'); run(sb.rpc('use_referral', { p_code: c })).catch(() => {}) } }, [user?.id])
  const out = async () => { if (sb) await sb.auth.signOut(); else { localStorage.removeItem('synqr_session'); setUser(null) } go('') }
  const need = (role: string) => !user ? <div className={card}>Войдите, чтобы продолжить. <button className={pri + ' ml-2'} onClick={() => go('auth')}>Войти</button></div> : user.role !== role ? <div className={card}>Нет доступа к этому разделу.</div> : null

  let page: any
  if (!st.ready) page = <Empty t="Загрузка…" />
  else if (r[0] === 'b') page = <Biz db={db} save={save} user={user} slug={r[1]} src={r[2]} />
  else if (r[0] === 'auth') page = <Auth db={db} save={save} setUser={setUser} pre={r[1]} />
  else if (r[0] === 'cab') page = need('BUSINESS') || <Cab db={db} save={save} user={user} />
  else if (r[0] === 'me') page = need('CLIENT') || <Me db={db} save={save} user={user} />
  else if (r[0] === 'admin') page = need('ADMIN') || <Admin db={db} save={save} />
  else if (r[0] === 'promo') page = <Promo db={db} user={user} />
  else if (r[0] === 'wallet') page = !user ? need('X') : user.role === 'ADMIN' ? need('X') : <Wallet db={db} user={user} />
  else if (r[0] === 'qr') page = !user ? need('X') : user.role === 'ADMIN' ? need('X') : <QRSection db={db} user={user} />
  else page = <Home db={db} user={user} all={r[0] === 'catalog'} />

  const mine = user?.role === 'BUSINESS' ? ['cab', 'Кабинет'] : user?.role === 'ADMIN' ? ['admin', 'Админ'] : ['me', 'Профиль']
  const unread = user ? db.notes.filter((n: any) => n.userId === user.id && !n.read).length : 0
  const nav = (p: string, l: any) => <a href={'#/' + p} className={'text-[13px] font-semibold ' + (r[0] === p ? 'text-brand' : 'text-slate-500')}>{l}</a>
  return (
    <div className="min-h-screen max-w-xl mx-auto pb-24">
      {!sb && <div className="bg-amber-100 text-amber-900 text-xs px-4 py-2">Демо-режим: вход и данные работают только в этом браузере, это не серверная авторизация и не база данных.</div>}
      {st.err && <div className="bg-red-100 text-red-800 text-sm px-4 py-2 flex justify-between"><span>{st.err}</span><button onClick={st.clear}>✕</button></div>}
      <header className="px-4 pt-4 pb-2 flex items-center justify-between">
        <a href="#/" className="text-2xl font-black tracking-tight"><span className="text-ink">SYN</span><span className="text-brand">Q</span><span className="text-aqua">R</span></a>
        {user && <button className="text-sm text-slate-500" onClick={out}>Выйти</button>}
      </header>
      <main className="px-4 space-y-4">{page}</main>
      <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-slate-200 flex justify-around py-3 max-w-xl mx-auto" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        {nav('', 'Главная')}
        {!user ? <>{nav('catalog', 'Каталог')}{nav('promo', 'Акции')}{nav('auth', 'Войти')}</> : user.role === 'ADMIN' ? <>{nav('promo', 'Акции')}{nav(mine[0], mine[1])}</> : <>{nav('promo', 'Акции')}{nav('qr', 'QR')}{nav('wallet', 'SYNQRE')}{nav(mine[0], mine[1] + (unread ? ' (' + unread + ')' : ''))}</>}
      </nav>
    </div>
  )
}

function Auth({ db, save, setUser, pre }: any) {
  const [mode, setMode] = useState(pre ? 'register' : 'login')
  const [f, setF] = useState<any>({ email: '', pass: '', name: '', role: pre === 'business' ? 'BUSINESS' : 'CLIENT', company: '', cat: db.cats[0], city: '', addr: '', phone: '', desc: '' })
  const [msg, setMsg] = useState('')
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  const done = (u: any) => { setUser(u); go(u.role === 'BUSINESS' ? 'cab' : u.role === 'ADMIN' ? 'admin' : '') }
  const mkBiz = (id: string) => save((d: any) => { if (!d.biz.some((b: any) => b.owner === id)) d.biz.push(newBiz(id, { name: f.company.trim(), cat: f.cat, city: f.city.trim(), addr: f.addr, phone: f.phone, desc: f.desc, ownerName: f.name })) })

  const submit = async () => {
    setMsg('')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setMsg('Введите корректный email')
    if (mode === 'reset') {
      if (!sb) return setMsg('В демо-режиме восстановление пароля недоступно. Подключите Supabase.')
      const { error } = await sb.auth.resetPasswordForEmail(f.email)
      return setMsg(error ? error.message : 'Письмо со ссылкой отправлено на почту.')
    }
    if (f.pass.length < 6) return setMsg('Пароль — минимум 6 символов')
    const reg = mode === 'register', biz = reg && f.role === 'BUSINESS'
    if (reg && f.name.trim().length < 2) return setMsg('Введите имя')
    if (biz && (f.company.trim().length < 2 || !f.city.trim() || f.phone.trim().length < 6 || f.desc.trim().length < 10)) return setMsg('Заполните название компании, город, телефон и описание (от 10 символов)')
    try {
      if (sb) {
        const res: any = !reg ? await sb.auth.signInWithPassword({ email: f.email, password: f.pass })
          : await sb.auth.signUp({ email: f.email, password: f.pass, options: { data: { name: f.name, role: f.role } } })
        if (res.error) return setMsg(res.error.message)
        if (!res.data.session) return setMsg('Проверьте почту и подтвердите email, затем войдите.')
        if (biz) mkBiz(res.data.user.id)
        return done(mapU(res.data.user))
      }
      let u = db.users.find((x: any) => x.email === f.email)
      if (!reg) { if (!u || u.pass !== f.pass) return setMsg('Неверный email или пароль') }
      else {
        if (u) return setMsg('Этот email уже зарегистрирован')
        u = { id: uid(), email: f.email, pass: f.pass, name: f.name, role: biz ? 'BUSINESS' : 'CLIENT' }
        save((d: any) => d.users.push(u)); if (biz) mkBiz(u.id)
      }
      localStorage.setItem('synqr_session', u.id); done(u)
    } catch (e: any) { setMsg(e.message) }
  }

  return (
    <div className={card + ' space-y-3'}>
      <h1 className="text-xl font-bold">{mode === 'login' ? 'Вход' : mode === 'register' ? 'Регистрация' : 'Восстановление пароля'}</h1>
      {mode === 'register' && <div className="flex gap-2"><Pill on={f.role === 'CLIENT'} onClick={() => setF({ ...f, role: 'CLIENT' })}>Я клиент</Pill><Pill on={f.role === 'BUSINESS'} onClick={() => setF({ ...f, role: 'BUSINESS' })}>Я предприниматель</Pill></div>}
      {mode === 'register' && <Field l={f.role === 'BUSINESS' ? 'Имя владельца' : 'Имя'} value={f.name} onChange={set('name')} />}
      <Field l="Email" type="email" value={f.email} onChange={set('email')} />
      {mode !== 'reset' && <Field l="Пароль" type="password" value={f.pass} onChange={set('pass')} />}
      {mode === 'register' && f.role === 'BUSINESS' && <>
        <Field l="Название компании" value={f.company} onChange={set('company')} />
        <label className="block"><span className="text-xs text-slate-500">Категория</span><select className={inp} value={f.cat} onChange={set('cat')}>{db.cats.map((c: string) => <option key={c}>{c}</option>)}</select></label>
        <Field l="Город" value={f.city} onChange={set('city')} /><Field l="Телефон" value={f.phone} onChange={set('phone')} />
        <Field l="Адрес (необязательно)" value={f.addr} onChange={set('addr')} /><Area l="Описание компании" value={f.desc} onChange={set('desc')} />
        <p className="text-xs text-slate-500">После регистрации компания получит статус «На проверке» и появится в каталоге после одобрения администратором.</p>
      </>}
      {msg && <p className={'text-sm ' + (msg.startsWith('Письмо') ? 'text-aqua' : 'text-red-600')}>{msg}</p>}
      <button className={pri + ' w-full'} onClick={submit}>{mode === 'login' ? 'Войти' : mode === 'register' ? 'Создать аккаунт' : 'Отправить письмо'}</button>
      <div className="flex justify-between text-sm text-brand">
        <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Создать аккаунт' : 'Уже есть аккаунт'}</button>
        <button onClick={() => setMode('reset')}>Забыли пароль?</button>
      </div>
      {!sb && <p className="text-xs text-slate-400">Демо: biz@synqr.demo / demo123 (предприниматель), admin@synqr.demo / admin123 (админ).</p>}
    </div>
  )
}

function BizCard({ b, db }: any) {
  const live = (t: string) => t && new Date(t) > new Date(), td = new Date().toISOString().slice(0, 10), hasPromo = (db.promotions || []).some((p: any) => p.bizId === b.id && p.status === 'active' && p.start <= td && p.end >= td), rt = rating(db, b.id), prices = b.services.filter((s: any) => s.active).map((s: any) => s.price)
  return <a href={'#/b/' + b.slug} className={card + ' flex gap-3 items-center block'}><Logo b={b} /><div className="min-w-0"><div className="font-bold truncate">{b.name}{live(b.boostUntil) && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-brand/10 text-brand align-middle">Продвигается</span>}{hasPromo && <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-aqua/15 text-aqua align-middle">Акция</span>}</div><div className="text-xs text-slate-500">{b.cat} · {b.city}</div><div className="text-xs mt-1 text-brand">{prices.length ? 'от ' + rub(Math.min(...prices)) : 'Услуги не добавлены'}{rt.n > 0 && <span className="ml-2 text-amber-600">★ {rt.avg.toFixed(1)} ({rt.n})</span>}</div></div></a>
}

function Home({ db, user, all }: any) {
  const [q, setQ] = useState(''), [c, setC] = useState(''), [city, setCity] = useState(''), [sort, setSort] = useState('pop')
  const ok = db.biz.filter((b: any) => b.status === 'approved')
  const cities = [...new Set(ok.map((b: any) => b.city))] as string[]
  const boosted = (b: any) => b.boostUntil && new Date(b.boostUntil) > new Date() ? 1 : 0
  const cnt = (b: any) => db.bookings.filter((x: any) => x.bizId === b.id).length
  const list = ok.filter((b: any) => (!c || b.cat === c) && (!city || b.city === city) && b.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a: any, b: any) => boosted(b) - boosted(a) || (sort === 'rate' ? rating(db, b.id).avg - rating(db, a.id).avg : sort === 'name' ? a.name.localeCompare(b.name) : cnt(b) - cnt(a)))
  const filtering = all || q || c
  return <>
    <section className="rounded-3xl bg-gradient-to-br from-brand to-aqua text-white p-6">
      <h1 className="text-2xl font-black leading-tight">ONE QR.<br />ONE BUSINESS ECOSYSTEM.</h1>
      <p className="text-white/80 text-sm mt-1">Найдите бизнес и запишитесь онлайн за минуту.</p>
      <input className={inp + ' mt-4 text-ink'} placeholder="Поиск по названию" value={q} onChange={(e) => setQ(e.target.value)} />
    </section>
    {!user && <div className="grid grid-cols-2 gap-3"><a href="#/auth/client" className={card + ' text-center font-bold text-brand'}>Я клиент</a><a href="#/auth/business" className={card + ' text-center font-bold text-brand'}>Я предприниматель</a></div>}
    <div className="flex gap-2 overflow-x-auto pb-1"><Pill on={!c} onClick={() => setC('')}>Все</Pill>{db.cats.map((x: string) => <Pill key={x} on={c === x} onClick={() => setC(x)}>{x}</Pill>)}</div>
    {all && <div className="flex gap-2"><select className={inp} value={city} onChange={(e) => setCity(e.target.value)}><option value="">Все города</option>{cities.map((x) => <option key={x}>{x}</option>)}</select><select className={inp} value={sort} onChange={(e) => setSort(e.target.value)}><option value="pop">Популярные</option><option value="rate">По рейтингу</option><option value="name">По названию</option></select></div>}
    {filtering ? (list.length ? list.map((b: any) => <BizCard key={b.id} b={b} db={db} />) : <Empty t="Ничего не найдено. Измените запрос или фильтры." />) : <>
      <h2 className="font-bold">Популярные компании</h2>{list.slice(0, 3).map((b: any) => <BizCard key={b.id} b={b} db={db} />)}
      <h2 className="font-bold">Новые компании</h2>{ok.slice().reverse().slice(0, 3).map((b: any) => <BizCard key={b.id} b={b} db={db} />)}
      <a href="#/catalog" className={sec + ' block text-center'}>Весь каталог</a>
    </>}
  </>
}
