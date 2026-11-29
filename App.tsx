import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { QRCodeSVG } from 'qrcode.react'

// ---------- Конфиг ----------
const env = (import.meta as any).env
const sb = env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY) : null
const CATS = ['Салоны красоты', 'Автосервисы', 'Образование', 'Спорт', 'Частные специалисты', 'Ремонт']
const ST: any = { pending: 'Ожидает', confirmed: 'Подтверждена', rejected: 'Отклонена', cancelled: 'Отменена', done: 'Выполнена' }
const BS: any = { pending: 'На модерации', approved: 'Опубликован', rejected: 'Отклонён', blocked: 'Заблокирован' }
const uid = () => Math.random().toString(36).slice(2, 10)
const rub = (n: number) => Number(n).toLocaleString('ru-RU') + ' ₽'
const m2t = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
const t2m = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const go = (p: string) => { location.hash = '#/' + p }

// ---------- Стили ----------
const card = 'bg-white rounded-2xl border border-slate-100 shadow-sm p-4'
const btn = 'px-4 py-2.5 rounded-xl font-semibold text-sm transition active:scale-95 disabled:opacity-50'
const pri = btn + ' bg-brand text-white'
const sec = btn + ' bg-white border border-slate-200 text-ink'
const dng = btn + ' bg-red-50 text-red-600'
const inp = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand/30'
const Field = ({ l, ...p }: any) => <label className="block"><span className="text-xs text-slate-500">{l}</span><input className={inp} {...p} /></label>
const Pill = ({ on, ...p }: any) => <button {...p} className={'px-3 py-1.5 rounded-full text-sm whitespace-nowrap ' + (on ? 'bg-brand text-white' : 'bg-white border border-slate-200')} />

