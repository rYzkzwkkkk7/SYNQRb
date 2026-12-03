import { useEffect, useState } from 'react'
import { sb, run } from './store'
import { card, pri, sec, dng, inp, Field, Area, Pill, Badge, Empty, Msg, FT, FS } from './ui'

const TG = 'https://t.me/wlooxe'
const labelStatus: any = { new: 'Новое', progress: 'В работе', answered: 'Есть ответ', closed: 'Закрыто' }
const fmt = (v: string) => v ? new Date(v).toLocaleString('ru-RU', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : ''
const errText = (e: any) => e?.code === '42501' ? 'Недостаточно прав для этого действия.' : e?.message || 'Ошибка поддержки.'

function Thread({ ticket, messages, ownId }: any) {
  return <div className="space-y-2">
    {messages.map((m: any) => <div key={m.id} className={'max-w-[92%] rounded-2xl p-3 text-sm ' + (m.sender_role === 'staff' ? 'bg-sky-50 border border-sky-100 mr-auto' : 'bg-brand text-white ml-auto')}>
      <div className="text-[10px] font-bold opacity-65 mb-1">{m.sender_role === 'staff' ? 'SYNQR SUPPORT' : 'ВЫ'} · {fmt(m.created_at)}</div>
      <p className="whitespace-pre-wrap break-words">{m.message}</p>
      {m.sender_role === 'staff' && m.telegram_button && <a href={TG} target="_blank" rel="noreferrer" className="inline-flex mt-2 rounded-full bg-white border border-sky-200 text-brand px-3 py-2 text-xs font-bold">Связаться в Telegram ↗</a>}
    </div>)}
    {!messages.length && <p className="text-xs text-slate-400">История сообщений появится здесь.</p>}
  </div>
}

const LegalQuickLinks = () => <section className={card+' space-y-3'}>
  <div><h3 className="font-bold">Правила и документы SYNQR</h3><p className="mt-1 text-xs text-slate-500">Условия использования, безопасность и помощь с вопросами по аккаунту.</p></div>
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
    {[
      ['#/rules','Правила платформы','Запреты, предупреждения и блокировки'],
      ['#/business-rules','Предпринимателям','Требования к карточкам и услугам'],
      ['#/booking-rules','Записи и бронирование','Подтверждение и отмена записей'],
      ['#/terms','Пользовательское соглашение','Общие условия SYNQR'],
      ['#/privacy','Конфиденциальность','Обработка персональных данных'],
      ['#/legal','Все документы','Полный центр документов']
    ].map(([href,title,desc])=><a key={href} href={href} className="rounded-xl border border-sky-100 bg-sky-50/50 p-3 transition hover:border-brand/40 hover:bg-sky-50"><b className="block text-sm text-ink">{title} ↗</b><span className="mt-1 block text-[11px] leading-relaxed text-slate-500">{desc}</span></a>)}
  </div>
</section>

export function SupportCenter({ user }: any) {
  const [tickets, setTickets] = useState<any[]>([])
  const [active, setActive] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [type, setType] = useState('question')
  const [topic, setTopic] = useState('')
  const [body, setBody] = useState('')
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const loadTickets = async () => {
    if (!sb) return setError('Поддержка доступна после подключения Supabase.')
    const { data, error } = await sb.from('feedback').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (error) return setError(errText(error))
    setTickets(data || [])
  }
  const loadMessages = async (id: string) => {
    if (!sb) return
    const { data, error } = await sb.from('feedback_messages').select('*').eq('feedback_id', id).order('created_at')
    if (error) return setError(errText(error))
    setMessages(data || [])
  }
  useEffect(() => { loadTickets() }, [user.id])
  useEffect(() => { if (active?.id) loadMessages(active.id); else setMessages([]) }, [active?.id])

  const createTicket = async () => {
    if (!topic.trim() || topic.trim().length < 3 || body.trim().length < 10) return setError('Тема — от 3 символов, описание — от 10.')
    if (!sb) return setError('Supabase не подключён.')
    setLoading(true); setError('')
    try {
      const row = await run(sb.from('feedback').insert({ user_id: user.id, user_name: user.name, type, topic: topic.trim(), message: body.trim() }).select('*').single())
      setTopic(''); setBody(''); await loadTickets(); setActive(row)
    } catch (e: any) { setError(errText(e)) }
    finally { setLoading(false) }
  }
  const sendReply = async () => {
    if (reply.trim().length < 2 || !active) return setError('Напишите сообщение.')
    setLoading(true); setError('')
    try {
      await run(sb!.from('feedback_messages').insert({ feedback_id: active.id, sender_id: user.id, message: reply.trim() }))
      setReply(''); await loadMessages(active.id); await loadTickets()
    } catch (e: any) { setError(errText(e)) }
    finally { setLoading(false) }
  }
  const lastUser = [...messages].reverse().find((m) => m.sender_role === 'user')
  const lastStaff = [...messages].reverse().find((m) => m.sender_role === 'staff')
  const waitingSince = lastUser?.created_at || active?.created_at
  const needsTelegram = !!active && (!lastStaff || new Date(lastStaff.created_at) < new Date(waitingSince)) && Date.now() - new Date(waitingSince).getTime() >= 24*60*60*1000
  return <div className="space-y-3">
    {!active ? <>
      <LegalQuickLinks />
      <div className={card+' space-y-3'}>
        <div><h2 className="font-bold text-lg">Центр поддержки SYNQR</h2><p className="text-sm text-slate-500">Создай обращение и продолжай диалог здесь. История сохраняется в аккаунте.</p></div>
        <div className="flex gap-2 flex-wrap">{Object.keys(FT).map((k)=><Pill key={k} on={type===k} onClick={()=>setType(k)}>{FT[k]}</Pill>)}</div>
        <Field l="Тема" value={topic} onChange={(e:any)=>setTopic(e.target.value)} placeholder="Кратко опиши вопрос"/>
        <Area l="Сообщение" value={body} onChange={(e:any)=>setBody(e.target.value)} placeholder="Что произошло?"/>
        <Msg t={error}/><button className={pri+' w-full'} disabled={loading} onClick={createTicket}>Создать обращение</button>
      </div>
      <div className="flex justify-between items-center"><b>Мои обращения</b><button className={sec} onClick={loadTickets}>Обновить</button></div>
      {tickets.length ? tickets.map((t:any)=><button key={t.id} onClick={()=>setActive(t)} className={card+' w-full text-left space-y-1'}><div className="flex justify-between gap-2"><b>{t.topic}</b><Badge t={labelStatus[t.status]||t.status}/></div><p className="text-xs text-slate-500">{FT[t.type]||t.type} · {fmt(t.created_at)}</p><p className="text-sm line-clamp-2">{t.message}</p></button>) : <Empty t="Обращений пока нет."/>}
    </> : <>
      <button className={sec} onClick={()=>setActive(null)}>← Все обращения</button>
      <div className={card+' space-y-1'}><div className="flex justify-between gap-2"><b>{active.topic}</b><Badge t={labelStatus[active.status]||active.status}/></div><div className="text-xs text-slate-500">{FT[active.type]||active.type} · {fmt(active.created_at)}</div><p className="text-sm whitespace-pre-wrap">{active.message}</p></div>
      <div className={card+' space-y-3'}><b>Переписка</b><Thread ticket={active} messages={messages} ownId={user.id}/>{active.status === 'closed' ? <p className="text-sm text-slate-500">Обращение закрыто. Создайте новое обращение, если вопрос снова актуален.</p> : <><Area l="Ваш ответ" value={reply} onChange={(e:any)=>setReply(e.target.value)} placeholder="Напишите дополнительную информацию…"/><Msg t={error}/><button className={pri+' w-full'} disabled={loading} onClick={sendReply}>Отправить сообщение</button></>}</div>
      {needsTelegram && <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 space-y-2"><b>Пока нет ответа больше 24 часов</b><p className="text-sm text-slate-600">Можно связаться с основателем SYNQR напрямую.</p><a href={TG} target="_blank" rel="noreferrer" className={pri+' inline-flex'}>Открыть Telegram ↗</a></div>}
    </>}
  </div>
}

export function SupportDesk({ user }: any) {
  const [tickets, setTickets] = useState<any[]>([])
  const [active, setActive] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [reply, setReply] = useState('')
  const [telegram, setTelegram] = useState(false)
  const [filter, setFilter] = useState('open')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const load = async () => {
    if (!sb) return
    const { data, error } = await sb.from('feedback').select('*').order('created_at', { ascending: false })
    if (error) setError(errText(error)); else setTickets(data || [])
  }
  const loadMessages = async (id: string) => {
    const { data, error } = await sb!.from('feedback_messages').select('*').eq('feedback_id', id).order('created_at')
    if (error) setError(errText(error)); else setMessages(data || [])
  }
  useEffect(() => { load() }, [])
  useEffect(() => { if (active?.id) loadMessages(active.id); else setMessages([]) }, [active?.id])
  const send = async () => {
    if (!active || reply.trim().length < 2) return setError('Напишите ответ.')
    setLoading(true); setError('')
    try {
      await run(sb!.from('feedback_messages').insert({ feedback_id: active.id, sender_id: user.id, message: reply.trim(), telegram_button: telegram }))
      await run(sb!.from('feedback').update({ status: 'answered', reply: reply.trim() }).eq('id', active.id))
      setReply(''); setTelegram(false); await loadMessages(active.id); await load()
      setActive((a:any)=>a ? {...a,status:'answered',reply:reply.trim()} : a)
    } catch (e:any) { setError(errText(e)) }
    finally { setLoading(false) }
  }
  const changeStatus = async (status: string) => {
    if (!active) return
    setLoading(true); setError('')
    try { await run(sb!.from('feedback').update({ status }).eq('id',active.id)); await load(); setActive((a:any)=>a?{...a,status}:a) }
    catch(e:any) { setError(errText(e)) } finally { setLoading(false) }
  }
  const visible = tickets.filter((t)=>filter==='all' || (filter==='open' ? t.status!=='closed' : t.status===filter))
  return <div className="space-y-3">
    <LegalQuickLinks />
    <div className="flex gap-2 flex-wrap">{[['open','Открытые'],['new','Новые'],['progress','В работе'],['answered','Отвеченные'],['all','Все']].map(([k,l])=><Pill key={k} on={filter===k} onClick={()=>setFilter(k)}>{l}</Pill>)}</div>
    <Msg t={error}/>
    {active ? <>
      <button className={sec} onClick={()=>setActive(null)}>← К обращениям</button>
      <div className={card+' space-y-1'}><div className="flex justify-between gap-2"><b>{active.topic}</b><Badge t={labelStatus[active.status]||active.status}/></div><div className="text-xs text-slate-500">{FT[active.type]||active.type} · {active.user_name} · {fmt(active.created_at)}</div><p className="text-sm whitespace-pre-wrap">{active.message}</p></div>
      <div className={card+' space-y-3'}><b>История диалога</b><Thread ticket={active} messages={messages}/><Area l="Ответ SYNQR" value={reply} onChange={(e:any)=>setReply(e.target.value)} placeholder="Напишите ответ пользователю…"/><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={telegram} onChange={(e)=>setTelegram(e.target.checked)}/>Добавить кнопку связи с основателем в этот ответ</label><button className={pri+' w-full'} disabled={loading} onClick={send}>Отправить ответ</button><div className="flex gap-2"><button className={sec} disabled={loading} onClick={()=>changeStatus('progress')}>В работу</button><button className={dng} disabled={loading} onClick={()=>changeStatus('closed')}>Закрыть</button></div></div>
    </> : visible.length ? visible.map((t:any)=><button key={t.id} onClick={()=>setActive(t)} className={card+' w-full text-left space-y-1'}><div className="flex justify-between gap-2"><b>{t.topic}</b><Badge t={labelStatus[t.status]||t.status}/></div><div className="text-xs text-slate-500">{FT[t.type]||t.type} · {t.user_name} · {fmt(t.created_at)}</div><p className="text-sm line-clamp-2">{t.message}</p></button>) : <Empty t="Обращений нет."/>}
  </div>
}
