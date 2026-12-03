import { useEffect, useState } from 'react'
import { sb, run } from './store'

const panel='rounded-2xl border border-[#244879] bg-[linear-gradient(145deg,#10264C,#0B1933)] p-4 text-white space-y-3'
const btn='rounded-xl bg-gradient-to-r from-[#0878FF] to-[#155EEF] px-4 py-2.5 text-white font-bold disabled:opacity-50'
const secondary='rounded-xl border border-[#294A7B] bg-[#08172F] px-4 py-2.5 text-white font-semibold disabled:opacity-50'

export default function TelegramSettings({user}:any){
  const [prefs,setPrefs]=useState<any>({telegram_enabled:false,telegram_booking_updates:true,telegram_reminders:true})
  const [telegramId,setTelegramId]=useState<string|null>(null)
  const [linkUrl,setLinkUrl]=useState('')
  const [message,setMessage]=useState('')
  const [loading,setLoading]=useState(false)
  const load=async()=>{
    if(!sb||!user?.id)return
    const [p,t]=await Promise.all([
      sb.from('notification_preferences').select('*').eq('user_id',user.id).maybeSingle(),
      sb.from('profiles').select('telegram_id').eq('id',user.id).maybeSingle()
    ])
    if(p.error||t.error)throw p.error||t.error
    setPrefs(p.data||{telegram_enabled:false,telegram_booking_updates:true,telegram_reminders:true})
    setTelegramId(t.data?.telegram_id?String(t.data.telegram_id):null)
  }
  useEffect(()=>{load().catch((e:any)=>setMessage(e.message||'Не удалось загрузить настройки уведомлений.'))},[user?.id])
  const connect=async()=>{
    if(!sb)return
    setLoading(true);setMessage('');setLinkUrl('')
    try{
      const response=await fetch('/api/telegram/bot-info')
      const bot=await response.json()
      if(!response.ok||!bot.username)throw new Error(bot.error||'Telegram-бот пока не настроен на сервере.')
      const {data:token,error}=await sb.rpc('create_telegram_link_token')
      if(error)throw error
      if(!token)throw new Error('Сервер не выдал одноразовую ссылку.')
      setLinkUrl('https://t.me/'+bot.username+'?start='+encodeURIComponent(token))
      setMessage('Ссылка готова. Откройте Telegram и подтвердите подключение.')
    }catch(e:any){setMessage(e.message||'Не удалось создать ссылку подключения.')}
    finally{setLoading(false)}
  }
  const save=async()=>{
    if(!sb)return
    setLoading(true);setMessage('')
    try{
      await run(sb.from('notification_preferences').upsert({user_id:user.id,telegram_enabled:!!prefs.telegram_enabled,telegram_booking_updates:!!prefs.telegram_booking_updates,telegram_reminders:!!prefs.telegram_reminders},{onConflict:'user_id'}))
      await load();setMessage('Сохранено: настройки уведомлений обновлены.')
    }catch(e:any){setMessage(e.message||'Не удалось сохранить настройки.')}
    finally{setLoading(false)}
  }
  const disconnect=async()=>{
    if(!sb)return
    setLoading(true);setMessage('')
    try{
      const {error}=await sb.rpc('unlink_telegram_account')
      if(error)throw error
      setTelegramId(null);setLinkUrl('');setPrefs((p:any)=>({...p,telegram_enabled:false}))
      setMessage('Готово: Telegram отключён от профиля SYNQR.')
    }catch(e:any){setMessage(e.message||'Не удалось отключить Telegram.')}
    finally{setLoading(false)}
  }
  return <section className={panel}>
    <div><small className="text-[#00CFFF] font-bold tracking-widest">SYNQR NOTIFICATIONS</small><h3 className="mt-1 text-lg font-extrabold">Уведомления в Telegram</h3><p className="mt-1 text-xs text-white/65">Подключите бота SYNQR, чтобы получать напоминания о записях и важные уведомления.</p></div>
    <div className="rounded-xl border border-[#294A7B] bg-[#08172F] p-3 flex flex-wrap items-center justify-between gap-2">
      <div><b>{telegramId?'Telegram подключён':'Telegram не подключён'}</b><p className="text-xs text-white/60">{telegramId?'ID чата: '+telegramId:'Подключение выполняется через одноразовую ссылку.'}</p></div>
      {telegramId?<button className={secondary} disabled={loading} onClick={disconnect}>Отключить</button>:<button className={btn} disabled={loading} onClick={connect}>Подключить Telegram</button>}
    </div>
    {linkUrl&&<a href={linkUrl} target="_blank" rel="noreferrer" className={btn+' inline-flex'}>Открыть Telegram ↗</a>}
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!prefs.telegram_enabled} disabled={!telegramId} onChange={e=>setPrefs((p:any)=>({...p,telegram_enabled:e.target.checked}))}/>Включить уведомления Telegram</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!prefs.telegram_booking_updates} disabled={!telegramId||!prefs.telegram_enabled} onChange={e=>setPrefs((p:any)=>({...p,telegram_booking_updates:e.target.checked}))}/>Изменения записей и уведомления SYNQR</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!prefs.telegram_reminders} disabled={!telegramId||!prefs.telegram_enabled} onChange={e=>setPrefs((p:any)=>({...p,telegram_reminders:e.target.checked}))}/>Напоминания клиенту за 24 часа и 2 часа</label>
    </div>
    <button className={secondary} disabled={loading} onClick={save}>Сохранить настройки</button>
    {message&&<p className="text-sm text-white/80">{message}</p>}
    <p className="text-[11px] text-white/55">Telegram подключается только после подтверждения в чате с ботом. Отключение можно выполнить здесь. Для отправки сообщений сервер использует защищённые Cloudflare secrets; ключи не хранятся в приложении.</p>
  </section>
}
