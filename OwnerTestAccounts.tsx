import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { sb } from './store'
import { card, pri, dng, Field, Msg } from './ui'

const TYPES = [
  { role: 'CLIENT', title: 'Клиент', detail: 'Обычный клиентский аккаунт', icon: '👤' },
  { role: 'BUSINESS', title: 'Бизнес', detail: 'Обычный предприниматель · тариф FREE', icon: '🏪' }
]
const keyFor = (role: string) => 'synqr_test_session_' + role

export default function OwnerTestAccounts({ user }: any) {
  const [accounts, setAccounts] = useState<any>({})
  const [credentials, setCredentials] = useState<any>({ CLIENT: { email: '', password: '' }, BUSINESS: { email: '', password: '' } })
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')

  const refresh = () => {
    const next: any = {}
    for (const item of TYPES) {
      try { next[item.role] = JSON.parse(sessionStorage.getItem(keyFor(item.role)) || 'null') } catch { next[item.role] = null }
    }
    setAccounts(next)
  }
  useEffect(() => { refresh() }, [user?.id])

  const setField = (role: string, field: string, value: string) =>
    setCredentials((old: any) => ({ ...old, [role]: { ...old[role], [field]: value } }))

  const connect = async (role: string) => {
    if (!sb || user?.role !== 'OWNER' || busy) return
    const f = credentials[role]
    if (!/^\S+@\S+\.\S+$/.test(f.email) || f.password.length < 6) {
      setMessage('Введите email и пароль подключаемого аккаунта.')
      return
    }
    const env = (import.meta as any).env
    const temp = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    })
    setBusy(role); setMessage('')
    const { data, error } = await temp.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
    if (error || !data.session || !data.user) {
      setBusy('')
      setMessage(error?.message || 'Аккаунт не вернул активную сессию.')
      return
    }
    const { data: profile, error: profileError } = await temp.from('profiles').select('role,full_name').eq('id', data.user.id).maybeSingle()
    if (profileError || profile?.role !== role) {
      await temp.auth.signOut()
      setBusy('')
      setMessage(profileError?.message || 'Роль аккаунта не совпадает. Нужен обычный ' + (role === 'CLIENT' ? 'клиентский' : 'бизнес') + ' аккаунт.')
      return
    }
    sessionStorage.setItem(keyFor(role), JSON.stringify({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      user_id: data.user.id,
      email: data.user.email || f.email,
      name: profile.full_name || data.user.email || f.email,
      role
    }))
    setField(role, 'password', '')
    refresh()
    setBusy('')
    setMessage('Аккаунт подключён. Теперь можно открывать его одним нажатием.')
  }

  const enter = async (role: string) => {
    if (!sb || user?.role !== 'OWNER' || busy) return
    const account = accounts[role]
    if (!account?.refresh_token) return
    const { data: current } = await sb.auth.getSession()
    if (!current.session || current.session.user.id !== user.id) {
      setMessage('Сначала вернитесь в основной аккаунт владельца.')
      return
    }
    const owner = { access_token: current.session.access_token, refresh_token: current.session.refresh_token, owner_id: user.id }
    sessionStorage.setItem('synqr_owner_session', JSON.stringify(owner))
    setBusy(role); setMessage('')
    const { data, error } = await sb.auth.setSession({ access_token: account.access_token, refresh_token: account.refresh_token })
    if (error || !data.session) {
      sessionStorage.removeItem('synqr_owner_session')
      setBusy('')
      setMessage(error?.message || 'Не удалось переключить аккаунт. Подключите его заново.')
      return
    }
    sessionStorage.setItem(keyFor(role), JSON.stringify({ ...account, access_token: data.session.access_token, refresh_token: data.session.refresh_token }))
    location.hash = role === 'BUSINESS' ? '#/cab' : '#/me'
  }

  if (!sb) return <div className={card}>Переключение доступно после подключения Supabase.</div>
  return <div className="space-y-3">
    <div className={card + ' space-y-2'}>
      <div className="text-lg font-bold">Аккаунты для тестирования</div>
      <p className="text-sm text-slate-500">Здесь подключаются два отдельных обычных аккаунта. Их права и данные не смешиваются с аккаунтом владельца. Тестовые аккаунты не получают доступ к админ-панели.</p>
      <div className="rounded-2xl border border-sky-100 p-3 flex items-center gap-3">
        <div className="text-2xl">🛡️</div>
        <div className="min-w-0 flex-1"><b>Администратор / владелец</b><div className="text-xs text-slate-500">Ваш основной аккаунт · административные права</div></div>
        <span className="text-xs font-semibold text-aqua">Текущий</span>
      </div>
    </div>
    {TYPES.map((item) => {
      const account = accounts[item.role]
      const f = credentials[item.role]
      return <div key={item.role} className={card + ' space-y-3'}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 flex items-center justify-center text-2xl">{item.icon}</div>
          <div className="min-w-0 flex-1"><b>{item.title}</b><div className="text-xs text-slate-500">{item.detail}</div></div>
          {account && <span className="text-xs font-semibold text-aqua">Подключён</span>}
        </div>
        {account ? <>
          <div className="text-xs text-slate-500">{account.name} · {account.email}</div>
          <button className={pri + ' w-full'} disabled={!!busy} onClick={() => enter(item.role)}>{busy === item.role ? 'Переключаем…' : 'Войти как ' + item.title}</button>
          <button className={dng + ' w-full'} disabled={!!busy} onClick={() => { sessionStorage.removeItem(keyFor(item.role)); refresh(); setMessage('Сохранённая сессия отключена. Сам аккаунт не удалён.') }}>Отключить сохранённую сессию</button>
        </> : <>
          <p className="text-xs text-slate-500">Сначала зарегистрируйте отдельный аккаунт этого типа через обычную регистрацию SYNQR, затем подключите его здесь.</p>
          <Field l="Email аккаунта" type="email" autoComplete="off" value={f.email} onChange={(e: any) => setField(item.role, 'email', e.target.value)} />
          <Field l="Пароль аккаунта" type="password" autoComplete="off" value={f.password} onChange={(e: any) => setField(item.role, 'password', e.target.value)} />
          <button className={pri + ' w-full'} disabled={!!busy} onClick={() => connect(item.role)}>{busy === item.role ? 'Подключаем…' : 'Подключить аккаунт'}</button>
          <a className="block text-center text-sm text-brand" href="#/auth">Перейти к регистрации / входу</a>
        </>}
      </div>
    })}
    <Msg t={message} />
    <p className="text-xs text-slate-400">Сохранённые сессии хранятся только в текущей вкладке браузера. Не подключайте чужие аккаунты на общем устройстве.</p>
  </div>
}
