import { useEffect, useState } from 'react'
import { sb, run } from './store'
import { ImageUpload } from './Upload'
import { Field, Pill, Empty, Msg, Notes, ST, rub, today, fmtD, freeSlots } from './ui'
import { todayInZone } from './time.js'

const panel = 'rounded-[26px] border border-[#1E3C70] bg-[linear-gradient(145deg,#0C1C3C,#071329)] text-white shadow-[0_14px_36px_-20px_rgba(0,100,255,.55)]'
const tile = 'rounded-2xl border border-[#244879] bg-[linear-gradient(145deg,#10264C,#0B1933)] p-3 text-left text-white active:scale-[.98] transition'
const blue = 'rounded-2xl bg-gradient-to-r from-[#0878FF] to-[#155EEF] px-4 py-3 text-white font-bold shadow-[0_8px_24px_-12px_#0878FF] active:scale-[.98] transition'
const field = 'w-full rounded-xl border border-[#294A7B] bg-[#08172F] text-white px-3 py-3 text-sm outline-none focus:border-[#00B8FF]'

export default function Me({ db, save, user }: any) {
  const [tab, setTab] = useState('profile')
  const [settings, setSettings] = useState(false)
  const [syModal, setSyModal] = useState(false)
  const [syname, setSyname] = useState('')
  const [syDraft, setSyDraft] = useState('')
  const [bio, setBio] = useState('')
  const [displayName, setDisplayName] = useState(user.name || '')
  const [avatar, setAvatar] = useState('')
  const [cover, setCover] = useState('')
  const [visibility, setVisibility] = useState('public')
  const [rs, setRs] = useState<any>(null), [nd, setNd] = useState(today()), [nt, setNt] = useState(''), [m, setM] = useState('')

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
  const Row = ({ x, canEdit }: any) => <div className={panel + ' p-4 space-y-3'}>
    <div className="flex justify-between gap-2"><div className="min-w-0"><a className="font-bold text-white" href={'#/b/' + biz(x.bizId)?.slug}>{biz(x.bizId)?.name || 'Бизнес'}</a><div className="text-sm text-slate-300">{x.svcName}{x.empName ? ' · ' + x.empName : ''}</div><div className="text-sm text-slate-300">{fmtD(x.date)} {x.time} · {rub(x.price)}</div></div><span className="text-xs rounded-full bg-blue-500/20 text-cyan-200 px-2 py-1 h-fit">{ST[x.status]}</span></div>
    {canEdit && <div className="flex gap-2"><button className={blue} onClick={() => { setRs(x); setNd(x.date); setNt(''); setM('') }}>Перенести</button><button className="rounded-xl bg-red-500/15 text-red-200 px-4 py-2" onClick={() => setSt(x,'cancelled')}>Отменить</button></div>}
  </div>

  return <div className="mx-auto w-full max-w-5xl min-h-[70vh] rounded-[30px] bg-[#020B2B] p-3 sm:p-5 space-y-4 text-white">
    <div className="flex items-center justify-between"><div><div className="text-xs tracking-[.25em] text-cyan-300 font-bold">SYNQR · PERSONAL SPACE</div><h1 className="text-2xl font-black">Мой профиль</h1></div><button onClick={() => setSettings(!settings)} aria-label="Настройки" className="h-11 w-11 rounded-full border border-blue-400/50 bg-[#10264C] text-cyan-200 text-xl">⚙</button></div>
    {settings && <section className={panel+' p-4 space-y-4'}><div className="flex justify-between"><b>Настройки профиля</b><button onClick={()=>setSettings(false)} className="text-cyan-300">Закрыть</button></div><ImageUpload label="Аватар профиля — загрузить, заменить или обрезать" kind="member-avatar" user={user} current={avatar} onDone={setAvatar} round/><ImageUpload label="Баннер профиля — загрузить, заменить или обрезать" kind="member-cover" user={user} current={cover} onDone={setCover} ratio={3} out={1200}/><Field l="Имя и фамилия" value={f.name} onChange={(e:any)=>setF({...f,name:e.target.value})}/><Field l="Телефон" value={f.phone} onChange={(e:any)=>setF({...f,phone:e.target.value})}/><Field l="Город" value={f.city} onChange={(e:any)=>setF({...f,city:e.target.value})}/><label className="block text-sm text-slate-300">Отображаемое имя<input className={field+' mt-1'} value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label><label className="block text-sm text-slate-300">О себе<textarea className={field+' mt-1'} rows={3} maxLength={240} value={bio} onChange={e=>setBio(e.target.value)}/></label><label className="block text-sm text-slate-300">Видимость профиля<select className={field+' mt-1'} value={visibility} onChange={e=>setVisibility(e.target.value)}><option value="public">Публичный</option><option value="private">Приватный</option></select></label><div className="flex flex-wrap gap-2"><button className={blue} onClick={savePersonal}>Сохранить данные</button>{syname && <button className={blue} onClick={()=>{setSyDraft(syname);setSyModal(true)}}>Изменить публичный профиль</button>}</div><Msg t={m}/></section>}
    <section className={panel+' overflow-hidden'}>
      <div role="button" tabIndex={0} onClick={()=>setSettings(true)} onKeyDown={e=>e.key==='Enter'&&setSettings(true)} className="relative h-36 sm:h-48 cursor-pointer bg-[radial-gradient(circle_at_70%_20%,#155EEF,#071329_65%)]">
        {cover && <img src={cover} className="w-full h-full object-cover opacity-80"/>}
        <div className="absolute inset-0 bg-gradient-to-t from-[#071329] to-transparent"/>
        <button onClick={()=>setSettings(true)} className="absolute right-3 top-3 rounded-full border border-white/30 bg-black/30 px-3 py-2 text-xs">Изменить баннер</button>
      </div>
      <div className="px-4 pb-4 -mt-12 relative">
        <div className="flex items-end gap-3">
          <button type="button" aria-label="Изменить аватар" onClick={()=>setSettings(true)} className="h-24 w-24 rounded-full border-4 border-[#0B1933] overflow-hidden bg-[#10264C] flex items-center justify-center text-3xl font-black">{avatar ? <img src={avatar} className="w-full h-full object-cover"/> : (displayName||user.name||'S')[0]}</button>
          <div className="pb-2 min-w-0"><h2 className="text-xl font-black truncate">{displayName || user.name}</h2><div className="text-sm text-slate-300 truncate">{user.email}</div></div>
          <button onClick={()=>setSettings(true)} className="ml-auto mb-2 rounded-xl border border-blue-400/40 px-3 py-2 text-xs text-cyan-200">Изменить фото</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {syname ? <button onClick={()=>{setSyDraft(syname);setSyModal(true)}} className="rounded-full border border-cyan-400/50 bg-blue-500/15 px-4 py-2 text-sm text-cyan-200">@{syname} · Изменить</button> : <button onClick={()=>{setSyDraft('');setSyModal(true)}} className="rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-bold text-white">+ Создать SYNAME</button>}
          <span className="text-xs text-slate-400">Ваш цифровой ID SYNQR</span>
        </div>
        {bio && <p className="mt-3 text-sm text-slate-300">{bio}</p>}
      </div>
    </section>
    <div className="grid grid-cols-3 gap-2">
      {[[''+all.length,'Записей'],[''+favs.length,'Подписок'],[coins.toLocaleString('ru-RU'),'SYNQRE']].map(([v,l])=><div className={panel+' p-3 text-center'} key={l}><div className="text-xl font-black">{v}</div><div className="text-xs text-slate-400">{l}</div></div>)}
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {[['profile','Профиль'],['biz','Бизнесы'],['links','Связи'],['blocked','Блокировки'],['nexus','NEXUS']].map(([k,l])=><button key={k} onClick={()=>k==='nexus'?location.hash='#/nexus':setTab(k)} className={'rounded-2xl px-3 py-3 text-sm font-bold border '+(tab===k?'border-cyan-300 bg-blue-600/30 text-white':'border-[#294A7B] bg-[#0A1A34] text-slate-300')}>{l}</button>)}
    </div>
    {tab==='profile' && <div className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="font-bold">Мои возможности</h2><span className="text-xs text-cyan-300">Все возможности SYNQR</span></div>
      <div className="grid grid-cols-2 gap-3">{[['fav','★','Избранное',favs.length],['book','▣','Мои записи',all.length],['reviews','♥','Мои отзывы',db.reviews.filter((x:any)=>x.clientId===user.id).length],['nt','♧','Уведомления',unread],['nexus','✣','Мои связи','NEXUS']].map(([k,ic,l,n])=><button key={k as string} onClick={()=>k==='nexus'?location.hash='#/nexus':setTab(k==='fav'?'fav':k==='book'?'bk':k==='reviews'?'reviews':k==='nt'?'nt':'links')} className={tile}><span className="text-2xl text-cyan-300">{ic}</span><div className="font-bold">{l}</div><div className="text-xs text-slate-400">{n}</div></button>)}</div>
      <div className="flex items-center justify-between"><h2 className="font-bold">Мои бизнесы</h2><span className="text-xs text-cyan-300">{myBusinesses.length} активных</span></div>
      {myBusinesses.length ? myBusinesses.map((b:any)=><a key={b.id} href="#/cab" className={panel+' p-3 flex items-center gap-3'}><div className="w-14 h-14 rounded-xl overflow-hidden bg-blue-900">{b.img&&<img src={b.img} className="w-full h-full object-cover"/>}</div><div className="min-w-0 flex-1"><b>{b.name}</b><div className="text-xs text-slate-400">{b.cat} · {b.city}</div><div className="text-xs text-emerald-300">{b.status==='approved'?'Опубликован':b.status==='pending'?'На проверке':'Не опубликован'}</div></div><span className="text-cyan-300">›</span></a>) : <div className={panel+' p-4 text-sm text-slate-400'}>У вас пока нет бизнесов. <a className="text-cyan-300" href="#/auth/business">Создать бизнес</a></div>}
      <div className="flex items-center justify-between"><h2 className="font-bold">Активность</h2><button onClick={()=>setTab('bk')} className="text-xs text-cyan-300">Все записи ›</button></div>
      {all.slice(0,3).map((x:any)=><Row key={x.id} x={x}/>)}
    </div>}
    {tab==='biz' && <div className="space-y-3">{myBusinesses.map((b:any)=><a key={b.id} href="#/cab" className={panel+' p-4 block'}><b>{b.name}</b><div className="text-xs text-slate-400">{b.city} · {b.cat}</div></a>)}{!myBusinesses.length&&<Empty t="Бизнесы пока не подключены."/>}</div>}
    {tab==='links' && <div className={panel+' p-4 space-y-3'}><h2 className="font-bold">Мои связи</h2><p className="text-sm text-slate-300">Сохранённые бизнесы и отношения доступны в NEXUS.</p><button className={blue} onClick={()=>location.hash='#/nexus'}>Открыть NEXUS и карту связей</button></div>}
    {tab==='blocked' && <section className={panel+' p-4 space-y-3'}>
      <div><h2 className="font-bold">Заблокированные аккаунты</h2><p className="mt-1 text-sm text-slate-300">Скрытые люди и бизнесы не показываются в каталоге и не могут отправлять тебе предложения NEXUS.</p></div>
      {(db.hiddenEntities || []).length === 0 && <p className="text-sm text-slate-400">Ты пока никого не блокировал.</p>}
      {(db.hiddenEntities || []).map((x: any) => {
        const person = (db.memberProfiles || []).find((p: any) => p.user_id === x.target_user_id)
        const business = db.biz.find((b: any) => b.id === x.target_business_id)
        const label = person ? (person.display_name || '@'+person.syname) : business?.name || 'Аккаунт'
        return <div key={x.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#294A7B] bg-[#0A1A34] p-3">
          <div className="min-w-0"><b className="block truncate">{label}</b><span className="text-xs text-slate-400">{person ? '@'+person.syname : 'Бизнес'}</span></div>
          <button className="shrink-0 rounded-lg border border-cyan-400/40 px-3 py-2 text-xs font-semibold text-cyan-200" onClick={()=>unblockEntity(x.id)}>Разблокировать</button>
        </div>
      })}
      <Msg t={m}/>
    </section>}
    {tab==='bk' && <div className="space-y-3"><h2 className="font-bold">Предстоящие записи</h2>{rs && <div className={panel+' p-4 space-y-3'}><b>Перенос записи</b><Field l="Новая дата" type="date" min={todayInZone(biz(rs.bizId)?.timezone || 'Europe/Moscow')} value={nd} onChange={(e:any)=>{setNd(e.target.value);setNt('')}}/><div className="flex flex-wrap gap-2">{slots.map((t:string)=><Pill key={t} on={t===nt} onClick={()=>setNt(t)}>{t}</Pill>)}</div><button className={blue} onClick={doResched}>Перенести</button><button className="text-sm text-cyan-300" onClick={()=>setRs(null)}>Закрыть</button></div>}{act.map((x:any)=><Row key={x.id} x={x} canEdit/>)}<h3 className="font-bold">История</h3>{hist.map((x:any)=><Row key={x.id} x={x}/>)}</div>}
    {tab==='fav' && <div className="space-y-2">{favs.map((b:any)=><a key={b.id} href={'#/b/'+b.slug} className={panel+' p-4 block'}>{b.name} · {b.city}</a>)}{!favs.length&&<Empty t="Избранное пока пусто."/>}</div>}
    {tab==='reviews' && <div className={panel+' p-4'}><h2 className="font-bold">Мои отзывы</h2>{db.reviews.filter((x:any)=>x.clientId===user.id).map((x:any)=><p key={x.id} className="mt-2 text-sm">{x.text}</p>)}</div>}
    {tab==='nt' && <Notes db={db} save={save} user={user}/>}
    {tab==='bk' && !all.length && <Empty t="Записей пока нет. Выберите бизнес в каталоге."/>}
    {tab==='fav' && null}
    {tab==='profile' && <div className={panel+' p-4 space-y-3'}><h2 className="font-bold">Персональные данные</h2><Field l="Имя" value={f.name} onChange={(e:any)=>setF({...f,name:e.target.value})}/><Field l="Телефон" value={f.phone} onChange={(e:any)=>setF({...f,phone:e.target.value})}/><Field l="Город" value={f.city} onChange={(e:any)=>setF({...f,city:e.target.value})}/><button className={blue} onClick={savePersonal}>Сохранить данные</button></div>}
    <Msg t={m}/>
    {syModal && <div className="fixed inset-0 z-50 bg-[#020817]/85 backdrop-blur-sm flex items-center justify-center p-4"><div className="w-full max-w-md rounded-[28px] border border-blue-400/40 bg-[#0A1A34] p-5 space-y-4 shadow-2xl"><div className="flex justify-between"><div><div className="text-xs tracking-widest text-cyan-300">SYNQR IDENTITY</div><h2 className="text-xl font-black">{syname?'Изменить SYNAME':'Создать SYNAME'}</h2></div><button onClick={()=>setSyModal(false)} className="text-slate-300">✕</button></div><label className="block text-sm text-slate-300">Уникальное имя<input className={field+' mt-1'} value={syDraft} onChange={e=>setSyDraft(e.target.value.replace(/[^a-zA-Z0-9_]/g,''))} placeholder="например, kirill_synqr"/></label><p className="text-xs text-slate-400">3–24 символа · латиница · цифры · подчёркивание</p><button className={blue+' w-full'} onClick={saveSyname}>Сохранить SYNAME</button><Msg t={m}/></div></div>}
  </div>
}
