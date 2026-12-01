import { useEffect, useState } from 'react'
import { sb } from './store'
import { card, pri, sec, Empty, Msg } from './ui'

const TYPES = [
  { role: 'CLIENT', title: 'Клиент', detail: 'Обычный клиентский аккаунт', icon: '👤' },
  { role: 'BUSINESS', title: 'Бизнес', detail: 'Обычный предприниматель · тариф FREE', icon: '🏪' }
]

export default function OwnerTestAccounts({ user }: any) {
  const [accounts, setAccounts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')

  const load = async () => {
    if (!sb || user?.role !== 'OWNER') return
    setLoading(true)
    const { data, error } = await sb.functions.invoke('owner-test-accounts', { body: { action: 'list' } })
    if (error) setMessage(error.message || 'Не удалось подготовить тестовые аккаунты')
    else setAccounts(data?.accounts || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [user?.id])

  const restoreOwner = async (session: any) => {
    if (!sb) return
    await sb.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
    sessionStorage.removeItem('synqr_owner_session')
  }

  const enter = async (role: string) => {
    if (!sb || user?.role !== 'OWNER' || busy) return
    const { data: current, error: sessionError } = await sb.auth.getSession()
    if (sessionError || !current.session || current.session.user.id !== user.id) {
      setMessage('Не удалось подтвердить сессию владельца. Войдите заново.')
      return
    }
    const saved = { access_token: current.session.access_token, refresh_token: current.session.refresh_token, owner_id: user.id }
    sessionStorage.setItem('synqr_owner_session', JSON.stringify(saved))
    setBusy(role); setMessage('')
    const { data, error } = await sb.functions.invoke('owner-test-accounts', { body: { action: 'switch', role } })
    if (error || !data?.token_hash) {
      await restoreOwner(saved)
      setBusy('')
      setMessage(error?.message || 'Сервер не выдал безопасный ключ входа')
      return
    }
    const { error: verifyError } = await sb.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' })
    if (verifyError) {
      await restoreOwner(saved)
      setBusy('')
      setMessage(verifyError.message || 'Не удалось открыть тестовый аккаунт')
      return
    }
    location.hash = role === 'BUSINESS' ? '#/cab' : '#/me'
  }

  if (!sb) return <div className={card}>Переключение аккаунтов доступно только при подключённой Supabase.</div>
  if (loading) return <Empty t="Подготавливаем отдельные тестовые аккаунты…" />

  return <div className="space-y-3">
    <div className={card + ' space-y-2'}>
      <div className="text-lg font-bold">Тестовые аккаунты владельца</div>
      <p className="text-sm text-slate-500">Каждый режим — отдельный пользователь Supabase с собственными данными и обычными правами. Административные разрешения в тестовые аккаунты не копируются.</p>
      <div className="rounded-2xl border border-sky-100 p-3 flex items-center gap-3">
        <div className="text-2xl">🛡️</div>
        <div className="min-w-0 flex-1"><b>Администратор / владелец</b><div className="text-xs text-slate-500">Текущий аккаунт · полный доступ владельца</div></div>
        <span className="text-xs font-semibold text-aqua">Вы здесь</span>
      </div>
    </div>
    {TYPES.map((item) => {
      const account = accounts.find((x) => x.role === item.role)
      return <div key={item.role} className={card + ' flex flex-col gap-3'}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 flex items-center justify-center text-2xl">{item.icon}</div>
          <div className="min-w-0 flex-1"><b>{item.title}</b><div className="text-xs text-slate-500">{item.detail}</div><div className="text-xs text-slate-400">{account?.business_name || account?.email || 'Аккаунт будет создан автоматически'}</div></div>
        </div>
        <button className={pri + ' w-full'} disabled={!!busy || !account} onClick={() => enter(item.role)}>{busy === item.role ? 'Входим…' : 'Открыть как ' + item.title}</button>
      </div>
    })}
    <Msg t={message} />
    <button className={sec + ' w-full'} onClick={load} disabled={!!busy}>Обновить аккаунты</button>
  </div>
}
