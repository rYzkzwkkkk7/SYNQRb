import { Ico } from './ui'

export default function Notifications({db,save,user}:any){
  const theme=typeof document!=='undefined'&&document.documentElement.dataset.synqrTheme==='light'?'light':'dark'
  const rows=(db.notes||[]).filter((n:any)=>n.userId===user.id).slice().sort((a:any,b:any)=>String(b.date||'').localeCompare(String(a.date||'')))
  const unread=rows.filter((n:any)=>!n.read).length
  const markRead=(id:string)=>save((d:any)=>{
    const row=d.notes.find((n:any)=>n.id===id&&n.userId===user.id)
    if(row)row.read=true
  },user.id)
  const markAll=()=>save((d:any)=>{
    d.notes.forEach((n:any)=>{if(n.userId===user.id)n.read=true})
  },user.id)
  return <div className="synqr-profile-page" data-theme={theme}>
    <div className="synqr-profile-inner">
      <header className="synqr-profile-header">
        <button type="button" className="synqr-profile-round" aria-label="Назад" onClick={()=>history.length>1?history.back():location.hash='#/'}>←</button>
        <a href="#/" className="synqr-profile-wordmark" aria-label="SYNQR"><span className="synqr-profile-s">S</span><span>SYNQR</span></a>
        <div className="flex justify-end">
          <span className="synqr-profile-round" aria-label={String(unread)+' непрочитанных'}><Ico n="bell" s={20}/></span>
        </div>
      </header>
      <section className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-bold tracking-[.2em]" style={{color:'var(--pf-cyan)'}}>SYNQR · INBOX</p><h1 className="mt-1 text-2xl sm:text-3xl font-black" style={{color:'var(--pf-text)'}}>Уведомления</h1><p className="mt-1 text-sm" style={{color:'var(--pf-muted)'}}>{unread?unread+' непрочитанных':'Все уведомления прочитаны'}</p></div>
          <button type="button" disabled={!unread} onClick={markAll} className="rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-40" style={{borderColor:'var(--pf-border)',background:'var(--pf-panel2)',color:'var(--pf-text)'}}>Прочитать все</button>
        </div>
        {rows.length?rows.map((n:any)=><article key={n.id} className="rounded-2xl border p-4 sm:p-5" style={{background:'var(--pf-panel2)',borderColor:'var(--pf-border)',color:'var(--pf-text)',boxShadow:'var(--pf-shadow)'}}>
          <div className="flex items-start gap-3">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{background:n.read?'transparent':'var(--pf-cyan)',border:n.read?'1px solid var(--pf-border)':'none'}}/>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{n.title||n.text||'Уведомление'}</h2><time className="text-xs" style={{color:'var(--pf-muted)'}}>{n.date||''}</time></div>
              {n.body&&<p className="mt-2 text-sm leading-relaxed" style={{color:'var(--pf-muted)'}}>{n.body}</p>}
              {!n.title&&!n.body&&<p className="mt-2 text-sm" style={{color:'var(--pf-muted)'}}>{n.text}</p>}
              {!n.read&&<button type="button" onClick={()=>markRead(n.id)} className="mt-3 rounded-lg border px-3 py-1.5 text-xs font-semibold" style={{borderColor:'var(--pf-border)',color:'var(--pf-blue)'}}>Отметить прочитанным</button>}
            </div>
          </div>
        </article>):<div className="rounded-2xl border p-8 text-center" style={{background:'var(--pf-panel2)',borderColor:'var(--pf-border)',color:'var(--pf-muted)'}}><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl" style={{background:'rgba(21,94,239,.12)',color:'var(--pf-blue)'}}><Ico n="bell" s={24}/></div><b style={{color:'var(--pf-text)'}}>Пока нет уведомлений</b><p className="mt-1 text-sm">Здесь появятся обновления ваших записей и сообщения от бизнесов.</p></div>}
      </section>
    </div>
  </div>
}