// ---------- Демо-хранилище (данные только в браузере) ----------
const seed = () => ({
  users: [
    { id: 'u-admin', email: 'admin@synqr.demo', pass: 'admin123', name: 'Администратор', role: 'ADMIN' },
    { id: 'u-biz', email: 'biz@synqr.demo', pass: 'demo123', name: 'Мария (демо)', role: 'BUSINESS' },
  ],
  biz: [
    { id: 'b1', owner: 'u-biz', slug: 'barber-no1', name: 'Барбершоп №1', cat: CATS[0], desc: 'Стрижки, бритьё и уход за бородой.', addr: 'Москва, ул. Тверская, 10', phone: '+7 900 000-00-01', open: '10:00', close: '20:00', img: '', status: 'approved', services: [{ id: 's1', name: 'Мужская стрижка', price: 1200, min: 60 }, { id: 's2', name: 'Борода', price: 700, min: 30 }] },
    { id: 'b2', owner: 'seed', slug: 'avto-pro', name: 'АвтоПро', cat: CATS[1], desc: 'Диагностика и ремонт легковых авто.', addr: 'Казань, ул. Баумана, 5', phone: '+7 900 000-00-02', open: '09:00', close: '18:00', img: '', status: 'approved', services: [{ id: 's3', name: 'Замена масла', price: 2500, min: 60 }, { id: 's4', name: 'Диагностика', price: 1500, min: 90 }] },
  ],
  bookings: [] as any[],
  fav: {} as any,
})
const KEY = 'synqr_demo_v1'
function useDB() {
  const [db, setDb] = useState<any>(() => { try { return JSON.parse(localStorage.getItem(KEY) || '') } catch { return seed() } })
  const save = (fn: (d: any) => void) => setDb((p: any) => { const n = structuredClone(p); fn(n); localStorage.setItem(KEY, JSON.stringify(n)); return n })
  return [db, save] as const
}
const useRoute = () => {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => { const f = () => setH(location.hash || '#/'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return h.slice(2).split('/')
}
const mapU = (u: any) => !u ? null : { id: u.id, email: u.email, name: u.user_metadata?.name || u.email, role: u.app_metadata?.role === 'ADMIN' ? 'ADMIN' : u.user_metadata?.role === 'BUSINESS' ? 'BUSINESS' : 'CLIENT' }

// ---------- Приложение ----------
export default function App() {
  const [db, save] = useDB()
  const [user, setUser] = useState<any>(null)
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

  useEffect(() => { // Telegram Mini App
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

  const out = async () => { if (sb) await sb.auth.signOut(); else { localStorage.removeItem('synqr_session'); setUser(null) } go('') }
  const need = (role: string) => !user ? <div className={card}>Войдите, чтобы продолжить. <button className={pri + ' ml-2'} onClick={() => go('auth')}>Войти</button></div> : user.role !== role ? <div className={card}>Нет доступа к этому разделу.</div> : null

  let page: any
  if (r[0] === 'b') page = <Biz db={db} save={save} user={user} slug={r[1]} />
  else if (r[0] === 'auth') page = <Auth db={db} save={save} setUser={setUser} />
  else if (r[0] === 'cab') page = need('BUSINESS') || <Cab db={db} save={save} user={user} />
  else if (r[0] === 'me') page = need('CLIENT') || <Me db={db} save={save} user={user} />
  else if (r[0] === 'admin') page = need('ADMIN') || <Admin db={db} save={save} />
  else page = <Home db={db} />

  const mine = user?.role === 'BUSINESS' ? ['cab', 'Кабинет'] : user?.role === 'ADMIN' ? ['admin', 'Админ'] : ['me', 'Записи']
  return (
    <div className="min-h-screen max-w-xl mx-auto pb-24">
      {!sb && <div className="bg-amber-100 text-amber-900 text-xs px-4 py-2">Демо-режим: вход и данные работают только в этом браузере, это не серверная авторизация.</div>}
      <header className="px-4 pt-4 pb-2 flex items-center justify-between">
        <a href="#/" className="text-2xl font-black tracking-tight bg-gradient-to-r from-brand to-aqua bg-clip-text text-transparent">SYNQR</a>
        {user && <button className="text-sm text-slate-500" onClick={out}>Выйти</button>}
      </header>
      <main className="px-4 space-y-4">{page}</main>
      <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-slate-200 flex justify-around py-3 max-w-xl mx-auto" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <a href="#/" className={'text-sm font-semibold ' + (!r[0] ? 'text-brand' : 'text-slate-500')}>Каталог</a>
        {user ? <a href={'#/' + mine[0]} className={'text-sm font-semibold ' + (r[0] === mine[0] ? 'text-brand' : 'text-slate-500')}>{mine[1]}</a>
          : <a href="#/auth" className={'text-sm font-semibold ' + (r[0] === 'auth' ? 'text-brand' : 'text-slate-500')}>Войти</a>}
      </nav>
    </div>
  )
}

// ---------- Вход / регистрация ----------
function Auth({ db, save, setUser }: any) {
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ email: '', pass: '', name: '', role: 'CLIENT' })
  const [msg, setMsg] = useState('')
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  const done = (u: any) => { setUser(u); go(u.role === 'BUSINESS' ? 'cab' : u.role === 'ADMIN' ? 'admin' : '') }

  const submit = async () => {
    setMsg('')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setMsg('Введите корректный email')
    if (mode === 'reset') {
      if (!sb) return setMsg('В демо-режиме восстановление пароля недоступно. Подключите Supabase.')
      const { error } = await sb.auth.resetPasswordForEmail(f.email)
      return setMsg(error ? error.message : 'Письмо со ссылкой отправлено на почту.')
    }
    if (f.pass.length < 6) return setMsg('Пароль — минимум 6 символов')
    if (mode === 'register' && f.name.trim().length < 2) return setMsg('Введите имя')
    try {
      if (sb) {
        const res: any = mode === 'login'
          ? await sb.auth.signInWithPassword({ email: f.email, password: f.pass })
          : await sb.auth.signUp({ email: f.email, password: f.pass, options: { data: { name: f.name, role: f.role } } })
        if (res.error) return setMsg(res.error.message)
        if (!res.data.session) return setMsg('Проверьте почту и подтвердите email, затем войдите.')
        return done(mapU(res.data.user))
      }
      let u = db.users.find((x: any) => x.email === f.email)
      if (mode === 'login') { if (!u || u.pass !== f.pass) return setMsg('Неверный email или пароль') }
      else {
        if (u) return setMsg('Этот email уже зарегистрирован')
        u = { id: uid(), email: f.email, pass: f.pass, name: f.name, role: f.role === 'BUSINESS' ? 'BUSINESS' : 'CLIENT' }
        save((d: any) => d.users.push(u))
      }
      localStorage.setItem('synqr_session', u.id); done(u)
    } catch (e: any) { setMsg(e.message) }
  }

  return (
    <div className={card + ' space-y-3'}>
      <h1 className="text-xl font-bold">{mode === 'login' ? 'Вход' : mode === 'register' ? 'Регистрация' : 'Восстановление пароля'}</h1>
      {mode === 'register' && <>
        <Field l="Имя" value={f.name} onChange={set('name')} />
        <div className="flex gap-2"><Pill on={f.role === 'CLIENT'} onClick={() => setF({ ...f, role: 'CLIENT' })}>Я клиент</Pill><Pill on={f.role === 'BUSINESS'} onClick={() => setF({ ...f, role: 'BUSINESS' })}>Я предприниматель</Pill></div>
      </>}
      <Field l="Email" type="email" value={f.email} onChange={set('email')} />
      {mode !== 'reset' && <Field l="Пароль" type="password" value={f.pass} onChange={set('pass')} />}
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <button className={pri + ' w-full'} onClick={submit}>{mode === 'login' ? 'Войти' : mode === 'register' ? 'Создать аккаунт' : 'Отправить письмо'}</button>
      <div className="flex justify-between text-sm text-brand">
        <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Создать аккаунт' : 'Уже есть аккаунт'}</button>
        <button onClick={() => setMode('reset')}>Забыли пароль?</button>
      </div>
      {!sb && <p className="text-xs text-slate-400">Демо: biz@synqr.demo / demo123 (предприниматель), admin@synqr.demo / admin123 (админ).</p>}
    </div>
  )
}

// ---------- Каталог ----------
function Home({ db }: any) {
  const [q, setQ] = useState(''), [c, setC] = useState('')
  const list = db.biz.filter((b: any) => b.status === 'approved' && (!c || b.cat === c) && b.name.toLowerCase().includes(q.toLowerCase()))
  return <>
    <section className="rounded-3xl bg-gradient-to-br from-brand to-aqua text-white p-6">
      <h1 className="text-2xl font-black leading-tight">Один QR. Вся запись.</h1>
      <p className="text-white/80 text-sm mt-1">Найдите бизнес и запишитесь онлайн за минуту.</p>
      <input className={inp + ' mt-4 text-ink'} placeholder="Поиск по названию" value={q} onChange={(e) => setQ(e.target.value)} />
    </section>
    <div className="flex gap-2 overflow-x-auto pb-1"><Pill on={!c} onClick={() => setC('')}>Все</Pill>{CATS.map((x) => <Pill key={x} on={c === x} onClick={() => setC(x)}>{x}</Pill>)}</div>
    {list.length === 0 && <p className={card + ' text-slate-500 text-sm'}>Ничего не найдено. Измените запрос или категорию.</p>}
    {list.map((b: any) => <a key={b.id} href={'#/b/' + b.slug} className={card + ' flex gap-3 items-center block'}><Logo b={b} /><div className="min-w-0"><div className="font-bold truncate">{b.name}</div><div className="text-xs text-slate-500">{b.cat} · {b.addr}</div><div className="text-xs text-brand mt-1">от {rub(Math.min(...b.services.map((s: any) => s.price), 1e9) === 1e9 ? 0 : Math.min(...b.services.map((s: any) => s.price)))}</div></div></a>)}
  </>
}
const Logo = ({ b, big }: any) => b.img ? <img src={b.img} className={(big ? 'w-full h-40' : 'w-14 h-14') + ' rounded-2xl object-cover'} /> : <div className={(big ? 'w-full h-40 text-5xl' : 'w-14 h-14 text-xl') + ' rounded-2xl bg-gradient-to-br from-brand to-aqua text-white font-black flex items-center justify-center shrink-0'}>{b.name[0]}</div>

// ---------- Страница бизнеса и запись ----------
function Biz({ db, save, user, slug }: any) {
  const b = db.biz.find((x: any) => x.slug === slug)
  const [svc, setSvc] = useState<any>(null), [date, setDate] = useState(today()), [time, setTime] = useState(''), [res, setRes] = useState('')
  if (!b || (b.status !== 'approved' && b.owner !== user?.id && user?.role !== 'ADMIN')) return <p className={card}>Бизнес не найден или ещё не опубликован.</p>
  const link = location.origin + location.pathname + '#/b/' + b.slug
  const slots: string[] = []
  if (svc && date) {
    const taken = db.bookings.filter((x: any) => x.bizId === b.id && x.date === date && ['pending', 'confirmed'].includes(x.status)).map((x: any) => [t2m(x.time), t2m(x.time) + x.min])
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes()
    for (let s = t2m(b.open); s + svc.min <= t2m(b.close); s += 30)
      if (!(date === today() && s <= nowM) && !taken.some(([a, e]: number[]) => s < e && s + svc.min > a)) slots.push(m2t(s))
  }
  const fav = (db.fav[user?.id] || []).includes(b.id)
  const toggleFav = () => user ? save((d: any) => { const a = d.fav[user.id] || []; d.fav[user.id] = fav ? a.filter((i: string) => i !== b.id) : [...a, b.id] }) : go('auth')
  const book = () => {
    if (!user) return go('auth')
    if (!svc || !slots.includes(time)) return setRes('Выберите услугу, дату и свободное время.')
    save((d: any) => d.bookings.push({ id: uid(), bizId: b.id, svcName: svc.name, price: svc.price, min: svc.min, clientId: user.id, clientName: user.name, date, time, status: 'pending' }))
    setRes('Заявка отправлена. Статус смотрите в разделе «Записи».'); setSvc(null); setTime('')
  }
  return <>
    <Logo b={b} big />
    <div className="flex justify-between items-start"><div><h1 className="text-2xl font-black">{b.name}</h1><p className="text-sm text-slate-500">{b.cat}</p></div><button className={sec} onClick={toggleFav}>{fav ? '★ В избранном' : '☆ В избранное'}</button></div>
    <p className="text-sm">{b.desc}</p>
    <div className={card + ' text-sm space-y-1'}><div>📍 {b.addr}</div><div>📞 {b.phone}</div><div>🕒 Ежедневно {b.open}–{b.close}</div></div>
    <div className={card + ' space-y-2'}>
      <h2 className="font-bold">Услуги</h2>
      {b.services.length === 0 && <p className="text-sm text-slate-500">Услуги пока не добавлены.</p>}
      {b.services.map((s: any) => <button key={s.id} onClick={() => { setSvc(s); setTime(''); setRes('') }} className={'w-full flex justify-between text-left p-3 rounded-xl border ' + (svc?.id === s.id ? 'border-brand bg-brand/5' : 'border-slate-200')}><span>{s.name}<span className="block text-xs text-slate-500">{s.min} мин</span></span><b>{rub(s.price)}</b></button>)}
    </div>
    {svc && <div className={card + ' space-y-3'}>
      <h2 className="font-bold">Запись: {svc.name}</h2>
      <Field l="Дата" type="date" min={today()} value={date} onChange={(e: any) => { setDate(e.target.value); setTime('') }} />
      {slots.length === 0 ? <p className="text-sm text-slate-500">На эту дату нет свободного времени.</p> : <div className="flex flex-wrap gap-2">{slots.map((t) => <Pill key={t} on={t === time} onClick={() => setTime(t)}>{t}</Pill>)}</div>}
      <button className={pri + ' w-full'} onClick={book}>{user ? 'Записаться' : 'Войти и записаться'}</button>
    </div>}
    {res && <p className={card + ' text-sm text-brand'}>{res}</p>}
    <div className={card + ' flex flex-col items-center gap-2'}><QRCodeSVG value={link} size={150} fgColor="#101828" /><p className="text-xs text-slate-500 break-all text-center">{link}</p><button className={sec} onClick={() => navigator.clipboard?.writeText(link)}>Скопировать ссылку</button></div>
  </>
}

// ---------- Кабинет предпринимателя ----------
function Cab({ db, save, user }: any) {
  const mine = db.biz.find((b: any) => b.owner === user.id)
  const [tab, setTab] = useState('info'), [err, setErr] = useState(''), [sel, setSel] = useState('')
  const [f, setF] = useState<any>(mine || { name: '', cat: CATS[0], desc: '', addr: '', phone: '', open: '09:00', close: '18:00', img: '' })
  const [ns, setNs] = useState({ name: '', price: '', min: '' })
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })

  const saveBiz = () => {
    if (f.name.trim().length < 2) return setErr('Введите название')
    if (!f.phone.trim() || !f.addr.trim()) return setErr('Укажите телефон и адрес')
    if (t2m(f.close) <= t2m(f.open)) return setErr('Время закрытия должно быть позже открытия')
    setErr('')
    const v = { name: f.name, cat: f.cat, desc: f.desc, addr: f.addr, phone: f.phone, open: f.open, close: f.close, img: f.img }
    save((d: any) => { const x = d.biz.find((b: any) => b.owner === user.id); x ? Object.assign(x, v) : d.biz.push({ id: uid(), owner: user.id, slug: uid(), services: [], status: 'pending', ...v }) })
    setErr('Сохранено')
  }
  const addSvc = () => {
    if (ns.name.trim().length < 2 || !(+ns.price >= 0) || ns.price === '' || !(+ns.min > 0)) return setErr('Заполните название, цену и длительность (мин)')
    setErr(''); save((d: any) => d.biz.find((b: any) => b.owner === user.id).services.push({ id: uid(), name: ns.name, price: +ns.price, min: +ns.min })); setNs({ name: '', price: '', min: '' })
  }
  const setSt = (id: string, st: string) => save((d: any) => { d.bookings.find((x: any) => x.id === id).status = st })
  const bk = mine ? db.bookings.filter((x: any) => x.bizId === mine.id).sort((a: any, b: any) => (b.date + b.time).localeCompare(a.date + a.time)) : []

  const form = <div className={card + ' space-y-3'}>
    <Field l="Название" value={f.name} onChange={set('name')} />
    <label className="block"><span className="text-xs text-slate-500">Категория</span><select className={inp} value={f.cat} onChange={set('cat')}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
    <label className="block"><span className="text-xs text-slate-500">Описание</span><textarea className={inp} rows={3} value={f.desc} onChange={set('desc')} /></label>
    <Field l="Адрес" value={f.addr} onChange={set('addr')} /><Field l="Телефон" value={f.phone} onChange={set('phone')} />
    <div className="flex gap-2"><Field l="Открытие" type="time" value={f.open} onChange={set('open')} /><Field l="Закрытие" type="time" value={f.close} onChange={set('close')} /></div>
    <Field l="Ссылка на изображение (необязательно)" value={f.img} onChange={set('img')} />
    {err && <p className={'text-sm ' + (err === 'Сохранено' ? 'text-aqua' : 'text-red-600')}>{err}</p>}
    <button className={pri + ' w-full'} onClick={saveBiz}>{mine ? 'Сохранить' : 'Создать бизнес и отправить на модерацию'}</button>
  </div>
  if (!mine) return <><h1 className="text-xl font-bold">Создайте свой бизнес</h1>{form}</>

  const link = location.origin + location.pathname + '#/b/' + mine.slug
  return <>
    <div className="flex justify-between items-center"><h1 className="text-xl font-bold">{mine.name}</h1><span className="text-xs px-2 py-1 rounded-full bg-slate-100">{BS[mine.status]}</span></div>
    {mine.status !== 'approved' && <p className="text-sm text-amber-700 bg-amber-50 rounded-xl p-3">Бизнес виден клиентам только после одобрения администратором.</p>}
    <div className="flex gap-2 overflow-x-auto">{[['info', 'Бизнес'], ['svc', 'Услуги'], ['bk', 'Записи (' + bk.length + ')'], ['pg', 'Страница']].map(([k, l]) => <Pill key={k} on={tab === k} onClick={() => { setTab(k); setErr('') }}>{l}</Pill>)}</div>
    {tab === 'info' && form}
    {tab === 'svc' && <>
      <div className={card + ' space-y-2'}><Field l="Название услуги" value={ns.name} onChange={(e: any) => setNs({ ...ns, name: e.target.value })} /><div className="flex gap-2"><Field l="Цена, ₽" type="number" value={ns.price} onChange={(e: any) => setNs({ ...ns, price: e.target.value })} /><Field l="Минут" type="number" value={ns.min} onChange={(e: any) => setNs({ ...ns, min: e.target.value })} /></div>{err && <p className="text-sm text-red-600">{err}</p>}<button className={pri + ' w-full'} onClick={addSvc}>Добавить услугу</button></div>
      {mine.services.map((s: any) => <div key={s.id} className={card + ' flex justify-between items-center'}><div><b>{s.name}</b><div className="text-xs text-slate-500">{rub(s.price)} · {s.min} мин</div></div><button className={dng} onClick={() => save((d: any) => { const x = d.biz.find((b: any) => b.owner === user.id); x.services = x.services.filter((i: any) => i.id !== s.id) })}>Удалить</button></div>)}
    </>}
    {tab === 'bk' && <>
      {bk.length === 0 && <p className={card + ' text-sm text-slate-500'}>Записей пока нет. Поделитесь ссылкой или QR-кодом на вкладке «Страница».</p>}
      {bk.map((x: any) => <div key={x.id} className={card + ' space-y-2'}>
        <button className="w-full flex justify-between text-left" onClick={() => setSel(sel === x.id ? '' : x.id)}><span><b>{x.date} {x.time}</b><span className="block text-sm">{x.svcName}</span></span><span className="text-xs px-2 py-1 rounded-full bg-slate-100 h-fit">{ST[x.status]}</span></button>
        {sel === x.id && <div className="text-sm text-slate-600">Клиент: {x.clientName}<br />Стоимость: {rub(x.price)} · {x.min} мин</div>}
        <div className="flex gap-2">
          {x.status === 'pending' && <><button className={pri} onClick={() => setSt(x.id, 'confirmed')}>Подтвердить</button><button className={dng} onClick={() => setSt(x.id, 'rejected')}>Отклонить</button></>}
          {x.status === 'confirmed' && <><button className={pri} onClick={() => setSt(x.id, 'done')}>Выполнена</button><button className={dng} onClick={() => setSt(x.id, 'cancelled')}>Отменить</button></>}
        </div></div>)}
    </>}
    {tab === 'pg' && <div className={card + ' flex flex-col items-center gap-3'}><QRCodeSVG value={link} size={180} fgColor="#101828" /><p className="text-xs break-all text-center text-slate-500">{link}</p><div className="flex gap-2"><button className={sec} onClick={() => navigator.clipboard?.writeText(link)}>Скопировать</button><a className={pri} href={'#/b/' + mine.slug}>Как видит клиент</a></div></div>}
  </>
}

