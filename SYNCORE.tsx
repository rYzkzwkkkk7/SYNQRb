import { useEffect, useState } from 'react'
import { sb } from './store'
import { fromUtcToBusinessTime } from './time.js'

type Business = {
  id: string
  name: string
  city: string | null
  status: string
  image_url: string | null
  timezone: string
  open_time: string | null
  close_time: string | null
  days: number[] | null
  break_start: string | null
  break_end: string | null
}
type Employee = {
  id: string
  name: string
  is_active: boolean
  photo: string | null
  open_time: string | null
  close_time: string | null
}
type Service = { id: string; name: string; is_active: boolean; price_rub: number; duration_min: number }
type Booking = {
  id: string
  starts_at: string
  status: string
  svc_name: string | null
  client_name: string | null
  price_rub: number | null
  duration_min: number | null
  emp_name: string | null
}
type WorkspaceData = {
  bookingCount: number
  pendingCount: number
  upcoming: Booking[]
  services: Service[]
  employees: Employee[]
  employeeServices: { employee_id: string; service_id: string }[]
  members: { user_id: string; role: string | null }[]
}
type Phase = 'checking' | 'choosing' | 'authorizing' | 'loading' | 'workspace' | 'empty' | 'error' | 'denied' | 'unavailable'
type Module = 'overview' | 'team' | 'schedule'

const dayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const fullDayNames = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота']
const statusLabel = (status: string) => {
  if (status === 'approved') return 'Опубликован'
  if (status === 'pending') return 'На проверке'
  if (status === 'blocked') return 'Ограничен'
  return 'Черновик'
}
const bookingStatusLabel = (status: string) => ({
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждена',
  done: 'Завершена',
  rejected: 'Отклонена',
  cancelled: 'Отменена',
  noshow: 'Неявка'
}[status] || status)
const localDateLabel = (timestamp: string, timezone: string) => {
  try {
    return new Intl.DateTimeFormat('ru-RU', { timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(timestamp))
  } catch {
    return new Date(timestamp).toLocaleDateString('ru-RU')
  }
}
const formatTime = (timestamp: string, timezone: string) => {
  try { return fromUtcToBusinessTime(timestamp, timezone).time } catch { return '—' }
}
const dayList = (days: number[] | null | undefined) => (days || []).slice().sort((a, b) => a - b).map((day) => dayNames[day] || '').filter(Boolean)

async function loadWorkspaceData(businessId: string): Promise<WorkspaceData> {
  if (!sb) throw new Error('Подключение к базе данных недоступно.')
  const [allBookings, pendingBookings, upcoming, services, employees, members] = await Promise.all([
    sb.from('bookings').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    sb.from('bookings').select('id', { count: 'exact', head: true }).eq('business_id', businessId).eq('status', 'pending'),
    sb.from('bookings')
      .select('id,starts_at,status,svc_name,client_name,price_rub,duration_min,emp_name')
      .eq('business_id', businessId)
      .in('status', ['pending', 'confirmed'])
      .gte('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: true })
      .limit(5),
    sb.from('services').select('id,name,is_active,price_rub,duration_min').eq('business_id', businessId).order('name'),
    sb.from('employees').select('id,name,is_active,photo,open_time,close_time').eq('business_id', businessId).order('name'),
    sb.from('business_members').select('user_id,role').eq('business_id', businessId)
  ])
  const failed = [allBookings, pendingBookings, upcoming, services, employees, members].find((result) => result.error)
  if (failed?.error) throw failed.error

  const employeeRows = (employees.data || []) as Employee[]
  let employeeServices: WorkspaceData['employeeServices'] = []
  if (employeeRows.length) {
    const links = await sb.from('employee_services').select('employee_id,service_id').in('employee_id', employeeRows.map((employee) => employee.id))
    if (links.error) throw links.error
    employeeServices = links.data || []
  }

  return {
    bookingCount: allBookings.count || 0,
    pendingCount: pendingBookings.count || 0,
    upcoming: (upcoming.data || []) as Booking[],
    services: (services.data || []) as Service[],
    employees: employeeRows,
    employeeServices,
    members: members.data || []
  }
}

export default function SYNCORE({ user }: { user: any }) {
  const [phase, setPhase] = useState<Phase>('checking')
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null)
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null)
  const [activeModule, setActiveModule] = useState<Module>('overview')
  const [message, setMessage] = useState('')

  const openWorkspace = async (business: Business, alive: () => boolean = () => true) => {
    if (!sb) { setPhase('unavailable'); return }
    setPhase('loading')
    setMessage('')
    try {
      const data = await loadWorkspaceData(business.id)
      if (!alive()) return
      setActiveBusiness(business)
      setWorkspace(data)
      setActiveModule('overview')
      setPhase('workspace')
    } catch (error: any) {
      if (!alive()) return
      setMessage(error?.message || 'Не удалось загрузить данные выбранного бизнеса.')
      setPhase('error')
    }
  }

  useEffect(() => {
    let alive = true
    const loadOwnedBusinesses = async () => {
      if (!sb) {
        if (alive) setPhase('unavailable')
        return
      }
      setPhase('checking')
      setMessage('')
      try {
        const { data: authData, error: authError } = await sb.auth.getUser()
        if (authError || !authData.user || authData.user.id !== user?.id) {
          if (alive) setPhase('denied')
          return
        }
        const { data, error } = await sb
          .from('businesses')
          .select('id,name,city,status,image_url,timezone,open_time,close_time,days,break_start,break_end')
          .eq('owner_id', user.id)
          .order('created_at', { ascending: true })
        if (error) throw error
        const rows = (data || []) as Business[]
        if (!alive) return
        setBusinesses(rows)
        if (!rows.length) { setPhase('empty'); return }
        if (rows.length === 1) {
          setPhase('authorizing')
          const { data: verified, error: verifyError } = await sb
            .from('businesses')
            .select('id,name,city,status,image_url,timezone,open_time,close_time,days,break_start,break_end')
            .eq('id', rows[0].id)
            .eq('owner_id', user.id)
            .maybeSingle()
          if (verifyError) throw verifyError
          if (!alive) return
          if (!verified) { setPhase('denied'); return }
          await openWorkspace(verified as Business, () => alive)
          return
        }
        setPhase('choosing')
      } catch (error: any) {
        if (alive) {
          setMessage(error?.message || 'Не удалось проверить доступ к бизнесу.')
          setPhase('error')
        }
      }
    }
    loadOwnedBusinesses()
    return () => { alive = false }
  }, [user?.id])

  const authorizeBusiness = async (businessId: string) => {
    if (!sb || !user?.id) { setPhase('unavailable'); return }
    setPhase('authorizing')
    setMessage('')
    try {
      const { data, error } = await sb
        .from('businesses')
        .select('id,name,city,status,image_url,timezone,open_time,close_time,days,break_start,break_end')
        .eq('id', businessId)
        .eq('owner_id', user.id)
        .maybeSingle()
      if (error) throw error
      if (!data) {
        setActiveBusiness(null)
        setWorkspace(null)
        setPhase('denied')
        return
      }
      await openWorkspace(data as Business)
    } catch (error: any) {
      setMessage(error?.message || 'Не удалось подтвердить права на выбранный бизнес.')
      setPhase('error')
    }
  }

  const backToProfile = () => {
    location.hash = user?.role === 'BUSINESS' ? '#/cab' : '#/me'
  }
  const switchBusiness = () => {
    setActiveBusiness(null)
    setWorkspace(null)
    setMessage('')
    setPhase('choosing')
  }
  const timezone = activeBusiness?.timezone || 'Europe/Moscow'
  const activeServices = workspace?.services.filter((service) => service.is_active) || []
  const activeEmployees = workspace?.employees.filter((employee) => employee.is_active) || []
  const servicesForEmployee = (employeeId: string) => {
    const ids = (workspace?.employeeServices || []).filter((link) => link.employee_id === employeeId).map((link) => link.service_id)
    return (workspace?.services || []).filter((service) => ids.includes(service.id))
  }

  const moduleTabs: { id: Module; title: string; subtitle: string }[] = [
    { id: 'overview', title: 'Обзор', subtitle: 'Сводка бизнеса' },
    { id: 'team', title: 'Команда', subtitle: 'Сотрудники и доступы' },
    { id: 'schedule', title: 'Расписание', subtitle: 'Рабочее время' }
  ]

  return <div className="syn-core-page" data-theme={document.documentElement.dataset.synqrTheme || 'dark'}>
    <div className="syn-core-inner">
      <header className="syn-core-topbar">
        <a href={user?.role === 'BUSINESS' ? '#/cab' : '#/me'} className="syn-core-back">← Профиль</a>
        <div className="syn-core-brand">SYN<span>CORE</span></div>
      </header>

      {(phase === 'checking' || phase === 'authorizing' || phase === 'loading') && <section className="syn-core-card p-6 sm:p-8 text-center">
        <div className="syn-core-eyebrow">{phase === 'loading' ? 'SYNCORE WORKSPACE' : 'SYNCORE SECURITY'}</div>
        <h1 className="syn-core-title">{phase === 'checking' ? 'Проверяем доступ' : phase === 'authorizing' ? 'Подтверждаем доступ' : 'Загружаем данные'}</h1>
        <p className="syn-core-muted mt-3 text-sm">{phase === 'loading' ? 'Получаем актуальные записи, услуги и команду выбранного бизнеса…' : 'Рабочие разделы откроются после проверки аккаунта и прав владельца.'}</p>
      </section>}

      {phase === 'choosing' && <section className="syn-core-card p-5 sm:p-7 space-y-4">
        <div>
          <div className="syn-core-eyebrow">BUSINESS SELECTION</div>
          <h1 className="syn-core-title">Какой бизнес открыть?</h1>
          <p className="syn-core-muted mt-2 text-sm">Выбери компанию, с которой будешь работать в SYNCORE. Доступ будет проверен перед загрузкой данных.</p>
        </div>
        <div className="space-y-3">
          {businesses.map((business) => <button key={business.id} type="button" className="syn-core-business" onClick={() => authorizeBusiness(business.id)}>
            <span className="syn-core-business-avatar">{business.image_url ? <img src={business.image_url} alt="" /> : business.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate">{business.name}</strong>
              <small className="syn-core-muted block mt-1">{business.city || 'Город не указан'} · {statusLabel(business.status)}</small>
            </span>
            <span aria-hidden="true" className="text-xl text-[#12B8A6]">›</span>
          </button>)}
        </div>
      </section>}

      {phase === 'workspace' && activeBusiness && workspace && <div className="space-y-5">
        <section className="syn-core-card p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="syn-core-eyebrow">SYNQR BUSINESS SYSTEM</div>
              <h1 className="syn-core-title">Рабочее пространство</h1>
              <p className="syn-core-muted mt-2 text-sm">Управление бизнесом в единой экосистеме SYNQR.</p>
            </div>
            {businesses.length > 1 && <button type="button" className="syn-core-switch" onClick={switchBusiness}>Сменить бизнес</button>}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] p-4">
            <span className="syn-core-business-avatar">{activeBusiness.image_url ? <img src={activeBusiness.image_url} alt="" /> : activeBusiness.name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <strong className="block text-lg truncate">{activeBusiness.name}</strong>
              <p className="syn-core-muted text-sm">{activeBusiness.city || 'Город не указан'} · {timezone}</p>
            </div>
            <span className="syn-core-status">{statusLabel(activeBusiness.status)}</span>
          </div>
        </section>

        <nav className="grid grid-cols-3 gap-2" aria-label="Разделы SYNCORE">
          {moduleTabs.map((tab) => <button key={tab.id} type="button" aria-pressed={activeModule === tab.id} onClick={() => setActiveModule(tab.id)} className={'rounded-2xl border px-3 py-3 text-left transition ' + (activeModule === tab.id ? 'border-[#155EEF] bg-[#155EEF] text-white shadow-lg shadow-blue-950/20' : 'border-[var(--sc-border)] bg-[var(--sc-panel)] text-[var(--sc-text)]')}>
            <strong className="block text-sm">{tab.title}</strong>
            <small className={'mt-1 block text-[10px] ' + (activeModule === tab.id ? 'text-blue-100' : 'syn-core-muted')}>{tab.subtitle}</small>
          </button>)}
        </nav>

        {activeModule === 'overview' && <section className="space-y-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {[
              ['Всего записей', workspace.bookingCount, 'За всё время'],
              ['Ожидают ответа', workspace.pendingCount, 'Нужны действия'],
              ['Активные услуги', activeServices.length, 'В каталоге бизнеса'],
              ['Активные сотрудники', activeEmployees.length, 'В команде']
            ].map(([label, value, note]) => <article key={label as string} className="syn-core-card p-4 sm:p-5">
              <div className="text-2xl sm:text-3xl font-black text-[#12B8A6] tabular-nums">{value}</div>
              <h3 className="mt-2 text-sm font-bold">{label}</h3>
              <p className="syn-core-muted mt-1 text-[11px]">{note}</p>
            </article>)}
          </div>
          <section className="syn-core-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div><div className="syn-core-eyebrow">UPCOMING</div><h2 className="mt-1 text-lg font-extrabold">Ближайшие записи</h2></div>
              <button type="button" className="syn-core-switch" onClick={() => setActiveModule('schedule')}>Расписание</button>
            </div>
            {workspace.upcoming.length ? <div className="mt-4 space-y-2">
              {workspace.upcoming.map((booking) => <article key={booking.id} className="rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">{localDateLabel(booking.starts_at, timezone)} · {formatTime(booking.starts_at, timezone)}</strong>
                  <span className="rounded-full bg-[#12B8A6]/10 px-2.5 py-1 text-[10px] font-bold text-[#12B8A6]">{bookingStatusLabel(booking.status)}</span>
                </div>
                <div className="mt-2 text-sm font-semibold">{booking.svc_name || 'Услуга'}</div>
                <p className="syn-core-muted mt-1 text-xs">{booking.client_name || 'Клиент'}{booking.emp_name ? ' · ' + booking.emp_name : ''}</p>
              </article>)}
            </div> : <p className="syn-core-muted mt-4 rounded-2xl bg-[var(--sc-panel2)] p-4 text-sm">Будущих подтверждённых или ожидающих записей пока нет.</p>}
          </section>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="syn-core-card p-4 text-left" onClick={() => setActiveModule('team')}><div className="syn-core-eyebrow">TEAM</div><strong className="mt-1 block">Открыть команду →</strong><small className="syn-core-muted mt-1 block">Сотрудники и доступы</small></button>
            <button type="button" className="syn-core-card p-4 text-left" onClick={() => setActiveModule('schedule')}><div className="syn-core-eyebrow">SCHEDULE</div><strong className="mt-1 block">Открыть расписание →</strong><small className="syn-core-muted mt-1 block">Рабочие дни и часы</small></button>
          </div>
        </section>}

        {activeModule === 'team' && <section className="space-y-4">
          <div><div className="syn-core-eyebrow">TEAM MANAGEMENT</div><h2 className="mt-1 text-2xl font-extrabold">Команда</h2><p className="syn-core-muted mt-1 text-sm">Список специалистов синхронизирован с кабинетом бизнеса SYNQR.</p></div>
          <div className="grid grid-cols-2 gap-3">
            <article className="syn-core-card p-4"><div className="text-2xl font-black text-[#12B8A6]">{workspace.employees.length}</div><p className="syn-core-muted mt-1 text-xs">Всего специалистов</p></article>
            <article className="syn-core-card p-4"><div className="text-2xl font-black text-[#12B8A6]">{workspace.members.filter((member) => member.user_id !== user?.id).length + 1}</div><p className="syn-core-muted mt-1 text-xs">Аккаунтов с доступом, включая владельца</p></article>
          </div>
          {workspace.employees.length ? <div className="space-y-3">
            {workspace.employees.map((employee) => {
              const assigned = servicesForEmployee(employee.id)
              return <article key={employee.id} className="syn-core-card flex flex-wrap items-center gap-3 p-4">
                <div className="syn-core-business-avatar">{employee.photo ? <img src={employee.photo} alt="" /> : employee.name.slice(0, 1).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <strong className="block truncate">{employee.name}</strong>
                  <p className="syn-core-muted mt-1 text-xs">{employee.is_active ? 'Активный специалист' : 'Неактивный специалист'}</p>
                  <p className="syn-core-muted mt-1 text-xs">{assigned.length ? assigned.map((service) => service.name).join(' · ') : 'Услуги не назначены'}</p>
                </div>
                <span className={'rounded-full px-3 py-1 text-[10px] font-bold ' + (employee.is_active ? 'bg-[#12B8A6]/10 text-[#12B8A6]' : 'bg-slate-500/10 text-slate-400')}>{employee.is_active ? 'Активен' : 'Выключен'}</span>
              </article>
            })}
          </div> : <p className="syn-core-muted rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-panel)] p-5 text-sm">Сотрудники пока не добавлены. Добавить и изменить специалистов можно в текущем кабинете SYNQR.</p>}
          <article className="syn-core-card p-4 sm:p-5">
            <div className="syn-core-eyebrow">ACCESS & PERMISSIONS</div>
            <h3 className="mt-1 text-lg font-extrabold">Права доступа</h3>
            <p className="syn-core-muted mt-2 text-sm">Сейчас вход в SYNCORE подтверждается по владельцу бизнеса. Профиль специалиста в расписании не означает, что у человека есть отдельный аккаунт или доступ к управлению.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full border border-[var(--sc-border)] px-3 py-1.5 text-xs">Владелец · полный доступ</span>
              {workspace.members.filter((member) => member.user_id !== user?.id).map((member) => <span key={member.user_id} className="rounded-full border border-[var(--sc-border)] px-3 py-1.5 text-xs">{member.role || 'Участник'} · отдельный аккаунт</span>)}
            </div>
            <p className="syn-core-muted mt-3 text-xs">Настройка ролей и разрешений для сотрудников будет отдельным этапом. Сейчас изменить права из этого раздела нельзя.</p>
          </article>
        </section>}

        {activeModule === 'schedule' && <section className="space-y-4">
          <div><div className="syn-core-eyebrow">BUSINESS SCHEDULE</div><h2 className="mt-1 text-2xl font-extrabold">Расписание</h2><p className="syn-core-muted mt-1 text-sm">Отображается текущее расписание из кабинета SYNQR. Все часы указаны по часовому поясу бизнеса: {timezone}.</p></div>
          <article className="syn-core-card p-4 sm:p-5">
            <h3 className="font-extrabold">График бизнеса</h3>
            <div className="mt-3 flex flex-wrap gap-2">{dayList(activeBusiness.days).length ? dayList(activeBusiness.days).map((day) => <span key={day} className="rounded-full bg-[#12B8A6]/10 px-3 py-1.5 text-xs font-bold text-[#12B8A6]">{day}</span>) : <span className="syn-core-muted text-sm">Рабочие дни не настроены</span>}</div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--sc-panel2)] p-3"><small className="syn-core-muted block">Открытие</small><strong className="mt-1 block text-xl">{activeBusiness.open_time || '09:00'}</strong></div>
              <div className="rounded-xl bg-[var(--sc-panel2)] p-3"><small className="syn-core-muted block">Закрытие</small><strong className="mt-1 block text-xl">{activeBusiness.close_time || '18:00'}</strong></div>
            </div>
            {activeBusiness.break_start && activeBusiness.break_end ? <p className="syn-core-muted mt-3 text-sm">Перерыв: {activeBusiness.break_start}–{activeBusiness.break_end}</p> : <p className="syn-core-muted mt-3 text-sm">Перерыв не указан.</p>}
          </article>
          <article className="syn-core-card p-4 sm:p-5">
            <h3 className="font-extrabold">График специалистов</h3>
            <p className="syn-core-muted mt-1 text-xs">Если индивидуальные часы не заданы, используется график бизнеса.</p>
            <div className="mt-3 space-y-2">
              {workspace.employees.length ? workspace.employees.map((employee) => <div key={employee.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] p-3">
                <div><strong className="text-sm">{employee.name}</strong><p className="syn-core-muted text-xs">{employee.is_active ? 'Активен' : 'Неактивен'}</p></div>
                <strong className="text-sm">{employee.open_time || activeBusiness.open_time || '09:00'}–{employee.close_time || activeBusiness.close_time || '18:00'}</strong>
              </div>) : <p className="syn-core-muted text-sm">Нет специалистов для отображения графика.</p>}
            </div>
          </article>
          <p className="syn-core-muted text-xs">Изменение графика пока выполняется в кабинете SYNQR → Расписание и Команда. SYNCORE показывает те же сохранённые настройки и не создаёт отдельное расписание.</p>
        </section>}
      </div>}

      {phase === 'empty' && <section className="syn-core-card p-6 sm:p-8 text-center">
        <div className="syn-core-eyebrow">SYNCORE ACCESS</div>
        <h1 className="syn-core-title">Бизнес не найден</h1>
        <p className="syn-core-muted mt-3 text-sm">Чтобы открыть SYNCORE, сначала создай бизнес в SYNQR или войди под аккаунтом его владельца.</p>
        <a href="#/auth/business" className="mt-5 inline-flex rounded-xl bg-[#155EEF] px-5 py-3 font-bold text-white">Создать бизнес</a>
      </section>}

      {phase === 'denied' && <section className="syn-core-card p-6 sm:p-8 text-center">
        <div className="syn-core-eyebrow">SYNCORE SECURITY</div>
        <h1 className="syn-core-title">Нет доступа</h1>
        <p className="syn-core-muted mt-3 text-sm">Не удалось подтвердить, что этот бизнес принадлежит текущему аккаунту.</p>
        <button type="button" className="syn-core-back mt-5" onClick={backToProfile}>Вернуться в профиль</button>
      </section>}

      {phase === 'unavailable' && <section className="syn-core-card p-6 sm:p-8 text-center">
        <div className="syn-core-eyebrow">SYNCORE CONNECTION</div>
        <h1 className="syn-core-title">База данных недоступна</h1>
        <p className="syn-core-muted mt-3 text-sm">SYNCORE требует подключённую серверную авторизацию. Демо-режим не может подтвердить права владельца.</p>
        <button type="button" className="syn-core-back mt-5" onClick={backToProfile}>Вернуться в профиль</button>
      </section>}

      {phase === 'error' && <section className="syn-core-card p-6 sm:p-8 text-center">
        <div className="syn-core-eyebrow">SYNCORE ERROR</div>
        <h1 className="syn-core-title">Не удалось открыть систему</h1>
        <p className="syn-core-muted mt-3 text-sm">{message || 'Проверь подключение и попробуй снова.'}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button type="button" className="syn-core-back" onClick={() => location.reload()}>Повторить проверку</button>
          {businesses.length > 1 && <button type="button" className="syn-core-switch" onClick={switchBusiness}>Выбрать другой бизнес</button>}
        </div>
      </section>}
    </div>
  </div>
}
