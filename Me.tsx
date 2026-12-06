import { useEffect, useState } from 'react'
import { sb, run } from './store'
import { ImageUpload } from './Upload'
import BusinessLoyalty from './BusinessLoyalty'
import { Field, Pill, Empty, Msg, Notes, ST, rub, today, fmtD, freeSlots, go, BrandSelect, Ico } from './ui'
import { todayInZone } from './time.js'

const panel = 'rounded-[26px] border border-[#1E3C70] bg-[linear-gradient(145deg,#0C1C3C,#071329)] text-white shadow-[0_14px_36px_-20px_rgba(0,100,255,.55)]'
const tile = 'rounded-2xl border border-[#244879] bg-[linear-gradient(145deg,#10264C,#0B1933)] p-3 text-left text-white active:scale-[.98] transition'
const blue = 'rounded-2xl bg-gradient-to-r from-[#0878FF] to-[#155EEF] px-4 py-3 text-white font-bold shadow-[0_8px_24px_-12px_#0878FF] active:scale-[.98] transition'
const field = 'w-full rounded-xl border border-[#294A7B] bg-[#08172F] text-white px-3 py-3 text-sm outline-none focus:border-[#00B8FF]'

export default function Me({ db, save, user, initialTab = 'profile' }: any) {
  const [tab, setTab] = useState(initialTab)
  useEffect(() => { setTab(initialTab || 'profile') }, [initialTab])
  const [settings, setSettings] = useState(false)
  const [hasSyncoreAccess, setHasSyncoreAccess] = useState(false)
  const [businessMemberships, setBusinessMemberships] = useState<any[]>([])
  const [settingsSection, setSettingsSection] = useState<string|null>(null)
  const [syModal, setSyModal] = useState(false)
  const [syname, setSyname] = useState('')
  const [syDraft, setSyDraft] = useState('')
  const [bio, setBio] = useState('')
  const [displayName, setDisplayName] = useState(user.name || '')
  const [avatar, setAvatar] = useState('')
  const [cover, setCover] = useState('')
  const [visibility, setVisibility] = useState('public')
  const [rs, setRs] = useState<any>(null), [nd, setNd] = useState(today()), [nt, setNt] = useState(''), [m, setM] = useState('')
  const [telegramLinking, setTelegramLinking] = useState(false)
  const [telegramCode, setTelegramCode] = useState('')
  const [telegramLinked, setTelegramLinked] = useState(false)
  const [telegramTwoFactor, setTelegramTwoFactor] = useState(false)
  const [telegramActivity, setTelegramActivity] = useState<any[]>([])
  const [theme, setTheme] = useState<'dark'|'light'>(() => { try { return localStorage.getItem('synqr_profile_theme') === 'light' ? 'light' : 'dark' } catch { return 'dark' } })
  const [editTarget, setEditTarget] = useState<'avatar'|'cover'|null>(null)
  const [editProfile, setEditProfile] = useState(false)
  const [editNameDraft, setEditNameDraft] = useState('')
  const [editBioDraft, setEditBioDraft] = useState('')
  useEffect(() => { document.documentElement.dataset.synqrTheme = theme; try { localStorage.setItem('synqr_profile_theme', theme) } catch {} }, [theme])

  const p = db.prof[user.id] || {}
  const [f, setF] = useState({ name: p.name || user.name || '', phone: p.phone || '', city: p.city || '', avatar: p.avatar || '' })
  const myBusinesses = db.biz.filter((b: any) => b.owner === user.id)
  const all = db.bookings.filter((x: any) => x.clientId === user.id).sort((a: any, b: any) => (b.date + b.time).localeCompare(a.date + a.time))
  const act = all.filter((x: any) => ['pending', 'confirmed'].includes(x.status)), hist = all.filter((x: any) => !act.includes(x))
  const favs = db.biz.filter((b: any) => (db.fav[user.id] || []).includes(b.id))
  const unread = db.notes.filter((n: any) => n.userId === user.id && !n.read).length
  const coins = db.ledger.filter((x: any) => x.userId === user.id).reduce((s: number, x: any) => s + x.amount, 0)
  const biz = (id: string) => db.biz.find((b: any) => b.id === id)
  const rsCtx = (x: any) => { const b = biz(x.bizId); return { b, svc: { min: x.min }, emp: b?.employees.find((e: any) => e.id === x.empId) || null } }
  const slots = rs ? (() => { const c = rsCtx(rs); return c.b ? freeSlots(db, c.b, c.svc, c.emp, nd, rs.id) : [] })() : []

  const loadMember = async () => {
    if (!sb) return
    const { data, error } = await sb.from('member_profiles').select('*').eq('user_id', user.id).maybeSingle()
    if (error) { setM(error.message); return }
    setSyname(data?.syname || '')
    setBio(data?.bio || '')
    setDisplayName(data?.display_name || user.name || '')
    setAvatar(data?.avatar_url || p.avatar || '')
    setCover(data?.cover_url || '')
    setVisibility(data?.visibility || 'public')
  }
  useEffect(() => { loadMember() }, [user.id])
  useEffect(() => {
    let alive = true
    const loadBusinessMemberships = async () => {
      if (!sb) { setBusinessMemberships([]); setHasSyncoreAccess(false); return }
      const { data, error } = await sb.from('syncore_members').select('business_id,user_id,employee_id,role,status,created_at').eq('user_id', user.id).eq('status', 'active').order('created_at', { ascending: false })
      if (!alive) return
      if (error) { setBusinessMemberships([]); setHasSyncoreAccess(false); return }
      const rows = data || []
      setHasSyncoreAccess(rows.length > 0)
      const businessIds = Array.from(new Set(rows.map((x: any) => x.business_id)))
      const employeeIds = Array.from(new Set(rows.map((x: any) => x.employee_id).filter(Boolean)))
      const [businessResult, employeeResult] = await Promise.all([
        businessIds.length ? sb.from('businesses').select('id,name,slug,city,image_url,status').in('id', businessIds) : Promise.resolve({ data: [], error: null } as any),
        employeeIds.length ? sb.from('employees').select('id,business_id,name,photo,is_active').in('id', employeeIds) : Promise.resolve({ data: [], error: null } as any)
      ])
      if (!alive) return
      const businessById = new Map((businessResult.data || []).map((x: any) => [x.id, x]))
      const employeeById = new Map((employeeResult.data || []).map((x: any) => [x.id, x]))
      setBusinessMemberships(rows.map((membership: any) => ({ ...membership, business: businessById.get(membership.business_id) || null, employee: employeeById.get(membership.employee_id) || null })))
    }
    loadBusinessMemberships()
    return () => { alive = false }
  }, [user.id])

  const linkTelegram = async () => {
    setM('')
    if (!sb) return setM('Не удалось подключиться к серверу. Обновите страницу и попробуйте снова.')
    const initData = (window as any).Telegram?.WebApp?.initData
    if (!initData) return setM('Откройте SYNQR через меню вашего Telegram-бота. Привязка доступна только внутри Telegram.')
    setTelegramLinking(true)
    try {
      const { data, error } = await sb.functions.invoke('telegram-auth', { body: { action: 'link', initData } })
      if (error) {
        let detail = error.message || 'Не удалось связать Telegram с аккаунтом.'
        try {
          const response = (error as any).context
          if (response && typeof response.json === 'function') {
            const payload = await response.clone().json()
            if (payload?.error) detail = payload.error
          }
        } catch {}
        setM(detail)
      }
      else if (data?.error) setM(data.error)
      else if (data?.ok) setM('Telegram успешно привязан. Теперь можно получать уведомления SYNQR в Telegram.')
      else setM('Сервер не подтвердил привязку. Попробуйте ещё раз.')
    } catch (e: any) {
      setM(e?.message || 'Ошибка соединения при привязке Telegram.')
    } finally {
      setTelegramLinking(false)
    }
  }

  useEffect(() => {
    if (!sb) return
    let alive = true
    const loadTelegramSecurity = async () => {
      const [{ data: profile }, { data: activity }] = await Promise.all([
        sb.from('profiles').select('telegram_id,telegram_2fa_enabled').eq('id', user.id).maybeSingle(),
        sb.from('telegram_account_activity').select('event,created_at,details').eq('user_id', user.id).order('created_at', { ascending: false }).limit(8)
      ])
      if (!alive) return
      setTelegramLinked(!!profile?.telegram_id)
      setTelegramTwoFactor(!!profile?.telegram_2fa_enabled)
      setTelegramActivity(activity || [])
    }
    loadTelegramSecurity()
    return () => { alive = false }
  }, [user.id])
  const verifyTelegramCode = async () => {
    if (!sb || !/^\d{6}$/.test(telegramCode)) return setM('Введите шестизначный код из Telegram.')
    setTelegramLinking(true); setM('')
    try {
      const { data, error } = await sb.functions.invoke('telegram-auth', { body: { action: 'verify-code', code: telegramCode } })
      if (error || !data?.ok) {
        let detail = data?.error || error?.message || 'Не удалось привязать Telegram.'
        try { const response = (error as any)?.context; if (response?.json) { const payload = await response.clone().json(); if (payload?.error) detail = payload.error } } catch {}
        throw new Error(detail)
      }
      setTelegramCode(''); setTelegramLinked(true); setM('Telegram успешно привязан. Бот отправил подтверждение в Telegram.')
      const { data: profile } = await sb.from('profiles').select('telegram_id,telegram_2fa_enabled').eq('id', user.id).maybeSingle()
      const { data: activity } = await sb.from('telegram_account_activity').select('event,created_at,details').eq('user_id', user.id).order('created_at', { ascending: false }).limit(8)
      setTelegramLinked(!!profile?.telegram_id); setTelegramTwoFactor(!!profile?.telegram_2fa_enabled); setTelegramActivity(activity || [])
    } catch (e: any) { setM(e.message || 'Ошибка привязки Telegram.') }
    finally { setTelegramLinking(false) }
  }

  const unblockEntity = async (id: string) => {
    if (!sb) return
    try { await run(sb.from('user_hidden_entities').delete().eq('id', id)); setM('Блокировка снята.') }
    catch (e: any) { setM(e.message || 'Не удалось снять блокировку.') }
  }

  const savePersonal = async () => {
    if (f.name.trim().length < 2) return setM('Введите имя')
    save((d: any) => { d.prof[user.id] = { ...f, name: f.name.trim() }; const u = d.users.find((i: any) => i.id === user.id); if (u) u.name = f.name.trim() })
    if (sb) {
      const { error } = await sb.from('profiles').update({ full_name: f.name.trim(), phone: f.phone, city: f.city }).eq('id', user.id)
      if (error) return setM(error.message)
      const { error: visibilityError } = await sb.from('member_profiles').update({ visibility, updated_at: new Date().toISOString() }).eq('user_id', user.id)
      if (visibilityError) return setM(visibilityError.message)
    }
    setM('Профиль сохранён')
  }
  const saveSyname = async () => {
    const handle = syDraft.trim().toLowerCase()
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) return setM('SYNAME: 3–24 символа, латиница, цифры и _.')
    if (displayName.trim().length < 2) return setM('Укажите имя профиля.')
    if (!sb) return setM('Для создания SYNAME нужна подключённая база данных.')
    setM('')
    try {
      const row = { user_id: user.id, syname: handle, display_name: displayName.trim(), bio: bio.trim().slice(0,240), avatar_url: avatar || null, cover_url: cover || null, visibility, updated_at: new Date().toISOString() }
      await run(sb.from('member_profiles').upsert(row, { onConflict: 'user_id' }))
      setSyModal(false); setM('SYNAME сохранён'); await loadMember()
    } catch (e: any) { setM(e.code === '23505' ? 'Этот SYNAME уже занят. Попробуйте другой.' : e.message) }
  }
  const setSt = (x: any, st: string) => save((d: any) => { const y = d.bookings.find((i: any) => i.id === x.id); if (y) y.status = st })
  const doResched = () => {
    if (!slots.includes(nt)) return setM('Выберите свободное время')
    save((d: any) => { const y = d.bookings.find((i: any) => i.id === rs.id); if (y) { y.date = nd; y.time = nt; y.status = 'pending' } })
    setRs(null); setNt(''); setM('Запись перенесена и ожидает подтверждения.')
  }
  const Row = ({ x, canEdit }: any) => <div className={panel + ' p-4 space-y-3 synqr-profile-data-card'}>
    <div className="flex justify-between gap-2"><div className="min-w-0"><a className="font-bold text-white" href={'#/b/' + biz(x.bizId)?.slug}>{biz(x.bizId)?.name || 'Бизнес'}</a><div className="text-sm text-slate-300">{x.svcName}{x.empName ? ' · ' + x.empName : ''}</div><div className="text-sm text-slate-300">{fmtD(x.date)} {x.time} · {rub(x.price)}</div></div><span className="text-xs rounded-full bg-blue-500/20 text-cyan-200 px-2 py-1 h-fit">{ST[x.status]}</span></div>
    {canEdit && <div className="flex gap-2"><button className={blue} onClick={() => { setRs(x); setNd(x.date); setNt(''); setM('') }}>Перенести</button><button className="rounded-xl bg-red-500/15 text-red-200 px-4 py-2" onClick={() => setSt(x,'cancelled')}>Отменить</button></div>}
  </div>

  const persistMemberPatch = async (patch: any) => {
    if (!sb) return setM('Изменения профиля сохранятся после подключения базы данных.')
    try {
      const row = { user_id: user.id, syname: syname || null, display_name: displayName || user.name || '', bio: bio || '', avatar_url: avatar || null, cover_url: cover || null, visibility, ...patch, updated_at: new Date().toISOString() }
      await run(sb.from('member_profiles').upsert(row, { onConflict: 'user_id' }))
      setM('Изменения сохранены')
    } catch (e: any) { setM(e.message || 'Не удалось сохранить профиль.') }
  }
  const saveProfileText = async () => {
    if (editNameDraft.trim().length < 2) return setM('Имя должно содержать минимум 2 символа.')
    const nextName = editNameDraft.trim(), nextBio = editBioDraft.trim().slice(0,240)
    setDisplayName(nextName); setBio(nextBio); setEditProfile(false)
    await persistMemberPatch({ display_name: nextName, bio: nextBio })
  }
  const roleLabel = user.role === 'OWNER' ? 'Владелец платформы' : user.role === 'ADMIN' ? 'Администратор' : user.role === 'BUSINESS' ? 'Предприниматель' : 'Пользователь'
  const roleTone = user.role === 'OWNER' ? 'owner' : user.role === 'ADMIN' ? 'admin' : 'client'
  const goTab = (next: string) => setTab(next)
  const tabTitles: Record<string, string> = { biz: 'Мои бизнесы', links: 'Активность', blocked: 'Заблокированные аккаунты', bk: 'Мои записи', fav: 'Избранное', reviews: 'Мои отзывы', nt: 'Уведомления' }
  return <div className="synqr-profile-page" data-theme={theme}>
    <div className="synqr-profile-inner">
      {tab === 'profile' && <header className="synqr-profile-header synqr-profile-header--home">
        <button type="button" className="synqr-profile-round" aria-label="Назад" onClick={() => history.length > 1 ? history.back() : go('')}>←</button>
        <div className="synqr-profile-header-actions">
          <button type="button" className="synqr-profile-round" aria-label="Настройки профиля" onClick={() => setSettings(true)}>⚙</button>
          {(myBusinesses.length > 0 || hasSyncoreAccess) && <a href="#/syncore" className="synqr-profile-core-link"><strong>SYNCORE</strong><small>Управление бизнесом</small></a>}
        </div>
      </header>}

      {tab === 'profile' && <>
        <section className="synqr-profile-hero">
          <button type="button" className="synqr-profile-cover" aria-label="Изменить баннер" onClick={() => setEditTarget('cover')}>
            {cover && <img src={cover} alt="Баннер профиля" />}
            <span className="synqr-cover-shimmer" />
          </button>
          <button type="button" className="synqr-profile-avatar" aria-label="Изменить аватар" onClick={() => setEditTarget('avatar')}>
            {avatar ? <img src={avatar} alt="Аватар профиля" /> : <span className="synqr-avatar-fallback">S</span>}
            <span className="synqr-online-dot" />
          </button>
          <div className="synqr-profile-identity">
            <button type="button" className="synqr-profile-name" onClick={() => { setEditNameDraft(displayName || user.name || ''); setEditBioDraft(bio); setEditProfile(true) }}>{displayName || user.name || 'Пользователь'}</button>
            {syname ? <button type="button" className={'synqr-profile-handle '+roleTone} onClick={() => { setSyDraft(syname); setSyModal(true) }}>@{syname}</button> : <button type="button" className="synqr-profile-handle empty" onClick={() => { setSyDraft(''); setSyModal(true) }}>+ Создать SYNAME</button>}
            <div className="synqr-profile-online"><span /> Онлайн</div>
            {bio ? <button type="button" className="synqr-profile-bio" onClick={() => { setEditNameDraft(displayName || user.name || ''); setEditBioDraft(bio); setEditProfile(true) }}>{bio}</button> : <button type="button" className="synqr-profile-bio muted" onClick={() => { setEditNameDraft(displayName || user.name || ''); setEditBioDraft(''); setEditProfile(true) }}>Добавить описание профиля</button>}
            <span className={'synqr-role-pill '+roleTone}>{roleLabel}</span>
            {['ADMIN','OWNER'].includes(user.role) && <a href="#/admin" className="synqr-role-pill admin inline-flex items-center gap-2" aria-label="Открыть панель администратора">Админ <span aria-hidden="true">↗</span></a>}
            {businessMemberships.some((x:any)=>x.role==='specialist' && x.employee?.is_active === true) && <span className="synqr-role-pill specialist">Специалист SYNQR</span>}
          </div>
        </section>

        <section className="synqr-profile-stats">
          <div><strong>{all.length}</strong><span>Записей</span></div>
          <div><strong>{favs.length}</strong><span>Подписок</span></div>
          <div><strong>{coins.toLocaleString('ru-RU')}</strong><span>SYNQRE</span></div>
        </section>

        <BusinessLoyalty db={db} user={user} />
        <section className={panel + ' p-4 space-y-3 synqr-profile-security'}>
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">Безопасность аккаунта</h2><p className="text-xs text-slate-300 mt-1">Подключение Telegram и история защиты</p></div><span className={'text-xs rounded-full px-3 py-1 ' + (telegramLinked ? 'synqr-security-status synqr-security-status--linked' : 'synqr-security-status synqr-security-status--unlinked')}>{telegramLinked ? 'Telegram подключён' : 'Не подключён'}</span></div>
          {!telegramLinked && <div className="space-y-2"><p className="text-sm text-slate-300">1. Откройте бота <a className="text-cyan-300 underline" href="https://t.me/synqragent" target="_blank" rel="noreferrer">@synqragent</a> и отправьте команду <b>/auth</b>.</p><p className="text-sm text-slate-300">2. Введите полученный шестизначный код:</p><input className={field + ' text-center text-2xl tracking-[.4em]'} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={telegramCode} onChange={e => setTelegramCode(e.target.value.replace(/\D/g,'').slice(0,6))} /><button type="button" className={blue + ' w-full'} disabled={telegramLinking || telegramCode.length!==6} onClick={verifyTelegramCode}>{telegramLinking ? 'Проверяем…' : 'Подтвердить и привязать Telegram'}</button></div>}
          {telegramLinked && <div className="space-y-2"><p className="text-sm synqr-security-linked-copy">Telegram связан с этим аккаунтом.</p><p className="text-xs text-slate-300">Команда /auth в боте показывает недавние действия и позволяет запросить одноразовый вход или отвязать Telegram.</p><p className="text-xs text-slate-400">Двухэтапная проверка: {telegramTwoFactor ? 'включена' : 'пока не включена'}.</p></div>}
          {telegramActivity.length>0 && <div className="border-t border-white/10 pt-3"><b className="text-sm">Недавние действия</b><div className="mt-2 space-y-2">{telegramActivity.map((a:any,i:number)=><div key={i} className="flex justify-between gap-3 text-xs text-slate-300"><span>{({telegram_linked:'Telegram привязан',telegram_unlinked:'Telegram отвязан',login:'Вход в аккаунт',password_login:'Вход по паролю',telegram_2fa_enabled:'Включена Telegram 2FA',telegram_2fa_disabled:'Отключена Telegram 2FA'} as any)[a.event] || a.event}</span><time>{new Date(a.created_at).toLocaleString('ru-RU')}</time></div>)}</div></div>}
        </section>

        <section className="synqr-profile-businesses">
          <button type="button" className="synqr-business-heading" onClick={() => goTab('biz')}>
            <span className="synqr-business-link-icon">↗</span>
            <span><strong>Мои бизнесы</strong><small>{myBusinesses.length} активных бизнес{myBusinesses.length===1?'':'а'}</small></span>
            <b>›</b>
          </button>
          {myBusinesses.length ? myBusinesses.slice(0,2).map((b:any) => <div key={b.id} className="synqr-business-card">
            <a href={'#/b/'+b.slug} className="synqr-business-card-link">
              <span className="synqr-business-thumb">{b.img ? <img src={b.img} alt="" /> : <b>{b.name?.slice(0,1)}</b>}</span>
              <span className="synqr-business-info"><strong>{b.name}</strong><small>{b.cat || 'Бизнес'}{b.city ? ' · '+b.city : ''}</small><small className="synqr-business-state"><i />{b.status==='approved'?'Опубликован':b.status==='pending'?'На проверке':'Черновик'}</small></span>
              <span className="synqr-business-arrow">›</span>
            </a>
            {user.role === 'BUSINESS' && <a href="#/cab/manage" className="synqr-business-manage" aria-label={'Управлять бизнесом '+b.name} title="Настройки и управление бизнесом">⚙</a>}
          </div>) : <div className="synqr-profile-empty-business">Пока нет привязанных бизнесов · <a href="#/auth/business">Создать бизнес</a></div>}
        </section>

        {businessMemberships.length > 0 && <section className="synqr-profile-businesses synqr-specialist-memberships">
          <div className="synqr-business-heading"><span className="synqr-business-link-icon">✦</span><span><strong>Профессиональная деятельность</strong><small>{businessMemberships.length} активных подключений к бизнесам</small></span></div>
          {businessMemberships.map((membership:any) => {
            const business = membership.business, employee = membership.employee
            const roleName = membership.role === 'specialist' ? 'Специалист' : membership.role === 'manager' ? 'Управляющий' : membership.role === 'accountant' ? 'Бухгалтер' : membership.role === 'scheduler' ? 'Администратор расписания' : 'Участник команды'
            return <div key={membership.business_id} className="synqr-business-card synqr-specialist-membership-card">
              <a href={business?.slug ? '#/b/'+business.slug : '#/syncore'} className="synqr-business-card-link">
                <span className="synqr-business-thumb">{business?.image_url ? <img src={business.image_url} alt="" /> : <b>{business?.name?.slice(0,1) || 'S'}</b>}</span>
                <span className="synqr-business-info"><strong>{business?.name || 'Бизнес SYNQR'}</strong><small>{business?.city || 'Город не указан'}</small><small className="synqr-business-state"><i />{roleName}{employee?.name ? ' · '+employee.name : ''}</small></span>
                <span className="synqr-business-arrow">›</span>
              </a>
              {membership.role === 'specialist' && membership.employee?.is_active === true && syname && visibility === 'public' && <a className="synqr-specialist-profile-link" href={'#/u/'+syname}>Мой профиль специалиста ↗</a>}
            </div>
          })}
          {businessMemberships.some((x:any)=>x.role==='specialist') && (!syname || visibility !== 'public' || businessMemberships.some((x:any)=>x.role==='specialist' && (!x.employee || !x.employee.is_active))) && <p className="synqr-specialist-profile-hint">Для публичной карточки нужен открытый SYNAME и активная карточка сотрудника в бизнесе. Регистрация остаётся обычной — статус специалиста появляется только после принятия приглашения от бизнеса.</p>}
        </section>}

        <section className="synqr-profile-actions-grid">
          <button onClick={() => goTab('fav')}><b>☆</b><span>Избранное</span><small>({favs.length})</small><i aria-hidden="true">›</i></button>
          <button onClick={() => goTab('bk')}><b>▣</b><span>Мои записи</span><small>({all.length})</small><i aria-hidden="true">›</i></button>
          <button onClick={() => goTab('reviews')}><b>★</b><span>Отзывы</span><small>({db.reviews.filter((x:any)=>x.clientId===user.id).length})</small><i aria-hidden="true">›</i></button>
          <button onClick={() => location.hash='#/nexus'}><b>✣</b><span>Связи</span><small>(NEXUS)</small><i aria-hidden="true">›</i></button>
          <button onClick={() => goTab('links')}><b>▥</b><span>Активность</span><small>История</small><i aria-hidden="true">›</i></button>
          <button onClick={() => goTab('nt')}><b>♟</b><span>Уведомления</span><small>({unread} новых)</small><i aria-hidden="true">›</i></button>
        </section>
        <button type="button" className="synqr-profile-nexus-link" onClick={() => location.hash='#/nexus'}><span>↗</span> NEXUS Connect <b>›</b></button>
        <Msg t={m}/>
      </>}

      {tab !== 'profile' && <div className="synqr-profile-subpage-backdrop"><section className="synqr-profile-subpage" role="dialog" aria-modal="true">
        <header className="synqr-profile-subpage-header"><button type="button" className="synqr-profile-round" aria-label="Назад в профиль" onClick={() => setTab('profile')}>←</button><h1>{tabTitles[tab] || 'Раздел профиля'}</h1></header>
        {tab==='biz' && <div className="space-y-3"><h2>Мои бизнесы</h2>{myBusinesses.map((b:any)=><a key={b.id} href={'#/b/'+b.slug} className="synqr-subrow"><b>{b.name}</b><span>{b.city} · {b.cat}</span></a>)}{!myBusinesses.length&&<Empty t="Бизнесы пока не подключены."/>}</div>}
        {tab==='links' && <div className="space-y-3"><h2>Активность и связи</h2><p>История действий и связи доступны в NEXUS.</p><button className={blue} onClick={()=>location.hash='#/nexus'}>Открыть NEXUS</button></div>}
        {tab==='blocked' && <section className="space-y-3"><h2>Заблокированные аккаунты</h2><p>Скрытые люди и бизнесы не показываются в каталоге и не могут отправлять предложения NEXUS.</p>{(db.hiddenEntities||[]).length===0&&<p>Ты пока никого не блокировал.</p>}{(db.hiddenEntities||[]).map((x:any)=>{const person=(db.memberProfiles||[]).find((p:any)=>p.user_id===x.target_user_id);const business=db.biz.find((b:any)=>b.id===x.target_business_id);const label=person?(person.display_name||'@'+person.syname):business?.name||'Аккаунт';return <div key={x.id} className="synqr-subrow"><span><b>{label}</b><small>{person?'@'+person.syname:'Бизнес'}</small></span><button onClick={()=>unblockEntity(x.id)}>Разблокировать</button></div>})}</section>}
        {tab==='bk' && <div className="space-y-3"><h2>Мои записи</h2>{rs&&<div className="synqr-subrow space-y-3"><b>Перенос записи</b><Field l="Новая дата" type="date" min={todayInZone(biz(rs.bizId)?.timezone||'Europe/Moscow')} value={nd} onChange={(e:any)=>{setNd(e.target.value);setNt('')}}/><div className="flex flex-wrap gap-2">{slots.map((t:string)=><Pill key={t} on={t===nt} onClick={()=>setNt(t)}>{t}</Pill>)}</div><button className={blue} onClick={doResched}>Перенести</button><button onClick={()=>setRs(null)}>Закрыть</button></div>}{act.map((x:any)=><Row key={x.id} x={x} canEdit/>)}<h3>История</h3>{hist.map((x:any)=><Row key={x.id} x={x}/>)}</div>}
        {tab==='fav' && <div className="space-y-2"><h2>Избранное</h2>{favs.map((b:any)=><a key={b.id} href={'#/b/'+b.slug} className="synqr-subrow">{b.name} · {b.city}</a>)}{!favs.length&&<Empty t="Избранное пока пусто."/>}</div>}
        {tab==='reviews' && <div className="space-y-3"><h2>Мои отзывы</h2>{db.reviews.filter((x:any)=>x.clientId===user.id).map((x:any)=><p key={x.id} className="synqr-subrow">{x.text}</p>)}</div>}
        {tab==='nt' && <Notes db={db} save={save} user={user}/>}
        <Msg t={m}/>
      </section></div>}

      {settings && <div className="synqr-profile-modal-backdrop" onClick={() => setSettings(false)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR PROFILE</small><h2>Настройки профиля</h2></div><button onClick={()=>setSettings(false)}>✕</button></header>
        <div className="synqr-profile-settings-list">
          <button onClick={()=>{setSettings(false);setSettingsSection('theme')}}><span>◐</span><b>Оформление</b><small>Светлая или тёмная тема</small><i>›</i></button>
          <button onClick={()=>{setSettings(false);setSettingsSection('avatar')}}><span>◎</span><b>Аватар</b><small>Загрузить или заменить фото</small><i>›</i></button>
          <button onClick={()=>{setSettings(false);setSettingsSection('cover')}}><span>▰</span><b>Баннер профиля</b><small>Изменить обложку</small><i>›</i></button>
          <button onClick={()=>{setSettings(false);setSettingsSection('personal')}}><span>♙</span><b>Личные данные</b><small>Имя, телефон, город и видимость</small><i>›</i></button>
          <button onClick={()=>{setSettings(false);setSettingsSection('connections')}}><span>⌁</span><b>Способы входа и связи</b><small>Email и подключение Telegram</small><i>›</i></button>
          <button onClick={()=>{setSettings(false);setSyDraft(syname);setSyModal(true)}}><span>@</span><b>SYNAME</b><small>{syname?'Изменить уникальный адрес':'Создать уникальный адрес'}</small><i>›</i></button>
        </div>
      </section></div>}
      {settingsSection==='theme' && <div className="synqr-profile-modal-backdrop" onClick={()=>setSettingsSection(null)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR APPEARANCE</small><h2>Оформление</h2></div><button onClick={()=>setSettingsSection(null)}>✕</button></header>
        <div className="synqr-theme-picker"><b>Тема приложения</b><div><button className={theme==='dark'?'active':''} onClick={()=>{setTheme('dark');setSettingsSection(null)}}>Тёмная тема</button><button className={theme==='light'?'active':''} onClick={()=>{setTheme('light');setSettingsSection(null)}}>Светлая тема</button></div></div>
      </section></div>}
      {settingsSection==='avatar' && <div className="synqr-profile-modal-backdrop" onClick={()=>setSettingsSection(null)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR MEDIA</small><h2>Аватар профиля</h2></div><button onClick={()=>setSettingsSection(null)}>✕</button></header>
        <ImageUpload label="Загрузить или заменить аватар" kind="member-avatar" user={user} current={avatar} onDone={url=>{setAvatar(url);persistMemberPatch({avatar_url:url});setSettingsSection(null)}} round/>
      </section></div>}
      {settingsSection==='cover' && <div className="synqr-profile-modal-backdrop" onClick={()=>setSettingsSection(null)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR MEDIA</small><h2>Баннер профиля</h2></div><button onClick={()=>setSettingsSection(null)}>✕</button></header>
        <ImageUpload label="Загрузить или заменить баннер" kind="member-cover" user={user} current={cover} onDone={url=>{setCover(url);persistMemberPatch({cover_url:url});setSettingsSection(null)}} ratio={3} out={1200}/>
      </section></div>}
      {settingsSection==='connections' && <div className="synqr-profile-modal-backdrop" onClick={()=>setSettingsSection(null)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR ACCOUNT</small><h2>Способы входа и связи</h2></div><button onClick={()=>setSettingsSection(null)}>✕</button></header>
        <div className="rounded-2xl border border-slate-200/20 p-3 space-y-1"><b>Email</b><p className="text-sm opacity-75 break-all">{user.email?.endsWith('@telegram.synqr.ru') ? 'Не привязана — добавьте личный email ниже' : (user.email || 'Не указан')}</p><small className="opacity-60">Для изменения email используется подтверждение Supabase Auth.</small></div>
        <button className={blue+' w-full'} onClick={async()=>{const next=window.prompt('Новый email для аккаунта',user.email||'');if(!next)return;if(!/^\\S+@\\S+\\.\\S+$/.test(next.trim())){setM('Введите корректный email.');return}if(!sb){setM('Email можно изменить только в подключённом аккаунте.');return}const {error}=await sb.auth.updateUser({email:next.trim()});setM(error?error.message:'Письмо подтверждения отправлено на новый адрес. Изменение вступит в силу после подтверждения.')}}>{user.email?.endsWith('@telegram.synqr.ru')?'Привязать email':'Изменить email'}</button>
        <div className="rounded-2xl border border-slate-200/20 p-3 space-y-2"><b>Telegram</b><p className="text-sm opacity-75">{telegramLinked ? 'Telegram подключён к аккаунту.' : 'Привяжите Telegram для быстрого входа и уведомлений.'}</p>{!telegramLinked && <button className={blue+' w-full disabled:opacity-60'} disabled={telegramLinking} onClick={linkTelegram}>{telegramLinking ? 'Подключаем…' : 'Привязать Telegram'}</button>}</div>
        <div className="rounded-2xl border border-slate-200/20 p-3 space-y-3"><div className="flex items-center justify-between gap-3"><div><b>Двухэтапная аутентификация</b><p className="text-xs opacity-70 mt-1">После пароля SYNQR запросит одноразовый код в Telegram.</p></div><span className={'text-xs rounded-full px-2 py-1 '+(telegramTwoFactor?'bg-emerald-500/15 text-emerald-300':'bg-slate-500/15 opacity-70')}>{telegramTwoFactor?'Включена':'Выключена'}</span></div><button className={(telegramTwoFactor?'rounded-xl border border-red-400/40 text-red-300 px-4 py-3 font-semibold w-full':'rounded-xl bg-gradient-to-r from-[#0878FF] to-[#155EEF] text-white px-4 py-3 font-semibold w-full disabled:opacity-50')} disabled={!telegramLinked||telegramLinking} onClick={async()=>{if(!sb)return;setTelegramLinking(true);setM('');try{const {data,error}=await sb.functions.invoke('telegram-auth',{body:{action:'set-2fa',enabled:!telegramTwoFactor}});if(error||!data?.ok)throw new Error(data?.error||error?.message||'Не удалось изменить настройку.');setTelegramTwoFactor(!!data.enabled);const {data:activity}=await sb.from('telegram_account_activity').select('event,created_at,details').eq('user_id',user.id).order('created_at',{ascending:false}).limit(8);setTelegramActivity(activity||[]);setM(data.enabled?'Telegram 2FA включена. При следующем входе потребуется код.':'Telegram 2FA отключена.');}catch(e:any){setM(e.message||'Ошибка настройки 2FA.')}finally{setTelegramLinking(false)}}}>{telegramTwoFactor?'Выключить 2FA':'Включить 2FA'}</button>{!telegramLinked&&<p className="text-xs text-amber-300">Сначала привяжите Telegram. По умолчанию 2FA выключена.</p>}<Msg t={m}/></div>
        <div className="rounded-2xl border border-red-500/30 p-3 space-y-2"><b className="text-red-500">Удаление аккаунта</b><p className="text-sm opacity-75">Аккаунт и принадлежащие ему бизнес-карточки, услуги, сотрудники, записи и связанные данные будут удалены без возможности восстановления.</p><button className="w-full rounded-xl bg-red-600 px-4 py-3 font-semibold text-white" onClick={async()=>{if(!window.confirm('Удалить аккаунт и все принадлежащие вам бизнесы? Это действие необратимо.'))return;const {error}=await sb.functions.invoke('account-management',{body:{userId:user.id}});if(error){setM(error.message);return}await sb.auth.signOut();window.location.hash='#/';window.location.reload()}}>Удалить мой аккаунт</button></div>
      </section></div>}
      {settingsSection==='personal' && <div className="synqr-profile-modal-backdrop" onClick={()=>setSettingsSection(null)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR IDENTITY</small><h2>Личные данные</h2></div><button onClick={()=>setSettingsSection(null)}>✕</button></header>
        <Field l="Имя и фамилия" value={f.name} onChange={(e:any)=>setF({...f,name:e.target.value})}/>
        <Field l="Телефон" value={f.phone} onChange={(e:any)=>setF({...f,phone:e.target.value})}/>
        <Field l="Город" value={f.city} onChange={(e:any)=>setF({...f,city:e.target.value})}/>
        <label className="block text-sm">Видимость профиля<BrandSelect className={field+' mt-1'} value={visibility} onChange={e=>setVisibility(e.target.value)}><option value="public">Публичный</option><option value="private">Приватный</option></BrandSelect></label>
        <button className={blue} onClick={async()=>{await savePersonal();setSettingsSection(null)}}>Сохранить данные</button><Msg t={m}/>
      </section></div>}

      {editTarget && <div className="synqr-profile-modal-backdrop" onClick={()=>setEditTarget(null)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR MEDIA</small><h2>{editTarget==='avatar'?'Аватар профиля':'Баннер профиля'}</h2></div><button onClick={()=>setEditTarget(null)}>✕</button></header>
        <ImageUpload label={editTarget==='avatar'?'Загрузить или заменить аватар':'Загрузить или заменить баннер'} kind={editTarget==='avatar'?'member-avatar':'member-cover'} user={user} current={editTarget==='avatar'?avatar:cover} onDone={url=>{if(editTarget==='avatar'){setAvatar(url);persistMemberPatch({avatar_url:url})}else{setCover(url);persistMemberPatch({cover_url:url})}setEditTarget(null)}} round={editTarget==='avatar'} ratio={3} out={1200}/>
      </section></div>}

      {editProfile && <div className="synqr-profile-modal-backdrop" onClick={()=>setEditProfile(false)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR IDENTITY</small><h2>Данные профиля</h2></div><button onClick={()=>setEditProfile(false)}>✕</button></header>
        <Field l="Имя профиля" value={editNameDraft} onChange={(e:any)=>setEditNameDraft(e.target.value)}/>
        <label className="block text-sm">Описание<textarea className={field+' mt-1'} rows={4} maxLength={240} value={editBioDraft} onChange={e=>setEditBioDraft(e.target.value)}/></label>
        <button className={blue} onClick={saveProfileText}>Сохранить</button>
      </section></div>}

      {syModal && <div className="synqr-profile-modal-backdrop" onClick={()=>setSyModal(false)}><section className="synqr-profile-modal" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR IDENTITY</small><h2>{syname?'Изменить SYNAME':'Создать SYNAME'}</h2></div><button onClick={()=>setSyModal(false)}>✕</button></header>
        <label className="block text-sm">Уникальное имя<input className={field+' mt-1'} value={syDraft} onChange={e=>setSyDraft(e.target.value.replace(/[^a-zA-Z0-9_]/g,''))} placeholder="например, kirill_synqr"/></label>
        <p className="text-xs opacity-70">3–24 символа · латиница · цифры · подчёркивание</p>
        <button className={blue+' w-full'} onClick={saveSyname}>Сохранить SYNAME</button><Msg t={m}/>
      </section></div>}
    </div>
  </div>
}