// ---------- Профиль клиента ----------
function Me({ db, save, user }: any) {
  const all = db.bookings.filter((x: any) => x.clientId === user.id).sort((a: any, b: any) => (b.date + b.time).localeCompare(a.date + a.time))
  const act = all.filter((x: any) => ['pending', 'confirmed'].includes(x.status)), hist = all.filter((x: any) => !act.includes(x))
  const name = (id: string) => db.biz.find((b: any) => b.id === id)?.name
  const Row = ({ x, c }: any) => <div className={card + ' flex justify-between items-center'}><div><b>{name(x.bizId)}</b><div className="text-sm">{x.svcName} · {x.date} {x.time}</div><div className="text-xs text-slate-500">{ST[x.status]} · {rub(x.price)}</div></div>{c && <button className={dng} onClick={() => save((d: any) => { d.bookings.find((i: any) => i.id === x.id).status = 'cancelled' })}>Отменить</button>}</div>
  const favs = db.biz.filter((b: any) => (db.fav[user.id] || []).includes(b.id))
  return <>
    <div className={card}><b>{user.name}</b><div className="text-sm text-slate-500">{user.email}</div></div>
    <h2 className="font-bold">Мои записи</h2>{act.length ? act.map((x: any) => <Row key={x.id} x={x} c />) : <p className="text-sm text-slate-500">Активных записей нет. <a className="text-brand" href="#/">Выбрать бизнес</a></p>}
    <h2 className="font-bold">История</h2>{hist.length ? hist.map((x: any) => <Row key={x.id} x={x} />) : <p className="text-sm text-slate-500">История пуста.</p>}
    <h2 className="font-bold">Избранное</h2>{favs.length ? favs.map((b: any) => <a key={b.id} href={'#/b/' + b.slug} className={card + ' block'}>{b.name}</a>) : <p className="text-sm text-slate-500">Добавьте бизнесы в избранное на их страницах.</p>}
  </>
}

