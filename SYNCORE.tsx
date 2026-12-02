import { useEffect, useState } from 'react'
import { sb } from './store'

type Business = {
  id: string
  name: string
  city: string | null
  status: string
  image_url: string | null
}

type Phase = 'checking' | 'choosing' | 'authorizing' | 'workspace' | 'empty' | 'error' | 'denied' | 'unavailable'

const statusLabel = (status: string) => {
  if (status === 'approved') return 'Опубликован'
  if (status === 'pending') return 'На проверке'
  if (status === 'blocked') return 'Ограничен'
  return 'Черновик'
}

export default function SYNCORE({ user }: { user: any }) {
  const [phase, setPhase] = useState<Phase>('checking')
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    const loadOwnedBusinesses = async () => {
      if (!sb) {
        if (alive) setPhase('unavailable')
        return
      }
      if (alive) { setPhase('checking'); setMessage('') }
      try {
        const { data: authData, error: authError } = await sb.auth.getUser()
        if (authError || !authData.user || authData.user.id !== user?.id) {
          if (alive) setPhase('denied')
          return
        }
        const { data, error } = await sb
          .from('businesses')
          .select('id,name,city,status,image_url')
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
            .select('id,name,city,status,image_url')
            .eq('id', rows[0].id)
            .eq('owner_id', user.id)
            .maybeSingle()
          if (verifyError) throw verifyError
          if (!alive) return
          if (!verified) { setPhase('denied'); return }
          setActiveBusiness(verified as Business)
          setPhase('workspace')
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
        .select('id,name,city,status,image_url')
        .eq('id', businessId)
        .eq('owner_id', user.id)
        .maybeSingle()
      if (error) throw error
      if (!data) {
        setActiveBusiness(null)
        setPhase('denied')
        return
      }
      setActiveBusiness(data as Business)
      setPhase('workspace')
    } catch (error: any) {
      setMessage(error?.message || 'Не удалось подтвердить права на выбранный бизнес.')
      setPhase('error')
    }
  }

  const backToProfile = () => {
    location.hash = user?.role === 'BUSINESS' ? '#/cab' : '#/me'
  }

  return <div className="syn-core-page" data-theme={document.documentElement.dataset.synqrTheme || 'dark'}>
    <div className="syn-core-inner">
      <header className="syn-core-topbar">
        <a href={user?.role === 'BUSINESS' ? '#/cab' : '#/me'} className="syn-core-back">← Профиль</a>
        <div className="syn-core-brand">SYN<span>CORE</span></div>
      </header>

      {phase === 'checking' && <section className="syn-core-card p-6 sm:p-8 text-center">
        <div className="syn-core-eyebrow">SYNQR BUSINESS SYSTEM</div>
        <h1 className="syn-core-title">Проверяем доступ</h1>
        <p className="syn-core-muted mt-3 text-sm">Проверяем аккаунт и доступные бизнесы…</p>
      </section>}

      {phase === 'authorizing' && <section className="syn-core-card p-6 sm:p-8 text-center">
        <div className="syn-core-eyebrow">SYNCORE SECURITY</div>
        <h1 className="syn-core-title">Подтверждаем доступ</h1>
        <p className="syn-core-muted mt-3 text-sm">Пока проверка не завершена, рабочие разделы закрыты.</p>
      </section>}

      {phase === 'choosing' && <section className="syn-core-card p-5 sm:p-7 space-y-4">
        <div>
          <div className="syn-core-eyebrow">BUSINESS SELECTION</div>
          <h1 className="syn-core-title">Какой бизнес открыть?</h1>
          <p className="syn-core-muted mt-2 text-sm">Выбери компанию, с которой будешь работать в SYNCORE. Доступ будет проверен перед входом.</p>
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

      {phase === 'workspace' && activeBusiness && <div className="space-y-5">
        <section className="syn-core-card p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="syn-core-eyebrow">SYNQR BUSINESS SYSTEM</div>
              <h1 className="syn-core-title">Рабочее пространство</h1>
              <p className="syn-core-muted mt-2 text-sm">Управление бизнесом в единой экосистеме SYNQR.</p>
            </div>
            {businesses.length > 1 && <button type="button" className="syn-core-switch" onClick={() => { setActiveBusiness(null); setPhase('choosing') }}>Сменить бизнес</button>}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] p-4">
            <span className="syn-core-business-avatar">{activeBusiness.image_url ? <img src={activeBusiness.image_url} alt="" /> : activeBusiness.name.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <strong className="block text-lg truncate">{activeBusiness.name}</strong>
              <p className="syn-core-muted text-sm">{activeBusiness.city || 'Город не указан'}</p>
            </div>
            <span className="syn-core-status">{statusLabel(activeBusiness.status)}</span>
          </div>
        </section>

        <section>
          <div className="mb-3">
            <div className="syn-core-eyebrow">WORKSPACE MODULES</div>
            <h2 className="mt-1 text-xl font-extrabold">Модули SYNCORE</h2>
            <p className="syn-core-muted mt-1 text-sm">Рабочие инструменты будут подключаться поэтапно.</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['OVERVIEW', 'Обзор', 'Сводка по выбранному бизнесу'],
              ['TEAM', 'Сотрудники', 'Команда и роли'],
              ['SCHEDULE', 'Графики', 'Рабочее время и смены'],
              ['PAYROLL', 'Зарплаты', 'Расчёт заработка'],
              ['EXPENSES', 'Расходы', 'Затраты и категории'],
              ['FINANCE', 'Финансы', 'Бюджеты, долги и денежные потоки'],
              ['TASKS', 'Задачи', 'Поручения и процессы'],
              ['ANALYTICS', 'Аналитика', 'Отчёты и показатели']
            ].map(([code, title, description]) => <article key={code} className="syn-core-module">
              <div className="syn-core-module-code">{code}</div>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="mt-3 inline-block text-[10px] font-bold text-[#12B8A6]">СЛЕДУЮЩИЙ ЭТАП</span>
            </article>)}
          </div>
        </section>
        <p className="syn-core-muted text-xs">Первая версия: защищённый вход и выбор бизнеса. Филиалы и финансовые операции пока не включены.</p>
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
        <button type="button" className="syn-core-back mt-5" onClick={() => location.reload()}>Повторить проверку</button>
      </section>}
    </div>
  </div>
}
