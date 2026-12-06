import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { sb, useDB, run } from './store'
import FrozenScreen from './FrozenScreen'
import { card, pri, sec, inp, Field, Area, Pill, Logo, Empty, rating, rub, uid, go, newBiz, Ico, Coin, Qubi, BrandSelect } from './ui'

const Promo = lazy(() => import('./Promo'))
const Wallet = lazy(() => import('./Wallet'))
const QRSection = lazy(() => import('./qr').then((m) => ({ default: m.QRSection })))
const Biz = lazy(() => import('./Biz'))
const Cab = lazy(() => import('./Cab'))
const Me = lazy(() => import('./Me'))
const Admin = lazy(() => import('./Admin'))
const Nexus = lazy(() => import('./Nexus'))
const PublicMemberProfile = lazy(() => import('./Nexus').then((m) => ({ default: m.PublicMemberProfile })))
const SupportCenterPage = lazy(() => import('./Support').then((m) => ({ default: m.SupportCenter })))
const SupportDeskPage = lazy(() => import('./Support').then((m) => ({ default: m.SupportDesk })))
const SYNCORE = lazy(() => import('./SYNCORE'))
const LegalPage = lazy(() => import('./Legal'))
const Notifications = lazy(() => import('./Notifications'))

const useRoute = () => {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => { const f = () => setH(location.hash || '#/'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return h.slice(2).split('/')
}
const mapU = (u: any) => !u ? null : { id: u.id, email: u.email, name: u.user_metadata?.name || u.email, role: 'CLIENT' }

const applyAuthUser = (u: any, setUser: (v: any) => void) => {
  const base = mapU(u)
  setUser(base)
  if (!u || !sb) return
  sb.from('profiles').select('role,full_name').eq('id', u.id).maybeSingle().then(({ data, error }) => {
    if (error || !data) return
    const role = ['OWNER', 'ADMIN', 'BUSINESS', 'CLIENT'].includes(data.role) ? data.role : base.role
    setUser((current: any) => current?.id === u.id ? { ...current, role, name: data.full_name || current.name } : current)
  })
}

export default function App() {
  const [user, setUser] = useState<any>(null)
  const [db, save, st] = useDB(user)
  const [tg, setTg] = useState<any>(null)
  const [q, setQ] = useState('')
  const [navMoreOpen, setNavMoreOpen] = useState(false)
  const [desktopProfileOpen, setDesktopProfileOpen] = useState(false)
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(() => { try { return localStorage.getItem('synqr_sidebar_collapsed') === 'true' } catch { return false } })
  const [desktopSnowSettingsOpen, setDesktopSnowSettingsOpen] = useState(false)
  const [snowEnabled, setSnowEnabled] = useState(() => { try { return localStorage.getItem('synqr_snow_enabled') !== 'false' } catch { return true } })
  const [snowLevel, setSnowLevel] = useState(() => { try { return Number(localStorage.getItem('synqr_snow_level') || '1') } catch { return 1 } })
  const [toast, setToast] = useState<number | null>(null)
  const [testMode, setTestMode] = useState('')
  const [nativeApp, setNativeApp] = useState(false)
  const ownerSessionRef = useRef<any>(null)
  const r = useRoute()
  useEffect(() => {
    const capacitor = (window as any).Capacitor
    setNativeApp(!!capacitor?.isNativePlatform?.())
  }, [])
  useEffect(() => { setNavMoreOpen(false) }, [r.join('/')])
  useEffect(() => { try { localStorage.setItem('synqr_snow_enabled', String(snowEnabled)); localStorage.setItem('synqr_snow_level', String(snowLevel)) } catch {} }, [snowEnabled, snowLevel])
  useEffect(() => { try { localStorage.setItem('synqr_sidebar_collapsed', String(desktopSidebarCollapsed)) } catch {} }, [desktopSidebarCollapsed])

  const switchToTestAccount = async (role: 'CLIENT' | 'BUSINESS') => {
    if (!sb) return
    let ownerSession = ownerSessionRef.current
    if (user?.role === 'OWNER') {
      const { data: current } = await sb.auth.getSession()
      if (!current.session) return alert('Не удалось получить сессию владельца. Войдите заново.')
      ownerSession = current.session
      ownerSessionRef.current = ownerSession
      try { sessionStorage.setItem('synqr_owner_return', JSON.stringify({ session: ownerSession, role })) } catch {}
    } else if (testMode && ownerSession?.access_token && ownerSession?.refresh_token) {
      const { data: restoredOwner, error: restoreError } = await sb.auth.setSession({ access_token: ownerSession.access_token, refresh_token: ownerSession.refresh_token })
      if (restoreError) return alert('Не удалось восстановить сессию владельца: ' + restoreError.message)
      if (restoredOwner.session) ownerSession = restoredOwner.session
    } else {
      return alert('Переключение тестовых аккаунтов доступно только владельцу SYNQR.')
    }

    const { data: ownerNow } = await sb.auth.getSession()
    if (!ownerNow.session) return alert('Сессия владельца недоступна. Войдите заново.')
    ownerSession = ownerNow.session
    ownerSessionRef.current = ownerSession
    try { sessionStorage.setItem('synqr_owner_return', JSON.stringify({ session: ownerSession, role })) } catch {}
    const { data, error } = await sb.functions.invoke('owner-test-accounts', { body: { role } })
    if (error || !data?.email || !data?.password) {
      await sb.auth.setSession({ access_token: ownerSession.access_token, refresh_token: ownerSession.refresh_token })
      ownerSessionRef.current = null
      setTestMode('')
      try { sessionStorage.removeItem('synqr_owner_return') } catch {}
      go('admin')
      return alert(data?.error || error?.message || 'Не удалось подготовить тестовый аккаунт')
    }

    const signed = await sb.auth.signInWithPassword({ email: data.email, password: data.password })
    if (signed.error) {
      await sb.auth.setSession({ access_token: ownerSession.access_token, refresh_token: ownerSession.refresh_token })
      ownerSessionRef.current = null
      setTestMode('')
      try { sessionStorage.removeItem('synqr_owner_return') } catch {}
      go('admin')
      return alert('Не удалось войти в тестовый аккаунт: ' + signed.error.message)
    }
    ownerSessionRef.current = ownerSession
    try { sessionStorage.setItem('synqr_owner_return', JSON.stringify({ session: ownerSession, role })) } catch {}
    setTestMode(role)
    go(role === 'BUSINESS' ? 'cab' : 'me')
  }

  const returnToOwner = async () => {
    let saved = ownerSessionRef.current
    if (!saved) {
      try {
        const stored = JSON.parse(sessionStorage.getItem('synqr_owner_return') || 'null')
        saved = stored?.session || null
        if (saved) ownerSessionRef.current = saved
      } catch {}
    }
    if (!sb || !saved?.access_token || !saved?.refresh_token) {
      return alert('Сессия владельца не сохранена. Войдите под аккаунтом владельца заново.')
    }
    const { error } = await sb.auth.setSession({ access_token: saved.access_token, refresh_token: saved.refresh_token })
    if (error) return alert('Не удалось восстановить сессию владельца: ' + error.message)
    ownerSessionRef.current = null
    try { sessionStorage.removeItem('synqr_owner_return') } catch {}
    setTestMode('')
    go('admin')
  }

  useEffect(() => {
    if (sb) {
      sb.auth.getSession().then(({ data }) => {
        try {
          const stored = JSON.parse(sessionStorage.getItem('synqr_owner_return') || 'null')
          if (stored?.session?.refresh_token && data.session?.user?.id !== stored.session.user?.id) {
            ownerSessionRef.current = stored.session
            setTestMode(stored.role === 'BUSINESS' ? 'BUSINESS' : 'CLIENT')
          } else if (stored) sessionStorage.removeItem('synqr_owner_return')
        } catch {}
        applyAuthUser(data.session?.user, setUser)
      })
      const { data } = sb.auth.onAuthStateChange((_e, s) => applyAuthUser(s?.user, setUser))
      return () => data.subscription.unsubscribe()
    }
    const id = localStorage.getItem('synqr_session')
    setUser(db.users.find((u: any) => u.id === id) || null)
  }, [])
  useEffect(() => { try { document.documentElement.dataset.synqrTheme = localStorage.getItem('synqr_profile_theme') === 'light' ? 'light' : 'dark' } catch { document.documentElement.dataset.synqrTheme = 'dark' } }, [])
  useEffect(() => {
    const w = (window as any).Telegram?.WebApp
    if (!w?.initData) return
    w.ready(); w.expand(); setTg(w)
    // SYNQR owns its global light/dark theme; Telegram themeParams must not overwrite it.
  }, [])
  useEffect(() => {
    if (!tg) return
    const back = () => history.back()
    r[0] ? tg.BackButton.show() : tg.BackButton.hide()
    tg.BackButton.onClick(back)
    return () => tg.BackButton.offClick(back)
  }, [tg, r.join('/')])
  useEffect(() => { if (r[0] === 'auth' && r[2]) localStorage.setItem('synqr_ref', r[2]) }, [r.join('/')])
  useEffect(() => {
    const c = localStorage.getItem('synqr_ref')
    if (sb && user && c) {
      run(sb.rpc('use_referral', { p_code: c }))
        .then(() => localStorage.removeItem('synqr_ref'))
        .catch((e: any) => {
          if (e?.code === 'P0001' || e?.code === '23505') localStorage.removeItem('synqr_ref')
        })
    }
  }, [user?.id])

  // Уведомление о SYNQRE показываем только для новых записей ledger,
  // появившихся после первичной загрузки аккаунта. Баланс при входе не является наградой.
  const seenLedger = useRef<{ userId: string; ids: Set<string> } | null>(null)
  useEffect(() => {
    if (!user || !st.ready) { seenLedger.current = null; return }
    const rows = db.ledger.filter((x: any) => x.userId === user.id)
    const currentIds = new Set<string>(rows.map((x: any) => String(x.id)))
    if (!seenLedger.current || seenLedger.current.userId !== user.id) {
      seenLedger.current = { userId: user.id, ids: currentIds }
      return
    }
    const fresh = rows.filter((x: any) => !seenLedger.current!.ids.has(String(x.id)))
    seenLedger.current.ids = currentIds
    const reward = fresh.reduce((sum: number, x: any) => sum + Math.max(0, Number(x.amount) || 0), 0)
    if (reward > 0) { setToast(reward); setTimeout(() => setToast(null), 4500) }
  }, [db.ledger, user?.id, st.ready])

  const out = async () => { ownerSessionRef.current = null; try { sessionStorage.removeItem('synqr_owner_return') } catch {}; setTestMode(''); if (sb) await sb.auth.signOut(); else { localStorage.removeItem('synqr_session'); setUser(null) } go('') }
  const need = (role: string) => !user ? <div className={card}>Войдите, чтобы продолжить. <button className={pri + ' ml-2'} onClick={() => go('auth')}>Войти</button></div> : user.role !== role ? <div className={card}>Нет доступа к этому разделу.</div> : null

  const activeBlock = user ? db.blocks.find((b: any) => b.user_id === user.id && !b.lifted_at && (!b.until || new Date(b.until) > new Date())) : null
  let page: any
  if (!st.ready) page = <Empty t="Загрузка…" />
  else if (r[0] === 'u') page = <PublicMemberProfile syname={r[1]} user={user} db={db} />
  else if (['legal','terms','privacy','personal-data-consent','rules','business-rules','booking-rules','payments','public-offer','refunds','cookies'].includes(r[0])) page = <LegalPage doc={r[0]} />
  else if (r[0] === 'notifications') page = !user ? need('X') : <Notifications db={db} save={save} user={user} />
  else if (r[0] === 'support') page = !user
    ? <div className="space-y-4"><div className={card + ' space-y-3'}><h1 className="text-xl font-black">Поддержка SYNQR</h1><p className="text-sm text-slate-500">Войдите в аккаунт, чтобы создать обращение и вести переписку с командой SYNQR.</p><a href="#/auth" className={pri + ' inline-flex'}>Войти или зарегистрироваться</a></div><div className={card + ' space-y-3'}><h2 className="font-bold">Правила и документы</h2><p className="text-sm text-slate-500">Изучите условия платформы, правила поведения и порядок модерации.</p><div className="flex flex-wrap gap-3 text-sm font-semibold text-brand"><a href="#/rules">Правила SYNQR ↗</a><a href="#/terms">Соглашение ↗</a><a href="#/privacy">Политика конфиденциальности ↗</a><a href="#/legal">Все документы ↗</a></div></div></div>
    : ['ADMIN', 'OWNER'].includes(user.role) ? <SupportDeskPage user={user} /> : <SupportCenterPage user={user} />
  else if (r[0] === 'nexus') page = !user ? need('X') : <Nexus db={db} user={user} />
  else if (r[0] === 'syncore') page = <SYNCORE user={user} />
  else if (r[0] === 'b') page = <Biz db={db} save={save} user={user} slug={r[1]} src={r[2]} />
  else if (r[0] === 'auth') page = <Auth db={db} save={save} setUser={setUser} pre={r[1]} />
  else if (r[0] === 'cab') page = need('BUSINESS') || (r[1] === 'manage' ? <><Me db={db} save={save} user={user} /><div className="synqr-business-manager-backdrop" onClick={() => go('cab')}><section className="synqr-business-manager-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}><Cab db={db} save={save} user={user} initialTab={r[2] || 'dash'} /></section></div></> : <Me db={db} save={save} user={user} />)
  else if (r[0] === 'me') page = !user ? <GuestProfile /> : <Me db={db} save={save} user={user} initialTab={r[1] === 'tab' ? (r[2] || 'profile') : 'profile'} />
  else if (r[0] === 'admin') page = !user ? need('ADMIN') : !['ADMIN', 'OWNER'].includes(user.role) ? <div className={card}>Нет доступа к этому разделу.</div> : <Admin db={db} save={save} user={user} sub={r[2]} section={r[1]} onSwitch={switchToTestAccount} />
  else if (r[0] === 'promo') page = <Promo db={db} user={user} />
  else if (r[0] === 'wallet') page = !user ? need('X') : user.role === 'ADMIN' ? need('X') : <Wallet db={db} user={user} />
  else if (r[0] === 'qr') page = !user ? need('X') : user.role === 'ADMIN' ? need('X') : <QRSection db={db} user={user} />
  else page = <Home db={db} user={user} save={save} all={r[0] === 'catalog'} q={q} />

  const mine = user?.role === 'BUSINESS' ? ['cab', 'Кабинет'] : ['ADMIN', 'OWNER'].includes(user?.role) ? ['admin', 'Админ'] : ['me', 'Профиль']
  const unread = user ? db.notes.filter((n: any) => n.userId === user.id && !n.read).length : 0
  const desktopAdminAllowed = (key: string) => user?.role === 'OWNER' || (db.perms || []).some((x: any) => x.user_id === user?.id && (({st:['view_analytics'],mod:['moderate_business','manage_businesses'],biz:['manage_businesses','moderate_business'],verify:['verify'],usr:['block_users'],tf:['manage_tariffs'],fb:['view_complaints'],cat:['manage_businesses','manage_content'],bk:['view_analytics'],accounts:['owner_only']} as any)[key] || []).includes(x.perm))
  const tab = (p: string, icon: string, label: string, dot = false) => <a href={'#/' + p} className={'relative flex-1 flex flex-col items-center gap-1 text-[11px] font-semibold ' + (r[0] === p || (p === '' && r[0] === 'catalog') ? 'text-brand' : 'text-slate-500')}>
    <Ico n={icon} s={24} />{label}{dot && <span className="absolute top-0 right-[26%] w-2 h-2 rounded-full bg-red-500" />}
    {(r[0] === p || (p === '' && r[0] === 'catalog')) && <span className="absolute -bottom-2 h-[3px] w-9 rounded-full bg-brand" />}</a>
  if (activeBlock && r[0] === 'support') return <div className="min-h-[100svh] bg-[#F5F8FF] p-4"><Suspense fallback={<Empty t="Загрузка поддержки…" />}><SupportCenterPage user={user} /></Suspense></div>
  if (activeBlock) return <FrozenScreen reason={activeBlock.reason} until={activeBlock.until} />

  return (
    <div className={"synqr-shell min-h-screen w-full " + (r[0] === "syncore" ? "pb-0" : "pb-28 md:pb-10") + (nativeApp ? " synqr-app-mode" : "") + (desktopSidebarCollapsed ? " synqr-sidebar-collapsed" : "")}>
      {snowEnabled && <div className="synqr-snowfall" aria-hidden="true" style={{ opacity: snowLevel === 0 ? 0.18 : snowLevel === 1 ? 0.38 : 0.62, "--snow-speed": snowLevel === 0 ? 1.45 : snowLevel === 1 ? 1 : 0.72 } as any}><span>❄</span><span>✧</span><span>❄</span><span>·</span><span>❄</span><span>✧</span><span>❄</span><span>·</span><span>❄</span><span>✧</span><span>❄</span><span>·</span></div>}
      {!sb && <div className="bg-amber-100 text-amber-900 text-xs px-4 py-2">Демо-режим: вход и данные работают только в этом браузере, это не серверная авторизация и не база данных.</div>}
      {!['b','u','auth','legal','terms','privacy','personal-data-consent','rules','business-rules','booking-rules','payments','public-offer','refunds','cookies'].includes(r[0]) && !nativeApp && <aside className="synqr-desktop-sidebar">
        <a href="#/" className="synqr-desktop-brand" aria-label="SYNQR — главная"><span className="synqr-desktop-mark">S</span><span><b>SYNQR</b><small>BUSINESS ECOSYSTEM</small></span></a>
        <button type="button" className="synqr-desktop-sidebar-toggle" aria-label={desktopSidebarCollapsed ? 'Развернуть меню' : 'Свернуть меню'} title={desktopSidebarCollapsed ? 'Развернуть меню' : 'Свернуть меню'} onClick={() => setDesktopSidebarCollapsed(v => !v)}><Ico n={desktopSidebarCollapsed ? 'chevron-right' : 'chevron-left'} s={16}/></button>
        <div className="synqr-desktop-sidebar-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav className="synqr-desktop-nav">
          {(['ADMIN','OWNER'].includes(user?.role) ? [
            ['Главная','#/admin','home','st'],['Пользователи','#/admin/users','userplus','usr'],['Бизнес','#/admin/business','wallet','biz'],['Верификация','#/admin/verify','check','verify'],['Записи','#/admin/bookings','history','bk'],['Услуги','#/admin/categories','grid','cat'],['Подписки','#/admin/tariffs','wallet','tf'],['Модерация','#/admin/moderation','shield','mod'],['Обратная связь','#/admin/feedback','headphones','fb'],['Аналитика','#/admin/stats','chart','st'],...(user?.role==='OWNER'?[['Аккаунты','#/admin/accounts','info','accounts']]:[])
          ] : user?.role === 'BUSINESS' ? [
            ['Главная','#/','home'],['Мой бизнес','#/cab','wallet'],['Записи','#/cab/manage/bk','history'],['Услуги','#/cab/manage/svc','grid'],['Клиенты','#/cab/manage/crm','users'],['QR-код','#/cab/manage/qr','qr'],['Подписка','#/cab/manage/plan','crown'],['NEXUS','#/nexus','link'],['SYNCORE','#/syncore','network'],['Обратная связь','#/support','headphones'],['Настройки','#/cab/manage/profile','settings']
          ] : [
            ['Главная','#/','home'],['Каталог','#/catalog','grid'],['Мои записи','#/me/tab/bk','history'],['Избранное','#/me/tab/fav','heart'],['QR-код','#/qr','qr'],['NEXUS','#/nexus','link'],['Обратная связь','#/support','headphones'],['Профиль','#/me','user']
          ]).filter(([, , , key]: any) => !key || desktopAdminAllowed(key)).map(([label,href,icon]: any) => <a key={label} href={href} title={label} className={'synqr-desktop-nav-item '+((location.hash || '#/') === href ? 'is-active':'')}><Ico n={icon} s={19}/><span>{label}</span></a>)}
        </nav>
        <div className="synqr-desktop-qr-card"><div className="synqr-desktop-qr-visual"><QRCodeSVG value="https://synqr.ru" size={76} bgColor="transparent" fgColor="#83DFFF" level="M"/></div><div><b>SYNQR</b><span>Сканируй возможности</span></div><small>1 QR CODE · WHOLE ECOSYSTEM</small></div>
        <div className="synqr-desktop-sidebar-foot">SYNQR · {new Date().getFullYear()}</div>
      </aside>}
      {!['b','u','auth','legal','terms','privacy','personal-data-consent','rules','business-rules','booking-rules','payments','public-offer','refunds','cookies'].includes(r[0]) && !nativeApp && <header className="synqr-desktop-header">
        <div className="synqr-desktop-current"><span className="synqr-desktop-current-icon"><Ico n={r[0]==='admin'?'shield':r[0]==='cab'?'wallet':r[0]==='notifications'?'info':r[0]==='support'?'headphones':r[0]==='nexus'?'link':r[0]==='syncore'?'network':r[0]==='qr'?'qr':'home'} s={19}/></span><b>{r[0]==='admin'?(({users:'Пользователи',business:'Бизнес',bookings:'Записи',categories:'Услуги',tariffs:'Подписки',moderation:'Модерация',feedback:'Обратная связь',stats:'Аналитика',accounts:'Настройки'} as any)[r[1]]||'Админ панель'):r[0]==='cab'?'Бизнес':r[0]==='notifications'?'Уведомления':r[0]==='support'?'Обратная связь':r[0]==='nexus'?'NEXUS':r[0]==='syncore'?'SYNCORE':r[0]==='qr'?'QR & Smart Link':r[0]==='me'?'Профиль':r[0]==='promo'?'Акции':r[0]==='wallet'?'SYNQRE':'Главная'}</b><i/><span>Платформа SYNQR</span></div>
        <label className="synqr-desktop-search"><Ico n="search" s={18}/><input placeholder="Найти бизнес или услугу..." value={q} onChange={e=>{setQ(e.target.value);if(r[0]!=='catalog')go('catalog')}}/><kbd>⌕</kbd></label>
        <a href="#/notifications" className="synqr-desktop-icon-button" aria-label="Уведомления"><Ico n="info" s={20}/>{unread>0&&<em>{unread>9?'9+':unread}</em>}</a>
        <div className="synqr-desktop-profile-wrap"><button type="button" className="synqr-desktop-profile" aria-expanded={desktopProfileOpen} onClick={()=>setDesktopProfileOpen(v=>!v)}><span className="synqr-desktop-avatar">{(user?.name||'Г').slice(0,1).toUpperCase()}</span><span><b>{user?.role==='OWNER'?'Владелец SYNQR':user?.role==='ADMIN'?'Администратор':user?.role==='BUSINESS'?'Бизнес аккаунт':user?.name||'Гость'}</b><small>{user?.role==='OWNER'?'OWNER':user?.role||'ГОСТЬ'}</small></span><Ico n="send" s={15}/></button>
          {desktopProfileOpen&&<div className="synqr-desktop-profile-menu"><div className="synqr-desktop-menu-title">АККАУНТ SYNQR</div>{(user?.role==='OWNER'||testMode)?<><button onClick={()=>{setDesktopProfileOpen(false);switchToTestAccount('CLIENT')}}><Ico n="user" s={18}/><span><b>Клиент</b><small>Личный профиль клиента</small></span>{user?.role==='CLIENT'&&<i>✓</i>}</button><button onClick={()=>{setDesktopProfileOpen(false);switchToTestAccount('BUSINESS')}}><Ico n="wallet" s={18}/><span><b>Бизнес</b><small>Управление бизнесом</small></span>{user?.role==='BUSINESS'&&<i>✓</i>}</button>{user?.role==='OWNER'?<div className="synqr-desktop-current-role"><Ico n="shield" s={18}/><span><b>Администратор</b><small>Управление платформой SYNQR</small></span><i>✓</i></div>:null}</>:<div className="synqr-desktop-current-role"><Ico n={user?.role==='BUSINESS'?'wallet':'user'} s={18}/><span><b>{user?.role==='BUSINESS'?'Бизнес':'Клиент'}</b><small>Текущий аккаунт</small></span><i>✓</i></div>}{testMode&&<button onClick={()=>{setDesktopProfileOpen(false);returnToOwner()}}><Ico n="crown" s={18}/><span><b>Вернуться к администратору</b><small>Восстановить сессию владельца</small></span></button>}<button className="synqr-desktop-logout" onClick={()=>{setDesktopProfileOpen(false);out()}}>Выйти из аккаунта</button></div>}
        </div>
        <div className="synqr-desktop-snow-wrap"><button type="button" className="synqr-desktop-icon-button" aria-label="Настройки снегопада" onClick={()=>setDesktopSnowSettingsOpen(v=>!v)}>❄</button>{desktopSnowSettingsOpen&&<div className="synqr-desktop-snow-menu"><b>Новогодний режим</b><button onClick={()=>setSnowEnabled(v=>!v)}>{snowEnabled?'Выключить снег':'Включить снег'} <span>{snowEnabled?'ВКЛ':'ВЫКЛ'}</span></button><small>Интенсивность снегопада</small><div className="synqr-desktop-snow-level">{[['Слабо',0],['Обычно',1],['Сильно',2]].map(([label,value]:any)=><button key={value} className={snowLevel===value?'is-active':''} onClick={()=>setSnowLevel(value)}>{label}</button>)}</div></div>}</div>
      </header>}
      {activeBlock && <div className="bg-red-100 text-red-800 text-sm px-4 py-2"><b>Аккаунт заблокирован.</b> {activeBlock.reason || 'Доступ к действиям временно ограничен.'} {activeBlock.until ? 'До ' + new Date(activeBlock.until).toLocaleDateString() + '.' : 'Блокировка бессрочная.'} Обратитесь в поддержку.</div>}
      {st.err && <div className="synqr-error-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="synqr-error-title"><section className="synqr-error-card"><img src="/qubi-error.svg" alt="QUBI с повреждённой антенной" className="mx-auto mb-2 h-32 w-36 object-contain" /><p className="text-[10px] font-black uppercase tracking-[.18em] text-brand">QUBI · SYSTEM ALERT</p><h2 id="synqr-error-title" className="mt-1 text-2xl font-black">Ой! Что-то пошло не так</h2><p className="mt-2 text-sm opacity-75">{st.err}</p><div className="mt-5 grid gap-2 sm:grid-cols-2"><button className="synqr-winter-primary" onClick={() => window.location.reload()}>Попробовать снова</button><a className="synqr-winter-secondary" href="#/support">Написать в поддержку</a></div></section></div>}
      {!['me','u','b','syncore'].includes(r[0]) && !(r[0] === 'cab' && r[1] !== 'manage') && <header className="synqr-topbar relative px-3 md:px-8 py-3 md:py-4 flex items-center gap-3 md:gap-5">
        <a href="#/" aria-label="SYNQR — главная" className="flex items-center shrink-0 text-[21px] md:text-[22px] font-black tracking-tight"><span className="text-ink">SYN</span><span className="text-brand">Q</span><span className="text-aqua">R</span></a>
        <nav className="hidden lg:flex items-center gap-0 text-[13px] font-semibold text-slate-600"><a className="synqr-toplink" href="#/">Обзор</a><a className="synqr-toplink" href="#/catalog">Каталог</a><a className="synqr-toplink" href="#/qr">QR & Smart Link</a>{user && <a className="synqr-toplink" href="#/nexus">NEXUS</a>}</nav>
        <label className="synqr-topbar-search ml-auto flex-1 min-w-0 flex items-center gap-2 rounded-full bg-white border border-sky-100 px-3 md:px-4 py-2.5 text-slate-400 shadow-sm"><Ico n="search" s={18}/><input className="w-full min-w-0 bg-transparent outline-none text-sm text-ink placeholder:text-slate-400" placeholder="Найти бизнес или услугу…" value={q} onChange={(e) => { setQ(e.target.value); if (r[0] !== '' && r[0] !== 'catalog') go('catalog') }}/></label>
        <a href={user ? '#/' + mine[0] : '#/auth'} className="hidden md:inline-flex items-center gap-2 rounded-full border border-sky-100 bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:border-brand/40"><Ico n="user" s={18}/>{user ? 'Профиль' : 'Войти'}</a>
        <div className="relative shrink-0"><button type="button" aria-label="Дополнительное меню" aria-expanded={navMoreOpen} onClick={() => setNavMoreOpen(v => !v)} className="synqr-topbar-more"><span className="text-xl leading-none" aria-hidden="true">•••</span><span className="hidden sm:inline">Ещё</span></button>
          {navMoreOpen && <div className="synqr-topbar-menu"><a href="#/promo">Акции</a>{user && <a href="#/notifications">Уведомления{unread > 0 ? <span className="synqr-topbar-count">{unread > 9 ? '9+' : unread}</span> : null}</a>}<a href="#/support">Поддержка</a>{user && <button type="button" onClick={testMode ? returnToOwner : out}>{testMode ? 'Вернуться владельцу' : 'Выйти из аккаунта'}</button>}</div>}
        </div>
      </header>}
      {testMode && <div className="mx-auto max-w-6xl px-4 pt-3"><div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-3 text-sm text-amber-950"><div className="flex flex-wrap items-center justify-between gap-2"><span><b>Режим тестирования:</b> {testMode === 'CLIENT' ? 'обычный клиент' : 'обычный предприниматель'}. Вы вошли как отдельный пользователь без прав владельца.</span><span className="text-xs text-amber-800">Сессия владельца сохранена в этой вкладке</span></div><div className="flex flex-wrap gap-2"><button disabled={testMode === 'CLIENT'} className="rounded-xl border border-amber-300 bg-white px-3 py-2 font-semibold disabled:opacity-50" onClick={() => switchToTestAccount('CLIENT')}>Клиент</button><button disabled={testMode === 'BUSINESS'} className="rounded-xl border border-amber-300 bg-white px-3 py-2 font-semibold disabled:opacity-50" onClick={() => switchToTestAccount('BUSINESS')}>Бизнес</button><button className="rounded-xl bg-gradient-to-r from-brand to-[#2F86FF] px-4 py-2 font-semibold text-white shadow-sm" onClick={returnToOwner}>Админ-панель</button></div></div></div>}
      <main className={"synqr-main mx-auto space-y-6 "+(["me","u","b","syncore"].includes(r[0]) || (r[0] === 'cab' && r[1] !== 'manage')?"synqr-main--profile":"px-4 md:px-8")}><Suspense fallback={<Empty t="Загрузка…" />}>{page}</Suspense></main>
      {toast !== null && <div className="fixed top-3 inset-x-0 z-40 flex justify-center pop pointer-events-none"><div className="flex items-center gap-3 rounded-full bg-gradient-to-r from-brand to-aqua text-white pl-2 pr-5 py-2 shadow-xl"><Coin s={36} /><div><div className="font-black leading-none">+{toast} SYNQRE</div><div className="text-[11px] text-white/85">Бонус начислен</div></div></div></div>}
      {r[0] !== 'syncore' && <nav className="fixed bottom-0 inset-x-0 max-w-xl mx-auto px-3 z-30 md:hidden" style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
        <div className="synqr-bottom-nav relative bg-white/95 backdrop-blur rounded-[28px] shadow-[0_10px_30px_-8px_rgba(21,94,239,.35)] border border-sky-100 flex items-end justify-between px-2 pt-3 pb-3">
          {tab('', 'home', 'Главная')}
          {tab('promo', 'percent', 'Акции')}
          <div className="flex-1 flex justify-center"><a href="#/wallet" aria-label="SYNQRE" className={'-mt-9 w-16 h-16 rounded-full bg-gradient-to-br from-brand to-aqua text-white flex items-center justify-center ring-4 ' + (r[0] === 'wallet' ? 'ring-sky-200' : 'ring-white') + ' shadow-[0_10px_24px_-6px_rgba(21,94,239,.6)]'}><Ico n="wallet" s={30} /></a></div>
          {tab('qr', 'qr', 'QR')}
          {user ? tab(mine[0], 'user', mine[1], unread > 0) : tab('auth', 'user', 'Войти')}
        </div>
      </nav>}
      {!nativeApp && !['me','u','b'].includes(r[0]) && <footer className="synqr-footer mx-auto mt-8 w-full max-w-6xl px-4 pb-28 pt-6 md:px-8 md:pb-8">
        <div className="rounded-3xl border border-sky-100/70 bg-white/70 p-5 shadow-sm backdrop-blur md:flex md:items-center md:justify-between md:gap-6">
          <div className="mb-4 md:mb-0"><a href="#/" className="text-xl font-black tracking-tight"><span className="text-ink">SYN</span><span className="text-brand">Q</span><span className="text-aqua">R</span></a><p className="mt-1 text-xs text-slate-500">1 QR code — целая бизнес-экосистема.</p></div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-slate-500">
            <a href="#/legal" className="hover:text-brand">Документы</a><a href="#/terms" className="hover:text-brand">Соглашение</a><a href="#/privacy" className="hover:text-brand">Конфиденциальность</a><a href="#/rules" className="hover:text-brand">Правила платформы</a><a href="#/support" className="hover:text-brand">Поддержка</a>
          </div>
          <div className="mt-4 text-[10px] text-slate-400 md:mt-0 md:text-right">© SYNQR · {new Date().getFullYear()}</div>
        </div>
      </footer>}
    </div>
  )
}

function Auth({ db, save, setUser, pre }: any) {
  const [mode, setMode] = useState(pre === 'login' ? 'login' : pre ? 'register' : 'choose')
  const [loginKind, setLoginKind] = useState<'regular' | 'admin'>('regular')
  const [f, setF] = useState<any>({ email: '', pass: '', name: '', role: pre === 'business' ? 'BUSINESS' : 'CLIENT', company: '', cat: db.cats[0], city: '', addr: '', phone: '', desc: '' })
  const [msg, setMsg] = useState('')
  const [authStep, setAuthStep] = useState<'form' | 'otp' | 'telegram-2fa'>('form')
  const [telegramChallengeId, setTelegramChallengeId] = useState('')
  const [telegramLoginCode, setTelegramLoginCode] = useState('')
  const [otp, setOtp] = useState('')
  const [resendWait, setResendWait] = useState(0)
  const [otpBusy, setOtpBusy] = useState(false)
  const [businessModalOpen, setBusinessModalOpen] = useState(false)
  const [businessSuccess, setBusinessSuccess] = useState(false)
  const [businessSlug] = useState(() => uid().slice(0, 8))
  useEffect(() => {
    if (authStep !== 'otp' || resendWait <= 0) return
    const timer = window.setTimeout(() => setResendWait((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [authStep, resendWait])
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  const done = async (u: any, showBusinessSuccess = false) => {
    let final = u
    // The database profile is the single source of truth for account roles.
    if (sb) {
      const { data, error } = await sb.from('profiles').select('role,full_name').eq('id', u.id).maybeSingle()
      if (error || !data) {
        await sb.auth.signOut()
        return setMsg('Не удалось проверить роль аккаунта. Попробуйте войти ещё раз.')
      }
      final = { ...u, role: data.role, name: data.full_name || u.name }
    }
    const isAdmin = ['ADMIN', 'OWNER'].includes(final.role)
    if (loginKind === 'admin' && !isAdmin) {
      if (sb) await sb.auth.signOut()
      return setMsg('У этого аккаунта нет статуса администратора. Используйте обычный вход.')
    }
    if (loginKind === 'regular' && isAdmin) {
      if (sb) await sb.auth.signOut()
      return setMsg('Этот аккаунт имеет статус администратора. Войдите через кнопку «Войти как администратор».')
    }
    setUser(final)
    if (showBusinessSuccess && final.role === 'BUSINESS') { setBusinessSuccess(true); return }
    const pendingSyncoreInvite = typeof window !== 'undefined' ? sessionStorage.getItem('synqr_syncore_invite_token') : null
    if (pendingSyncoreInvite) { go('syncore'); return }
    go(final.role === 'BUSINESS' ? 'cab' : isAdmin ? 'admin' : '')
  }
  const mkBiz = (id: string) => save((d: any) => { if (!d.biz.some((b: any) => b.owner === id)) d.biz.push(newBiz(id, { slug: businessSlug, name: f.company.trim(), cat: f.cat, city: f.city.trim(), addr: f.addr, phone: f.phone, desc: f.desc, ownerName: f.name })) }, id)

  const telegramLogin = async () => {
    setMsg('')
    const initData = (window as any).Telegram?.WebApp?.initData
    if (!initData) return setMsg('Откройте SYNQR через Telegram, чтобы войти этим способом.')
    if (!sb) return setMsg('Авторизация Telegram доступна после подключения сервера.')
    setOtpBusy(true)
    try {
      const { data, error } = await sb.functions.invoke('telegram-auth', { body: { action: 'login', initData } })
      if (error || !data?.token_hash) throw new Error(data?.error || error?.message || 'Не удалось выполнить вход через Telegram')
      const { data: signed, error: signError } = await sb.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' })
      if (signError || !signed.user) throw signError || new Error('Не удалось создать сессию')
      await done(signed.user)
    } catch (e: any) { setMsg(e.message || 'Ошибка входа через Telegram') }
    finally { setOtpBusy(false) }
  }
  const submit = async () => {
    setMsg('')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setMsg('Введите корректный email')
    if (mode === 'reset') {
      if (!sb) return setMsg('В демо-режиме восстановление пароля недоступно. Подключите Supabase.')
      const { error } = await sb.auth.resetPasswordForEmail(f.email)
      return setMsg(error ? error.message : 'Письмо со ссылкой отправлено на почту.')
    }
    if (mode === 'register' && f.pass.length < 8) return setMsg('Для нового аккаунта пароль должен содержать минимум 8 символов')
    if (mode === 'login' && f.pass.length < 6) return setMsg('Введите пароль не короче 6 символов')
    const reg = mode === 'register', biz = reg && f.role === 'BUSINESS'
    if (reg && f.name.trim().length < 2) return setMsg('Введите имя')
    if (biz && (f.company.trim().length < 2 || !f.city.trim() || f.phone.trim().length < 6 || f.desc.trim().length < 10)) return setMsg('Заполните название компании, город, телефон и описание (от 10 символов)')
    try {
      if (sb) {
        if (!reg) {
          const { data: loginData, error: loginError } = await sb.functions.invoke('telegram-auth', { body: { action: 'password-login', email: f.email, password: f.pass } })
          if (loginError || !loginData?.ok) return setMsg(loginData?.error || loginError?.message || 'Не удалось войти.')
          if (loginData.requires_2fa) {
            setTelegramChallengeId(loginData.challenge_id)
            setTelegramLoginCode('')
            setAuthStep('telegram-2fa')
            setMsg('Код отправлен в Telegram. Введите его для завершения входа.')
            return
          }
          const { data: signed, error: sessionError } = await sb.auth.setSession(loginData.session)
          if (sessionError || !signed.user) return setMsg(sessionError?.message || 'Не удалось завершить вход.')
          return done(mapU(signed.user))
        }
        const res: any = await sb.auth.signUp({ email: f.email, password: f.pass, options: { data: { name: f.name, role: f.role } } })
        if (res.error) return setMsg(res.error.message)
        if (!res.data.session) {
          const identities = res.data.user?.identities
          if (!res.data.user || (Array.isArray(identities) && identities.length === 0)) return setMsg('Не удалось начать регистрацию с этим адресом. Если аккаунт уже существует, войдите или восстановите пароль.')
          setOtp(''); setResendWait(60); setAuthStep('otp'); setMsg('Шестизначный код отправлен на вашу почту.'); return
        }
        if (biz) mkBiz(res.data.user.id)
        return done(mapU(res.data.user), biz)
      }
      let u = db.users.find((x: any) => x.email === f.email)
      if (!reg) { if (!u || u.pass !== f.pass) return setMsg('Неверный email или пароль') }
      else {
        if (u) return setMsg('Этот email уже зарегистрирован')
        u = { id: uid(), email: f.email, pass: f.pass, name: f.name, role: biz ? 'BUSINESS' : 'CLIENT',  }
        save((d: any) => d.users.push(u)); if (biz) mkBiz(u.id)
      }
      localStorage.setItem('synqr_session', u.id); done(u, biz)
    } catch (e: any) { setMsg(e.message) }
  }

  const verifyTelegramLoginCode = async () => {
    if (!sb || !telegramChallengeId || !/^\d{6}$/.test(telegramLoginCode)) return setMsg('Введите шестизначный код из Telegram.')
    setOtpBusy(true); setMsg('')
    try {
      const { data, error } = await sb.functions.invoke('telegram-auth', { body: { action: 'verify-login-code', challenge_id: telegramChallengeId, code: telegramLoginCode } })
      if (error || !data?.ok || !data?.session) throw new Error(data?.error || error?.message || 'Не удалось подтвердить Telegram-код.')
      const { data: signed, error: sessionError } = await sb.auth.setSession(data.session)
      if (sessionError || !signed.user) throw sessionError || new Error('Не удалось завершить вход.')
      setAuthStep('form'); setTelegramChallengeId(''); setTelegramLoginCode('')
      await done(mapU(signed.user))
    } catch (e: any) { setMsg(e.message || 'Ошибка подтверждения Telegram-кода.') }
    finally { setOtpBusy(false) }
  }

  const verifySignupCode = async () => {
    if (!sb) return setMsg('Подтверждение почты недоступно в демо-режиме.')
    if (!/^\d{6}$/.test(otp)) return setMsg('Введите шестизначный код из письма.')
    setOtpBusy(true)
    setMsg('')
    try {
      const { data, error } = await sb.auth.verifyOtp({ email: f.email.trim(), token: otp, type: 'signup' })
      if (error || !data.user || !data.session) return setMsg('Код неверный или срок его действия истёк. Проверьте код или запросите новый.')
      if (f.role === 'BUSINESS') mkBiz(data.user.id)
      setAuthStep('form')
      await done(mapU(data.user), f.role === 'BUSINESS')
    } catch {
      setMsg('Не удалось проверить код. Проверьте подключение и попробуйте ещё раз.')
    } finally {
      setOtpBusy(false)
    }
  }

  const resendSignupCode = async () => {
    if (!sb || resendWait > 0 || otpBusy) return
    setOtpBusy(true)
    setMsg('')
    try {
      const { error } = await sb.auth.resend({ type: 'signup', email: f.email.trim() })
      if (error) return setMsg('Не удалось отправить код. Подождите немного и попробуйте снова.')
      setResendWait(60)
      setMsg('Новый код отправлен на вашу почту.')
    } catch {
      setMsg('Не удалось отправить код. Проверьте подключение и попробуйте снова.')
    } finally {
      setOtpBusy(false)
    }
  }

  const businessUrl = typeof window !== 'undefined' ? window.location.origin + '/#/b/' + businessSlug : 'https://synqr.ru/#/b/' + businessSlug

  if (businessSuccess) return (
    <section className="synqr-business-success mx-auto my-6 w-full max-w-xl rounded-[30px] border p-6 text-center md:p-8">
      <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-emerald-500/10 text-3xl text-emerald-500">✓</div>
      <p className="text-xs font-black uppercase tracking-[.18em] text-brand">SYNQR · бизнес-профиль</p>
      <h1 className="mt-2 text-3xl font-black">Готово!</h1>
      <p className="mx-auto mt-2 max-w-md text-sm opacity-75">Заявка на создание бизнеса отправлена на модерацию. QR-код и ссылка уже подготовлены — публичная карточка станет доступна после одобрения.</p>
      <div className="mx-auto my-5 inline-flex rounded-2xl bg-white p-3 shadow-lg"><QRCodeSVG value={businessUrl} size={176} level="M" /></div>
      <a className="synqr-business-link block break-all text-sm font-semibold" href={businessUrl} target="_blank" rel="noreferrer">{businessUrl}</a>
      <p className="mt-3 text-xs opacity-65">Пока заявка на проверке, ссылка не отображается в общем каталоге.</p>
      <button className={pri + ' mt-6 w-full'} onClick={() => go('cab')}>Перейти в профиль бизнеса</button>
    </section>
  )

  if (authStep === 'telegram-2fa') return (
    <div className={card + ' space-y-4'}>
      <div><p className="text-xs font-semibold uppercase tracking-[.12em] text-brand">SYNQR · второй этап</p><h1 className="text-xl font-bold mt-1">Подтвердите вход через Telegram</h1><p className="text-sm text-slate-500 mt-2">Мы отправили шестизначный код в привязанный Telegram. Код действует 5 минут.</p></div>
      <label className="block"><span className="text-xs text-slate-500">Код из Telegram</span><input className={inp + ' text-center text-2xl font-bold tracking-[.45em]'} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={telegramLoginCode} onChange={e=>setTelegramLoginCode(e.target.value.replace(/\D/g,'').slice(0,6))} disabled={otpBusy}/></label>
      {msg && <p role="status" className="text-sm text-red-600">{msg}</p>}
      <button className={pri+' w-full'} onClick={verifyTelegramLoginCode} disabled={otpBusy||telegramLoginCode.length!==6}>{otpBusy?'Проверяем…':'Подтвердить и войти'}</button>
      <button className={sec+' w-full'} onClick={()=>{setAuthStep('form');setTelegramChallengeId('');setTelegramLoginCode('');setMsg('')}} disabled={otpBusy}>Отмена</button>
    </div>
  )

  if (authStep === 'otp') return (
    <div className={card + ' space-y-4'}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[.12em] text-brand">SYNQR · подтверждение</p>
        <h1 className="text-xl font-bold mt-1">Подтвердите почту</h1>
        <p className="text-sm text-slate-500 mt-2">Мы отправили шестизначный код на <b className="text-ink">{f.email}</b>. Введите его ниже, чтобы завершить регистрацию.</p>
      </div>
      <label className="block">
        <span className="text-xs text-slate-500">Код из письма</span>
        <input
          className={inp + ' text-center text-2xl font-bold tracking-[.45em]'}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="Шестизначный код подтверждения"
          placeholder="000000"
          maxLength={6}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          disabled={otpBusy}
        />
      </label>
      {msg && <p role="status" className={'text-sm ' + (msg.includes('отправлен') ? 'text-aqua' : 'text-red-600')}>{msg}</p>}
      <button className={pri + ' w-full'} onClick={verifySignupCode} disabled={otpBusy || otp.length !== 6}>{otpBusy ? 'Проверяем…' : 'Подтвердить почту'}</button>
      <button className={sec + ' w-full'} onClick={resendSignupCode} disabled={otpBusy || resendWait > 0}>{resendWait > 0 ? 'Повторная отправка через ' + resendWait + ' сек.' : 'Отправить код повторно'}</button>
      <button className="w-full text-sm text-brand font-semibold" onClick={() => { setAuthStep('form'); setOtp(''); setMsg('') }} disabled={otpBusy}>Изменить email или данные регистрации</button>
    </div>
  )

  if (mode === 'choose') return (
    <section className="synqr-auth-welcome">
      <div className="synqr-auth-welcome-glow" aria-hidden="true" />
      <div className="synqr-auth-brand"><span className="synqr-auth-brand-mark">S</span><span>SYN<span>QR</span></span></div>
      <div className="synqr-auth-orbit" aria-hidden="true"><Ico n="qr" s={34}/><span>1 QR</span></div>
      <p className="synqr-auth-eyebrow">ОДНА ЭКОСИСТЕМА · МНОГО ВОЗМОЖНОСТЕЙ</p>
      <h1>Всё для бизнеса<br/><span>и клиентов</span></h1>
      <p className="synqr-auth-description">Войдите, чтобы управлять записями, избранным и своим профилем. Или создайте аккаунт за пару минут.</p>
      <div className="synqr-auth-actions">
        <button className="synqr-auth-primary" onClick={() => { setLoginKind('regular'); setMode('login'); setMsg('') }}><Ico n="user" s={19}/> Войти в аккаунт <span>→</span></button>
        <button className="synqr-auth-telegram" disabled={otpBusy} onClick={telegramLogin}><Ico n="send" s={19}/> Войти через Telegram</button>
        <button className="synqr-auth-register" onClick={() => { setLoginKind('regular'); setMode('register'); setMsg('') }}>Создать новый аккаунт</button>
        <button className="synqr-auth-admin" onClick={() => { setLoginKind('admin'); setMode('login'); setMsg('') }}>Вход для администратора</button>
      </div>
      {msg && <p role="status" className="synqr-auth-message">{msg}</p>}
      <p className="synqr-auth-footnote">SYNQR — один QR-код, целая бизнес-экосистема</p>
    </section>
  )

  return (
    <div className={card + ' space-y-3'}>
      <h1 className="text-xl font-bold">{mode === 'login' ? (loginKind === 'admin' ? 'Вход администратора' : 'Вход') : mode === 'register' ? 'Регистрация' : 'Восстановление пароля'}</h1>
      {mode === 'login' && <p className="text-xs text-slate-500">{loginKind === 'admin' ? 'Доступ только для аккаунтов со статусом ADMIN.' : 'Войдите как клиент или предприниматель.'}</p>}
      {mode === 'login' && <button className="text-xs text-brand text-left" onClick={() => { setMode('choose'); setMsg('') }}>← Назад к выбору входа</button>}
      {mode === 'register' && <div className="flex gap-2"><Pill on={f.role === 'CLIENT'} onClick={() => setF({ ...f, role: 'CLIENT' })}>Я клиент</Pill><Pill on={f.role === 'BUSINESS'} onClick={() => setF({ ...f, role: 'BUSINESS' })}>Я предприниматель</Pill></div>}
      {mode === 'register' && <Field l={f.role === 'BUSINESS' ? 'Имя владельца' : 'Имя'} value={f.name} onChange={set('name')} />}
      <Field l="Email" type="email" value={f.email} onChange={set('email')} />
      {mode !== 'reset' && <Field l="Пароль" type="password" value={f.pass} onChange={set('pass')} />}
      {mode === 'register' && f.role === 'BUSINESS' && <div className="synqr-business-form-card rounded-2xl border p-4 space-y-2">
        <div className="flex items-center justify-between gap-3"><div><b className="text-sm">Карточка бизнеса</b><p className="mt-1 text-xs opacity-70">Данные отправятся на модерацию после подтверждения почты.</p></div><span className="text-xl" aria-hidden="true">❄</span></div>
        <button type="button" className={sec + ' w-full'} onClick={() => setBusinessModalOpen(true)}>{f.company.trim() ? 'Продолжить заполнение карточки' : 'Заполнить данные бизнеса'}</button>
        <p className="text-xs opacity-65">{f.company.trim() && f.city.trim() && f.phone.trim() && f.desc.trim().length >= 10 ? 'Основные данные заполнены' : 'Название, категория, город, телефон и описание обязательны'}</p>
      </div>}
      {businessModalOpen && <div className="synqr-business-onboarding-backdrop" onClick={() => setBusinessModalOpen(false)}>
        <section className="synqr-business-onboarding" role="dialog" aria-modal="true" aria-labelledby="synqr-business-onboarding-title" onClick={e => e.stopPropagation()}>
          <header className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.16em] text-brand">Шаг 1 · карточка бизнеса</p><h2 id="synqr-business-onboarding-title" className="mt-1 text-xl font-black">Расскажите о бизнесе</h2><p className="mt-1 text-xs opacity-70">Эти сведения увидит команда модерации SYNQR.</p></div><button type="button" className="rounded-full px-3 py-1 text-xl" aria-label="Закрыть" onClick={() => setBusinessModalOpen(false)}>×</button></header>
          <div className="mt-4 grid gap-3"><Field l="Название компании" value={f.company} onChange={set('company')} /><label className="block"><span className="text-xs text-slate-500">Категория</span><BrandSelect className={inp} value={f.cat} onChange={set('cat')}>{db.cats.map((c: string) => <option key={c}>{c}</option>)}</BrandSelect></label><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Field l="Город" value={f.city} onChange={set('city')} /><Field l="Телефон" value={f.phone} onChange={set('phone')} /></div><Field l="Адрес (необязательно)" value={f.addr} onChange={set('addr')} /><Area l="Описание компании" value={f.desc} onChange={set('desc')} /></div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row"><button type="button" className={sec + ' flex-1'} onClick={() => setBusinessModalOpen(false)}>Позже</button><button type="button" className={pri + ' flex-1'} onClick={() => { if (f.company.trim().length < 2 || !f.city.trim() || f.phone.trim().length < 6 || f.desc.trim().length < 10) { setMsg('Заполните название, город, телефон и описание (от 10 символов).'); return } setMsg(''); setBusinessModalOpen(false) }}>Сохранить данные</button></div>
        </section>
      </div>}
      {mode === 'register' && <div className="synqr-consent-box rounded-2xl border border-sky-100 bg-sky-50/70 p-3.5 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">Документы SYNQR</div>
        <p className="text-xs leading-relaxed text-slate-600">Предварительные редакции доступны для ознакомления. На этом этапе регистрация не требует подтверждения этих документов.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-[#155EEF]">
          <a className="underline" href="#/terms" target="_blank" rel="noreferrer">Соглашение</a>
          <a className="underline" href="#/privacy" target="_blank" rel="noreferrer">Конфиденциальность</a>
          <a className="underline" href="#/personal-data-consent" target="_blank" rel="noreferrer">Обработка данных</a>
          <a className="underline" href="#/legal" target="_blank" rel="noreferrer">Все документы</a>
        </div>
      </div>}
      {msg && <p className={'text-sm ' + (msg.startsWith('Письмо') ? 'text-aqua' : 'text-red-600')}>{msg}</p>}
      <button className={pri + ' w-full'} onClick={submit}>{mode === 'login' ? 'Войти' : mode === 'register' ? 'Создать аккаунт' : 'Отправить письмо'}</button>
      <div className="flex justify-between text-sm text-brand">
        {mode === 'reset'
          ? <button onClick={() => { setMode('login'); setMsg('') }}>Вернуться ко входу</button>
          : <button onClick={() => { setMode(mode === 'login' ? 'register' : 'choose'); setLoginKind('regular'); setMsg('') }}>{mode === 'login' ? 'Создать аккаунт' : 'Уже есть аккаунт'}</button>}
        {mode !== 'reset' && <button onClick={() => setMode('reset')}>Забыли пароль?</button>}
      </div>
      {!sb && <p className="text-xs text-slate-400">Демо: biz@synqr.demo / demo123 (предприниматель), admin@synqr.demo / admin123 (админ).</p>}
    </div>
  )
}

const GROUPS: any[] = [['Красота и уход', 'scissors', ['Салоны красоты', 'Барбершопы', 'Мастера и специалисты']], ['Авто и сервис', 'car', ['Автосервисы', 'Ремонт']], ['Спорт и здоровье', 'dumbbell', ['Спорт', 'Здоровье и wellness']], ['Образование', 'cap', ['Образование']]]

function BizCard({ b, db, user, save }: any) {
  const live = (t: string) => t && new Date(t) > new Date(), td = new Date().toISOString().slice(0, 10)
  const hasPromo = (db.promotions || []).some((p: any) => p.bizId === b.id && p.status === 'active' && p.start <= td && p.end >= td)
  const rt = rating(db, b.id), prices = b.services.filter((s: any) => s.active).map((s: any) => s.price)
  const fav = (db.fav[user?.id] || []).includes(b.id)
  const toggle = (e: any) => { e.preventDefault(); user ? save((d: any) => { const a = d.fav[user.id] || []; d.fav[user.id] = fav ? a.filter((i: string) => i !== b.id) : [...a, b.id] }) : go('auth') }
  return <div className={card + ' !p-2 flex flex-col gap-2'}>
    <div className="relative">
      <a href={'#/b/' + b.slug}><Logo b={b} big /></a>
      <button aria-label="В избранное" onClick={toggle} className={'absolute top-2 right-2 w-8 h-8 rounded-full bg-white/80 flex items-center justify-center ' + (fav ? 'text-red-500' : 'text-slate-500')}><svg viewBox="0 0 24 24" width="18" height="18" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" /></svg></button>
      {(live(b.boostUntil) || hasPromo) && <div className="absolute left-2 bottom-2 flex gap-1">{live(b.boostUntil) && <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand text-white">Продвигается</span>}{hasPromo && <span className="text-[10px] px-2 py-0.5 rounded-full bg-aqua text-white">Акция</span>}</div>}
    </div>
    <div className="px-1 min-w-0">
      <a href={'#/b/' + b.slug} className="font-bold truncate flex items-center gap-1">{b.name}{b.status === 'approved' && <svg viewBox="0 0 24 24" width="16" height="16" className="shrink-0"><circle cx="12" cy="12" r="11" fill="#155EEF" /><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}</a>
      <div className="text-xs text-slate-500 truncate">{b.cat} · {b.city}</div>
      {rt.n > 0 && <div className="text-xs mt-1"><span className="text-amber-500">★</span> <b>{rt.avg.toFixed(1)}</b> <span className="text-slate-400">({rt.n} отзывов)</span></div>}
      <span className="inline-block mt-1.5 text-xs font-semibold text-brand bg-sky-50 rounded-full px-2.5 py-1">{prices.length ? 'от ' + rub(Math.min(...prices)) : 'Услуги скоро'}</span>
    </div>
    <a href={'#/b/' + b.slug} className={pri + ' block text-center'}>Записаться</a>
  </div>
}

function GuestProfile() {
  return <section className="synqr-guest-profile synqr-guest-profile--premium mx-auto my-8 w-full max-w-2xl rounded-[32px] border px-5 py-7 text-center md:px-10 md:py-10">
    <div className="synqr-guest-profile-top"><div className="synqr-guest-icon grid h-16 w-16 place-items-center rounded-[22px]"><Ico n="user" s={30} /></div><span className="synqr-guest-status"><i/> ЛИЧНЫЙ ПРОФИЛЬ SYNQR</span></div>
    <p className="mt-7 text-[10px] font-black uppercase tracking-[.2em] text-brand">ВАШЕ ПРОСТРАНСТВО В SYNQR</p>
    <h1 className="mt-3 text-3xl font-black tracking-tight md:text-4xl">Всё важное —<br/><span>в одном профиле</span></h1>
    <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed opacity-75">Войдите или создайте аккаунт, чтобы сохранять любимые бизнесы, управлять записями и получать уведомления.</p>
    <div className="synqr-guest-benefits">
      <div><Ico n="history" s={20}/><span>Мои записи</span></div>
      <div><Ico n="star" s={20}/><span>Избранное</span></div>
      <div><Ico n="info" s={20}/><span>Уведомления</span></div>
    </div>
    <div className="synqr-guest-actions">
      <a href="#/auth" className="synqr-guest-login">Войти в SYNQR <span>→</span></a>
      <a href="#/auth/register" className="synqr-guest-register">Создать аккаунт</a>
    </div>
    <div className="mt-6 flex items-center justify-center gap-2 text-xs opacity-55"><span>✦</span><span>SYNQR — один QR-код, целая бизнес-экосистема</span></div>
  </section>
}

function Home({ db, user, save, all, q }: any) {
  const [g, setG] = useState(-1), [city, setCity] = useState(''), [sort, setSort] = useState('pop')
  const ok = db.biz.filter((b: any) => b.status === 'approved')
  const cities = [...new Set(ok.map((b: any) => b.city))] as string[]
  const rest = db.cats.filter((c: string) => !GROUPS.some((x) => x[2].includes(c)))
  const boosted = (b: any) => b.boostUntil && new Date(b.boostUntil) > new Date() ? 1 : 0
  const cnt = (b: any) => db.bookings.filter((x: any) => x.bizId === b.id).length
  const list = ok.filter((b: any) => (g < 0 || (g < 4 ? GROUPS[g][2] : rest).includes(b.cat)) && (!city || b.city === city) && b.name.toLowerCase().includes((q || '').toLowerCase()))
    .sort((a: any, b: any) => boosted(b) - boosted(a) || (sort === 'rate' ? rating(db, b.id).avg - rating(db, a.id).avg : sort === 'name' ? a.name.localeCompare(b.name) : cnt(b) - cnt(a)))
  const filtering = all || q || g >= 0
  const Grid = ({ items }: any) => <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-5">{items.map((b: any) => <BizCard key={b.id} b={b} db={db} user={user} save={save} />)}</div>
  return <div className="synqr-home space-y-6">
    <section className="synqr-winter-banner relative overflow-hidden rounded-[30px] text-white p-6 md:p-10 min-h-[270px] md:min-h-[370px]">
      <div className="synqr-winter-banner-content relative z-10 max-w-[610px]">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] md:text-xs font-bold tracking-[.14em] uppercase"><span className="h-1.5 w-1.5 rounded-full bg-[#7AF4E4]"/> SYNQR · цифровая экосистема бизнеса</div>
        <h1 className="mt-5 text-[30px] md:text-[52px] leading-[1.02] font-black tracking-tight">ОДИН QR-КОД<br/><span className="text-[#9DEFFF]">ЦЕЛАЯ ЭКОСИСТЕМА</span></h1>
        <p className="mt-4 max-w-md text-white/85 text-sm md:text-base leading-relaxed">Одна ссылка объединяет страницу бизнеса, услуги, онлайн-запись и связь с клиентами.</p>
        <div className="mt-6 flex flex-wrap gap-3">{!user ? <><a href="#/auth/register" className="synqr-winter-primary">Зарегистрироваться</a><a href="#/auth/login" className="synqr-winter-secondary">Войти</a></> : <><a href="#/catalog" className="synqr-winter-primary">Открыть каталог</a><a href={user.role === 'BUSINESS' ? '#/cab' : '#/me'} className="synqr-winter-secondary">Мой профиль</a></>}</div>
      </div>
      <Qubi pose="wave" h={270} className="synqr-winter-mascot absolute right-3 md:right-10 bottom-0 floaty" />
      <div className="synqr-winter-stamp" aria-hidden="true">❄</div>
    </section>
    <div className="grid grid-cols-5 gap-1.5">
      {[...GROUPS.map((x: any) => [x[0], x[1]]), ['Ещё', 'grid']].map(([l, ic], i) => <button key={l} onClick={() => setG(g === i ? -1 : i)} className="flex flex-col items-center gap-1.5">
        <span className={'w-[62px] h-[62px] rounded-3xl flex items-center justify-center ' + (g === i ? 'bg-brand text-white' : 'bg-sky-50 text-brand')}><Ico n={ic} s={28} /></span>
        <span className="text-[11.5px] text-center leading-tight text-ink">{l}</span></button>)}
    </div>
    {all && <div className="flex gap-2"><BrandSelect className={inp} value={city} onChange={(e) => setCity(e.target.value)}><option value="">Все города</option>{cities.map((x) => <option key={x}>{x}</option>)}</BrandSelect><BrandSelect className={inp} value={sort} onChange={(e) => setSort(e.target.value)}><option value="pop">Популярные</option><option value="rate">По рейтингу</option><option value="name">По названию</option></BrandSelect></div>}
    {filtering ? (list.length ? <Grid items={list} /> : <Empty t="Ничего не найдено. Измените запрос или фильтры." />) : <>
      <div className="flex justify-between items-center"><h2 className="text-xl font-black">Популярные компании</h2><a href="#/catalog" className="text-brand font-semibold text-sm">Все →</a></div>
      <Grid items={list.slice(0, 4)} />
      {ok.length > 2 && <><h2 className="text-xl font-black">Новые компании</h2><Grid items={ok.slice().reverse().slice(0, 2)} /></>}
    </>}
  </div>
}