// ---------- Администратор ----------
function Admin({ db, save }: any) {
  const [tab, setTab] = useState('biz')
  const setB = (id: string, st: string) => save((d: any) => { d.biz.find((b: any) => b.id === id).status = st })
  return <>
    <h1 className="text-xl font-bold">Администрирование</h1>
    <div className="flex gap-2">{[['biz', 'Бизнесы'], ['usr', 'Пользователи'], ['bk', 'Записи']].map(([k, l]) => <Pill key={k} on={tab === k} onClick={() => setTab(k)}>{l}</Pill>)}</div>
    {tab === 'biz' && db.biz.map((b: any) => <div key={b.id} className={card + ' space-y-2'}><div className="flex justify-between"><b>{b.name}</b><span className="text-xs px-2 py-1 rounded-full bg-slate-100">{BS[b.status]}</span></div><div className="flex gap-2 flex-wrap">
      {b.status !== 'approved' && b.status !== 'blocked' && <button className={pri} onClick={() => setB(b.id, 'approved')}>Одобрить</button>}
      {b.status === 'pending' && <button className={dng} onClick={() => setB(b.id, 'rejected')}>Отклонить</button>}
      {b.status === 'approved' && <button className={dng} onClick={() => setB(b.id, 'blocked')}>Заблокировать</button>}
      {b.status === 'blocked' && <button className={sec} onClick={() => setB(b.id, 'approved')}>Разблокировать</button>}</div></div>)}
    {tab === 'usr' && db.users.map((u: any) => <div key={u.id} className={card}><b>{u.name}</b><div className="text-xs text-slate-500">{u.email} · {u.role}</div></div>)}
    {tab === 'bk' && (db.bookings.length ? db.bookings.map((x: any) => <div key={x.id} className={card + ' text-sm'}><b>{db.biz.find((b: any) => b.id === x.bizId)?.name}</b> · {x.svcName}<div className="text-xs text-slate-500">{x.date} {x.time} · {x.clientName} · {ST[x.status]}</div></div>) : <p className="text-sm text-slate-500">Записей пока нет.</p>)}
  </>
}
