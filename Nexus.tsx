import { useEffect, useState } from 'react'
import { sb, run } from './store'
import { ImageUpload } from './Upload'
import { card, pri, sec, inp, Field, Area, Pill, Badge, Empty, Msg , BrandSelect, BrandConfirm } from './ui'

const stateLabel: any = { pending: 'Ожидает ответа', accepted: 'Активна', declined: 'Отклонена' }
const safeErr = (e: any) => e?.code === '23505' ? 'Такой SYNAME уже занят или запрос уже существует.' : e?.message || 'Не удалось выполнить действие.'

export default function Nexus({ db, user }: any) {
  const [tab, setTab] = useState('map')
  const [profile, setProfile] = useState<any>(null)
  const [profiles, setProfiles] = useState<any[]>([])
  const [links, setLinks] = useState<any[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [members, setMembers] = useState<any[]>([])
  const [staff, setStaff] = useState<any[]>([])
  const [businesses, setBusinesses] = useState<any[]>([])
  const [syname, setSyname] = useState('')
  const [displayName, setDisplayName] = useState(user.name || '')
  const [bio, setBio] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [coverUrl, setCoverUrl] = useState('')
  const [visibility, setVisibility] = useState('public')
  const [search, setSearch] = useState('')
  const [groupName, setGroupName] = useState('')
  const [groupDesc, setGroupDesc] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [inviteBiz, setInviteBiz] = useState('')
  const [inviteStaffSyname, setInviteStaffSyname] = useState('')
  const [inviteStaffRole, setInviteStaffRole] = useState('manager')
  const [fusionFrom, setFusionFrom] = useState('')
  const [fusionTo, setFusionTo] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmAction, setConfirmAction] = useState<any>(null)
  const myBusinesses = db.biz.filter((b: any) => b.owner === user.id)
  const approvedBusinesses = myBusinesses.filter((b: any) => b.status === 'approved')
  const myIds = myBusinesses.map((b: any) => b.id)

  const load = async () => {
    if (!sb) { setMessage('NEXUS требует подключённую базу Supabase.'); return }
    setBusy(true)
    try {
      const [own, directory, rel, gs, gm, gst, biz] = await Promise.all([
        sb.from('member_profiles').select('*').eq('user_id', user.id).maybeSingle(),
        sb.from('member_profiles').select('*').order('syname').limit(100),
        sb.from('nexus_links').select('*').order('created_at', { ascending: false }),
        sb.from('business_groups').select('*').order('created_at', { ascending: false }),
        sb.from('business_group_members').select('*').order('created_at', { ascending: false }),
        sb.from('business_group_staff').select('*').order('created_at', { ascending: false }),
        sb.from('businesses').select('id,name,slug,city,owner_id,status').eq('status', 'approved').order('name').limit(150)
      ])
      const bad = [own,directory,rel,gs,gm,gst,biz].find((x: any) => x.error)
      if (bad) throw bad.error
      setProfile(own.data)
      setProfiles(directory.data || [])
      setLinks(rel.data || [])
      setGroups(gs.data || [])
      setMembers(gm.data || [])
      setStaff(gst.data || [])
      setBusinesses(biz.data || [])
      if (own.data) {
        setSyname(own.data.syname || '')
        setDisplayName(own.data.display_name || user.name || '')
        setBio(own.data.bio || '')
        setAvatarUrl(own.data.avatar_url || '')
        setCoverUrl(own.data.cover_url || '')
        setVisibility(own.data.visibility || 'public')
      }
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  useEffect(() => { load() }, [user.id])

  const saveProfile = async () => {
    const handle = syname.trim().toLowerCase()
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) return setMessage('SYNAME: 3–24 символа, только латиница, цифры и _.')
    if (displayName.trim().length < 2) return setMessage('Укажите отображаемое имя.')
    setBusy(true); setMessage('')
    try {
      const row = { user_id: user.id, syname: handle, display_name: displayName.trim(), bio: bio.trim().slice(0,240), avatar_url: avatarUrl.trim() || null, cover_url: coverUrl.trim() || null, visibility, updated_at: new Date().toISOString() }
      await run(sb!.from('member_profiles').upsert(row, { onConflict: 'user_id' }))
      setMessage('SYNAME и профиль сохранены.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }

  const requestLoopa = async (businessId: string) => {
    if (!sb) return
    setBusy(true); setMessage('')
    try {
      await run(sb.from('nexus_links').insert({ kind: 'loopa', from_user_id: user.id, to_business_id: businessId }))
      setMessage('Запрос LOOPA отправлен бизнесу.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const answerLink = async (id: string, status: string) => {
    setBusy(true); setMessage('')
    try {
      await run(sb!.from('nexus_links').update({ status }).eq('id', id))
      setMessage(status === 'accepted' ? 'Связь подтверждена.' : 'Запрос отклонён.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const createFusion = async () => {
    if (!fusionFrom || !fusionTo || fusionFrom === fusionTo) return setMessage('Выберите два разных бизнеса.')
    setBusy(true); setMessage('')
    try {
      await run(sb!.from('nexus_links').insert({ kind: 'fusion', from_business_id: fusionFrom, to_business_id: fusionTo }))
      setMessage('Предложение FUSION отправлено.')
      setFusionTo('')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const createGroup = async () => {
    if (groupName.trim().length < 2) return setMessage('Название группы — минимум 2 символа.')
    if (!approvedBusinesses.length) return setMessage('Для CLUSTER нужен опубликованный бизнес.')
    setBusy(true); setMessage('')
    try {
      const group = await run(sb!.from('business_groups').insert({ owner_id: user.id, name: groupName.trim(), description: groupDesc.trim() }).select('*').single())
      await run(sb!.from('business_group_members').insert({ group_id: group.id, business_id: approvedBusinesses[0].id, invited_by: user.id }))
      setGroupName(''); setGroupDesc(''); setSelectedGroup(group.id)
      setMessage('CLUSTER создан. Ваш бизнес добавлен.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const invite = async (groupId?: string) => {
    const targetGroup = groupId || selectedGroup
    if (!targetGroup || !inviteBiz) return setMessage('Выберите группу и бизнес для приглашения.')
    setBusy(true); setMessage('')
    try {
      await run(sb!.from('business_group_members').insert({ group_id: targetGroup, business_id: inviteBiz, invited_by: user.id }))
      setInviteBiz('')
      setMessage('Приглашение в CLUSTER отправлено.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const answerInvite = async (id: string, status: string) => {
    setBusy(true); setMessage('')
    try {
      await run(sb!.from('business_group_members').update({ status }).eq('id', id))
      setMessage(status === 'active' ? 'Бизнес присоединился к группе.' : 'Приглашение отклонено.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const inviteStaff = async (groupId: string) => {
    const handle = inviteStaffSyname.trim().toLowerCase()
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) return setMessage('Введите корректный публичный SYNAME.')
    setBusy(true); setMessage('')
    try {
      const { data, error } = await sb!.from('member_profiles').select('user_id').eq('syname', handle).eq('visibility', 'public').maybeSingle()
      if (error) throw error
      if (!data) throw new Error('Публичный участник с таким SYNAME не найден.')
      await run(sb!.from('business_group_staff').insert({ group_id: groupId, user_id: data.user_id, role: inviteStaffRole, invited_by: user.id }))
      setInviteStaffSyname('')
      setMessage('Приглашение в команду CLUSTER отправлено.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const answerStaffInvite = async (id: string, status: string) => {
    setBusy(true); setMessage('')
    try {
      await run(sb!.from('business_group_staff').update({ status }).eq('id', id))
      setMessage(status === 'active' ? 'Вы присоединились к команде CLUSTER.' : 'Приглашение отклонено.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const setStaffRole = async (id: string, role: string) => {
    setBusy(true); setMessage('')
    try {
      await run(sb!.from('business_group_staff').update({ role }).eq('id', id))
      setMessage('Роль участника обновлена.')
      await load()
    } catch (e: any) { setMessage(safeErr(e)) }
    finally { setBusy(false) }
  }
  const removeStaff = async (id: string) => setConfirmAction({message:'Удалить участника из команды CLUSTER?',confirm:async()=>{
    setConfirmAction(null);setBusy(true);setMessage('')
    try{await run(sb!.from('business_group_staff').delete().eq('id',id));setMessage('Участник удалён из команды.');await load()}
    catch(e:any){setMessage(safeErr(e))}finally{setBusy(false)}
  }})
  const removeGroupBusiness = async (id: string) => setConfirmAction({message:'Удалить бизнес из CLUSTER?',confirm:async()=>{
    setConfirmAction(null);setBusy(true);setMessage('')
    try{await run(sb!.from('business_group_members').delete().eq('id',id));setMessage('Бизнес удалён из CLUSTER.');await load()}
    catch(e:any){setMessage(safeErr(e))}finally{setBusy(false)}
  }})

  const incoming = links.filter((x) => x.to_business_id && myIds.includes(x.to_business_id) && x.status === 'pending')
  const loopa = links.filter((x) => x.kind === 'loopa')
  const fusion = links.filter((x) => x.kind === 'fusion')
  const myStaff = staff.filter((s) => s.user_id === user.id && s.status === 'active')
  const visibleGroups = groups.filter((g) => g.owner_id === user.id || myStaff.some((s) => s.group_id === g.id))
  const pendingStaffInvites = staff.filter((s) => s.user_id === user.id && s.status === 'pending')
  const pendingInvites = members.filter((m) => myIds.includes(m.business_id) && m.status === 'pending')
  const publicProfiles = profiles.filter((p) => p.visibility === 'public' && p.user_id !== user.id)
  const foundProfiles = publicProfiles.filter((p) => (p.syname + ' ' + p.display_name).toLowerCase().includes(search.toLowerCase()))
  const foundBusinesses = businesses.filter((b) => !myIds.includes(b.id) && (b.name + ' ' + (b.city || '')).toLowerCase().includes(search.toLowerCase()))
  const favs = db.biz.filter((b: any) => (db.fav[user.id] || []).includes(b.id))
  const acceptedLoopa = loopa.filter((x) => x.status === 'accepted')
  const acceptedFusion = fusion.filter((x) => x.status === 'accepted')
  const spotLabels = favs.slice(0,3).map((b:any) => b.name)
  const loopaLabels = acceptedLoopa.slice(0,3).map((x:any) => x.from_user_id === user.id
    ? businesses.find((b:any) => b.id === x.to_business_id)?.name || 'Бизнес'
    : profiles.find((p:any) => p.user_id === x.from_user_id)?.display_name || 'Клиент')
  const fusionLabels = acceptedFusion.slice(0,3).map((x:any) => {
    const partnerId = myIds.includes(x.from_business_id) ? x.to_business_id : x.from_business_id
    return businesses.find((b:any) => b.id === partnerId)?.name || 'Партнёр'
  })
  const clusterLabels = visibleGroups.slice(0,3).map((g:any) => g.name)
  const status = (s: string) => <Badge t={stateLabel[s] || s} />

  return <div className="space-y-5">
    <section className="rounded-[28px] p-5 md:p-7 text-white bg-[linear-gradient(120deg,#071A48,#155EEF_58%,#12A6A6)] relative overflow-hidden">
      <div className="absolute -right-8 -top-10 w-48 h-48 rounded-full border border-white/15" />
      <div className="absolute right-8 top-8 w-28 h-28 rounded-[30px] border border-white/20 rotate-12" />
      <div className="relative">
        <div className="text-[10px] tracking-[.22em] font-bold text-white/65">SYNQR · CONNECTION LAYER</div>
        <h1 className="text-3xl md:text-4xl font-black mt-2">NEXUS</h1>
        <p className="text-sm md:text-base text-white/80 max-w-xl mt-2">Твои люди, бизнесы и партнёрства — в одной карте связей.</p>
        <div className="flex flex-wrap gap-2 mt-4 text-xs"><span className="rounded-full bg-white/15 px-3 py-1.5">SYNAME · личный ID</span><span className="rounded-full bg-white/15 px-3 py-1.5">SPOT · сохранённое</span><span className="rounded-full bg-white/15 px-3 py-1.5">LOOPA · клиенты</span><span className="rounded-full bg-white/15 px-3 py-1.5">CLUSTER · группа</span><span className="rounded-full bg-white/15 px-3 py-1.5">FUSION · коллаборации</span></div>
      </div>
    </section>
    <div className="flex gap-2 overflow-x-auto pb-1">
      {([['map','Карта'],['syname','SYNAME'],['spot','SPOT'],['loopa','LOOPA'],['cluster','CLUSTER'],['fusion','FUSION']] as any[]).map(([k,l]) => <Pill key={k} on={tab===k} onClick={() => { setTab(k); setMessage('') }}>{l}</Pill>)}
    </div>
    <Msg t={message} />
    {tab === 'map' && <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[['SPOT',favs.length,'Личные сохранения'],['LOOPA',loopa.filter((x)=>x.status==='accepted').length,'Связи клиент–бизнес'],['FUSION',fusion.filter((x)=>x.status==='accepted').length,'Партнёрства'],['CLUSTER',visibleGroups.length,'Бизнес-группы']].map(([n,v,d]) => <div key={n as string} className={card}><div className="text-xs tracking-widest text-brand font-bold">{n}</div><div className="text-3xl font-black mt-1">{v}</div><div className="text-xs text-slate-500">{d}</div></div>)}
      </div>
      <div className={card + ' space-y-3'}>
        <div className="flex items-center justify-between"><b>Интерактивная карта NEXUS</b><span className="text-xs text-slate-400">{busy ? 'Синхронизация…' : 'Синхронизировано'}</span></div>
        <div className="relative h-[390px] sm:h-[420px] overflow-hidden rounded-3xl border border-sky-100 bg-[radial-gradient(circle_at_center,#EEF6FF,white_68%)]">
          <svg viewBox="0 0 600 360" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <path d="M300 180 L112 70 M300 180 L488 70 M300 180 L112 290 M300 180 L488 290" stroke="#9CBCEB" strokeWidth="2.5" strokeDasharray="7 7" fill="none" />
            <circle cx="300" cy="180" r="7" fill="#155EEF" />
            <circle cx="112" cy="70" r="4" fill="#12B8A6" /><circle cx="488" cy="70" r="4" fill="#12B8A6" />
            <circle cx="112" cy="290" r="4" fill="#12B8A6" /><circle cx="488" cy="290" r="4" fill="#12B8A6" />
          </svg>
          <div className="absolute left-[37%] top-[38%] z-10 flex h-[24%] w-[26%] flex-col items-center justify-center rounded-2xl border border-blue-200 bg-white p-2 text-center shadow-lg">
            <div className="text-[9px] font-bold tracking-widest text-brand">PERSONAL ID</div>
            <div className="max-w-full truncate text-sm sm:text-base font-black">{profile?.syname ? '@'+profile.syname : 'SYNAME'}</div>
            <div className="max-w-full truncate text-[10px] text-slate-500">{profile?.display_name || user.name}</div>
          </div>
          <button type="button" onClick={()=>setTab('spot')} className="absolute left-[3%] top-[5%] z-10 flex h-[27%] w-[30%] flex-col justify-center rounded-2xl border border-sky-200 bg-white/95 p-2 text-left shadow-sm hover:border-brand">
            <b className="text-xs sm:text-sm text-brand">SPOT · {favs.length}</b><span className="mt-1 line-clamp-2 text-[10px] sm:text-xs text-slate-500">{spotLabels.join(' · ') || 'Личная коллекция пока пуста'}</span>
          </button>
          <button type="button" onClick={()=>setTab('loopa')} className="absolute right-[3%] top-[5%] z-10 flex h-[27%] w-[30%] flex-col justify-center rounded-2xl border border-teal-200 bg-white/95 p-2 text-left shadow-sm hover:border-brand">
            <b className="text-xs sm:text-sm text-teal-700">LOOPA · {acceptedLoopa.length}</b><span className="mt-1 line-clamp-2 text-[10px] sm:text-xs text-slate-500">{loopaLabels.join(' · ') || 'Связи появятся после подтверждения'}</span>
          </button>
          <button type="button" onClick={()=>setTab('cluster')} className="absolute bottom-[5%] left-[3%] z-10 flex h-[27%] w-[30%] flex-col justify-center rounded-2xl border border-blue-200 bg-white/95 p-2 text-left shadow-sm hover:border-brand">
            <b className="text-xs sm:text-sm text-brand">CLUSTER · {visibleGroups.length}</b><span className="mt-1 line-clamp-2 text-[10px] sm:text-xs text-slate-500">{clusterLabels.join(' · ') || 'Группы бизнесов'}</span>
          </button>
          <button type="button" onClick={()=>setTab('fusion')} className="absolute bottom-[5%] right-[3%] z-10 flex h-[27%] w-[30%] flex-col justify-center rounded-2xl border border-teal-200 bg-white/95 p-2 text-left shadow-sm hover:border-brand">
            <b className="text-xs sm:text-sm text-teal-700">FUSION · {acceptedFusion.length}</b><span className="mt-1 line-clamp-2 text-[10px] sm:text-xs text-slate-500">{fusionLabels.join(' · ') || 'Партнёрские связи'}</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] text-slate-500"><span>Нажми на узел, чтобы открыть раздел.</span><span>·</span><span>Линии показывают типы связей, а не передачу прав.</span></div>
        <div className="text-xs text-slate-500">Связи не передают владение бизнесом, деньги или доступ к клиентской базе. Каждое подключение подтверждается участниками.</div>
      </div>
      {incoming.length>0 && <div className={card+' space-y-2'}><b>Ожидают твоего решения ({incoming.length})</b>{incoming.map((x)=><div key={x.id} className="flex items-center justify-between gap-2 text-sm"><span>{x.kind.toUpperCase()} · {x.kind==='loopa' ? 'новый постоянный клиент' : 'партнёрство'}</span><div className="flex gap-1"><button className={pri} onClick={()=>answerLink(x.id,'accepted')}>Принять</button><button className={sec} onClick={()=>answerLink(x.id,'declined')}>Отклонить</button></div></div>)}</div>}
      {pendingInvites.length>0 && <div className={card+' space-y-2'}><b>Приглашения бизнеса в CLUSTER ({pendingInvites.length})</b>{pendingInvites.map((x)=><div key={x.id} className="flex justify-between gap-2 text-sm"><span>Вас пригласили в группу {groups.find((g)=>g.id===x.group_id)?.name || ''}</span><div className="flex gap-1"><button className={pri} onClick={()=>answerInvite(x.id,'active')}>Принять</button><button className={sec} onClick={()=>answerInvite(x.id,'declined')}>Отклонить</button></div></div>)}</div>}
      {pendingStaffInvites.length>0 && <div className={card+' space-y-2'}><b>Приглашения в команду CLUSTER ({pendingStaffInvites.length})</b>{pendingStaffInvites.map((x)=><div key={x.id} className="flex items-center justify-between gap-2 text-sm"><span>{groups.find((g)=>g.id===x.group_id)?.name || 'CLUSTER'} · {x.role==='manager'?'Менеджер':'Наблюдатель'}</span><div className="flex gap-1"><button className={pri} onClick={()=>answerStaffInvite(x.id,'active')}>Принять</button><button className={sec} onClick={()=>answerStaffInvite(x.id,'declined')}>Отклонить</button></div></div>)}</div>}
    </>}
    {tab === 'syname' && <div className={card+' space-y-3'}>
      <div><h2 className="text-xl font-black">Твой SYNAME</h2><p className="text-sm text-slate-500">Уникальный адрес профиля SYNQR. Его можно передавать как цифровую визитку.</p></div>
      <Field l="SYNAME (латиница, цифры, _)" value={syname} onChange={(e:any)=>setSyname(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,''))} placeholder="например, alex_studio" />
      <Field l="Отображаемое имя" value={displayName} onChange={(e:any)=>setDisplayName(e.target.value.slice(0,80))} />
      <ImageUpload label="Аватар профиля" kind="nexus-avatar" user={user} current={avatarUrl} onDone={setAvatarUrl} ratio={1} out={480} round />
      <ImageUpload label="Обложка профиля" kind="nexus-cover" user={user} current={coverUrl} onDone={setCoverUrl} ratio={3.2} out={1280} />
      <Area l="О себе" value={bio} onChange={(e:any)=>setBio(e.target.value)} />
      <label className="block text-sm"><span className="text-xs text-slate-500">Видимость профиля</span><BrandSelect className={inp} value={visibility} onChange={(e)=>setVisibility(e.target.value)}><option value="public">Публичный — виден в поиске</option><option value="private">Приватный — виден только мне</option></BrandSelect></label>
      <div className="rounded-xl bg-sky-50 p-3 text-sm">Твой адрес: <b>{location.origin}/#/u/{syname || 'yourname'}</b><div className="text-xs text-slate-500 mt-1">Страница открывается только при публичной видимости профиля.</div></div>
      <div className="border-t border-slate-100 pt-3 space-y-2"><b>Поиск участников</b><Field l="Имя или SYNAME" value={search} onChange={(e:any)=>setSearch(e.target.value)} placeholder="например, alex_studio" />{foundProfiles.slice(0,8).map((p:any)=><a key={p.user_id} href={'#/u/'+p.syname} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm"><span><b>{p.display_name}</b><span className="block text-xs text-slate-500">@{p.syname}</span></span><span className="text-brand">Открыть ↗</span></a>)}</div>
      <button className={pri+' w-full'} disabled={busy} onClick={saveProfile}>Сохранить SYNAME</button>
    </div>}
    {tab === 'spot' && <>
      <div className={card}><h2 className="font-bold">SPOT · личная коллекция</h2><p className="text-sm text-slate-500">Сохранённые бизнесы видны только тебе. Бизнес не получает уведомление о добавлении в SPOT.</p></div>
      {favs.length ? favs.map((b:any)=><a key={b.id} href={'#/b/'+b.slug} className={card+' block'}><b>{b.name}</b><div className="text-xs text-slate-500">{b.city}</div></a>) : <Empty t="Сохраняй понравившиеся бизнесы в каталоге."/>}
    </>}
    {tab === 'loopa' && <>
      <div className={card+' space-y-3'}><h2 className="font-bold">LOOPA · постоянные клиенты</h2><p className="text-sm text-slate-500">Отправь запрос бизнесу, чтобы стать постоянным клиентом. Связь появится только после подтверждения бизнесом.</p><Field l="Поиск бизнеса" value={search} onChange={(e:any)=>setSearch(e.target.value)} placeholder="Название или город"/>{foundBusinesses.slice(0,12).map((b:any)=><div key={b.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-2 text-sm"><span><b>{b.name}</b><span className="block text-xs text-slate-500">{b.city}</span></span><button className={sec} disabled={busy || links.some((x)=>x.kind==='loopa'&&x.to_business_id===b.id&&x.from_user_id===user.id)} onClick={()=>requestLoopa(b.id)}>Связаться</button></div>)}</div>
      <div className={card+' space-y-2'}><b>Мои LOOPA-связи</b>{loopa.filter((x)=>x.from_user_id===user.id).map((x)=><div key={x.id} className="flex justify-between text-sm"><span>{businesses.find((b)=>b.id===x.to_business_id)?.name || 'Бизнес'}</span>{status(x.status)}</div>)}</div>
    </>}
    {tab === 'cluster' && <>
      <div className={card+' space-y-3'}><h2 className="font-bold">CLUSTER · группа бизнесов</h2><p className="text-sm text-slate-500">Объедини несколько компаний под одним названием. Участники остаются самостоятельными бизнесами: финансы и клиентские данные не смешиваются.</p>
        <Field l="Название группы" value={groupName} onChange={(e:any)=>setGroupName(e.target.value)} placeholder="например, SYNQR Collective"/>
        <Area l="Описание" value={groupDesc} onChange={(e:any)=>setGroupDesc(e.target.value)}/>
        <button className={pri+' w-full'} disabled={busy || !approvedBusinesses.length} onClick={createGroup}>Создать CLUSTER</button>
        {!approvedBusinesses.length && <p className="text-xs text-amber-700">Для создания группы нужен одобренный и опубликованный бизнес.</p>}
      </div>
      {visibleGroups.map((g:any)=>{
        const isOwner = g.owner_id === user.id
        const myRole = staff.find((s)=>s.group_id===g.id && s.user_id===user.id && s.status==='active')?.role
        const canInviteBusiness = isOwner || myRole === 'manager'
        const groupStaff = staff.filter((s)=>s.group_id===g.id)
        return <div key={g.id} className={card+' space-y-3'}>
          <div className="flex items-start justify-between gap-2"><div><b>{g.name}</b><p className="text-xs text-slate-500">{g.description}</p></div><Badge t={isOwner?'Владелец':myRole==='manager'?'Менеджер':'Наблюдатель'} /></div>
          <div className="text-xs font-semibold">Бизнесы группы</div>
          {members.filter((m)=>m.group_id===g.id).map((m:any)=>{
            const memberBiz = businesses.find((b)=>b.id===m.business_id) || myBusinesses.find((b:any)=>b.id===m.business_id)
            return <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{memberBiz?.name || 'Бизнес'}</span><div className="flex items-center gap-2">{status(m.status)}{m.status==='active' && memberBiz?.slug && <a className="text-brand font-semibold" href={'#/b/'+memberBiz.slug}>Открыть ↗</a>}{(isOwner || myRole==='manager' || myIds.includes(m.business_id)) && <button className={sec} onClick={()=>removeGroupBusiness(m.id)}>Убрать</button>}</div></div>
          })}
          {canInviteBusiness && <div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><BrandSelect className={inp} value={inviteBiz} onChange={(e)=>setInviteBiz(e.target.value)}><option value="">Выбрать бизнес для приглашения</option>{businesses.filter((b)=>!members.some((m)=>m.group_id===g.id&&m.business_id===b.id)).map((b)=><option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}</BrandSelect><button className={sec} disabled={busy || !inviteBiz} onClick={()=>invite(g.id)}>Пригласить бизнес</button></div>}
          {isOwner && <div className="border-t border-slate-100 pt-3 space-y-2">
            <b className="text-sm">Команда CLUSTER</b>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Field l="Публичный SYNAME" value={inviteStaffSyname} onChange={(e:any)=>setInviteStaffSyname(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,''))} placeholder="например, alex_studio" />
              <BrandSelect className={inp} value={inviteStaffRole} onChange={(e)=>setInviteStaffRole(e.target.value)}><option value="manager">Менеджер</option><option value="viewer">Наблюдатель</option></BrandSelect>
              <button className={sec} disabled={busy || !inviteStaffSyname} onClick={()=>inviteStaff(g.id)}>Пригласить в команду</button>
            </div>
            {groupStaff.map((s:any)=>{
              const person = profiles.find((p)=>p.user_id===s.user_id)
              return <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{person?.display_name || (person?.syname ? '@'+person.syname : 'Участник')} · {s.status==='pending'?'Ожидает ответа':s.status==='active'?'Активен':'Отклонено'}</span><div className="flex items-center gap-2">{s.status==='active' && <BrandSelect className={inp} value={s.role} onChange={(e)=>setStaffRole(s.id,e.target.value)}><option value="manager">Менеджер</option><option value="viewer">Наблюдатель</option></BrandSelect>}<button className={sec} onClick={()=>removeStaff(s.id)}>Удалить</button></div></div>
            })}
          </div>}
          {!isOwner && <p className="text-xs text-slate-500">Роль CLUSTER даёт доступ только к управлению группой. Данные клиентов, записи, финансы и настройки отдельных бизнесов не открываются.</p>}
        </div>
      })}
      {members.filter((m)=>myIds.includes(m.business_id)&&m.status==='active'&&!groups.some((g)=>g.owner_id===user.id&&g.id===m.group_id)).map((m:any)=><div key={m.id} className={card+' text-sm'}>Твой бизнес участвует в группе <b>{groups.find((g)=>g.id===m.group_id)?.name}</b></div>)}
    </>}
    {tab === 'fusion' && <>
      <div className={card+' space-y-3'}><h2 className="font-bold">FUSION · партнёрства</h2><p className="text-sm text-slate-500">Предложи другому бизнесу совместную акцию, рекомендацию или мероприятие. Сотрудничество начинается только после согласия обеих сторон.</p>
        {approvedBusinesses.length>0 ? <><label className="block text-xs text-slate-500">От какого бизнеса</label><BrandSelect className={inp} value={fusionFrom} onChange={(e)=>setFusionFrom(e.target.value)}><option value="">Выбрать свой бизнес</option>{approvedBusinesses.map((b:any)=><option key={b.id} value={b.id}>{b.name}</option>)}</BrandSelect><label className="block text-xs text-slate-500">С кем сотрудничать</label><BrandSelect className={inp} value={fusionTo} onChange={(e)=>setFusionTo(e.target.value)}><option value="">Выбрать бизнес</option>{businesses.filter((b)=>!myIds.includes(b.id)).map((b)=><option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}</BrandSelect><button className={pri+' w-full'} disabled={busy} onClick={createFusion}>Отправить предложение</button></> : <Empty t="Для FUSION сначала создайте бизнес."/>}
      </div>
      <div className={card+' space-y-2'}><b>Мои партнёрства</b>{fusion.filter((x)=>myIds.includes(x.from_business_id)||myIds.includes(x.to_business_id)).map((x)=><div key={x.id} className="flex justify-between gap-2 text-sm"><span>{businesses.find((b)=>b.id===(myIds.includes(x.from_business_id)?x.to_business_id:x.from_business_id))?.name || 'Бизнес'}</span>{status(x.status)}</div>)}</div>
    </>}
    {busy && <p className="text-xs text-slate-400 text-center">Сохраняем изменения…</p>}
    <BrandConfirm open={!!confirmAction} message={confirmAction?.message} onCancel={()=>setConfirmAction(null)} onConfirm={()=>confirmAction?.confirm?.()} />
  </div>
}


export function PublicMemberProfile({ syname, user, db }: any) {
  const [profile, setProfile] = useState<any>(null)
  const [businesses, setBusinesses] = useState<any[]>([])
  const [workplaces, setWorkplaces] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [blockBusy, setBlockBusy] = useState(false)
  useEffect(() => {
    let live = true
    const load = async () => {
      if (!sb || !syname) { setError('Профиль недоступен.'); setLoading(false); return }
      const { data, error } = await sb.from('member_profiles').select('*').eq('syname', String(syname).toLowerCase()).maybeSingle()
      if (!live) return
      if (error || !data) { setError('Публичный профиль не найден. Возможно, он скрыт владельцем.'); setLoading(false); return }
      setProfile(data)
      const [businessResult, workplaceResult] = await Promise.all([
        sb.from('businesses').select('id,name,slug,city,description,image_url').eq('owner_id', data.user_id).eq('status', 'approved').order('created_at', { ascending: false }),
        sb.rpc('get_public_specialist_profiles', { p_user_id: data.user_id, p_business_id: null })
      ])
      if (!live) return
      if (businessResult.error) setError('Не удалось загрузить бизнесы профиля.')
      else setBusinesses(businessResult.data || [])
      setWorkplaces(workplaceResult.error ? [] : workplaceResult.data || [])
      setLoading(false)
    }
    load()
    return () => { live = false }
  }, [syname])
  const hidden = (db?.hiddenEntities || []).find((x: any) => x.target_user_id === profile?.user_id)
  const toggleBlock = async () => {
    if (!user || !profile || user.id === profile.user_id || !sb) return
    setBlockBusy(true)
    try {
      if (hidden) await run(sb.from('user_hidden_entities').delete().eq('id', hidden.id))
      else await run(sb.from('user_hidden_entities').insert({ owner_id: user.id, target_user_id: profile.user_id }))
    } catch (e: any) { setError(e.message || 'Не удалось изменить блокировку.') }
    finally { setBlockBusy(false) }
  }
  if (loading) return <div className="synqr-profile-page"><div className="synqr-profile-inner">Загружаем профиль…</div></div>
  if (!profile) return <div className="synqr-profile-page"><div className="synqr-profile-inner synqr-profile-subpage"><h1>Профиль недоступен</h1><p>{error}</p><a href="#/">На главную</a></div></div>
  const frozen = profile.is_frozen && (!profile.frozen_until || new Date(profile.frozen_until)>new Date())
  const isSelf = Boolean(user?.id && user.id === profile.user_id)
  return <div className="synqr-profile-page" data-theme={document.documentElement.dataset.synqrTheme || 'dark'}>
    <div className="synqr-profile-inner">
      <header className="synqr-profile-header"><button className="synqr-profile-round" onClick={()=>history.back()}>←</button><a href="#/" className="synqr-profile-wordmark"><span className="synqr-profile-s">S</span><span>SYNQR</span></a><span /></header>
      <section className="synqr-profile-hero">
        <div className="synqr-profile-cover">{profile.cover_url&&<img src={profile.cover_url} alt="Баннер профиля"/>}<span className="synqr-cover-shimmer"/></div>
        <div className="synqr-profile-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt="Аватар"/>:<span className="synqr-avatar-fallback">{profile.display_name?.slice(0,1)?.toUpperCase()||'S'}</span>}{!frozen&&isSelf&&<span className="synqr-online-dot"/>}</div>
        <div className="synqr-profile-identity">
          <h1 className="synqr-profile-name">{profile.display_name}</h1>
          <div className="synqr-profile-handle client">@{profile.syname}</div>
          {frozen ? <span className="synqr-role-pill admin">❄ Заморожен</span> : <div className={'synqr-profile-online '+(!isSelf?'synqr-status-unknown':'')}><span/>{isSelf?'Онлайн':'Статус не определён'}</div>}
          {profile.bio&&<p className="synqr-profile-bio">{profile.bio}</p>}
          {workplaces.length > 0 ? <span className="synqr-role-pill specialist">Специалист SYNQR · {workplaces.length} {workplaces.length === 1 ? 'бизнес' : 'бизнеса'}</span> : <span className="synqr-role-pill">Участник SYNQR</span>}
        </div>
      </section>
      <section className="synqr-profile-stats">
        <div><strong>{businesses.length}</strong><span>Бизнесов</span></div>
        <div><strong>{workplaces.length}</strong><span>Мест работы</span></div>
        <div><strong>{frozen?'—':'NEXUS'}</strong><span>Связи</span></div>
      </section>
      <section className="synqr-profile-businesses">
        <div className="synqr-business-heading"><span className="synqr-business-link-icon">↗</span><span><strong>Бизнесы профиля</strong><small>{businesses.length} опубликовано</small></span></div>
        {businesses.length ? businesses.map((b:any)=><a key={b.id} href={'#/b/'+b.slug} className="synqr-business-card"><span className="synqr-business-thumb">{b.image_url?<img src={b.image_url} alt=""/>:<b>{b.name?.slice(0,1)}</b>}</span><span className="synqr-business-info"><strong>{b.name}</strong><small>{b.city}</small><small>{b.description}</small></span><span className="synqr-business-arrow">›</span></a>) : <div className="synqr-profile-empty-business">У этого участника пока нет опубликованных бизнесов.</div>}
      </section>
      {workplaces.length > 0 && <section className="synqr-profile-businesses synqr-specialist-workplaces">
        <div className="synqr-business-heading"><span className="synqr-business-link-icon">✦</span><span><strong>Работаю как специалист</strong><small>{workplaces.length} подтверждённых подключений</small></span></div>
        {workplaces.map((w:any)=><a key={w.business_id+'-'+w.employee_id} href={'#/b/'+w.business_slug} className="synqr-business-card synqr-specialist-workplace-card">
          <span className="synqr-business-thumb">{w.business_image_url?<img src={w.business_image_url} alt=""/>:<b>{w.business_name?.slice(0,1)}</b>}</span>
          <span className="synqr-business-info"><strong>{w.business_name}</strong><small>{w.employee_name} · {w.business_city || 'Город не указан'}</small><small>{(w.services || []).map((s:any)=>s.name).filter(Boolean).join(' · ') || 'Услуги уточняются'}</small></span>
          <span className="synqr-business-arrow">›</span>
        </a>)}
      </section>}
      {user&&user.id!==profile.user_id&&<section className="synqr-public-actions">
        <button disabled={blockBusy} className="synqr-public-block" onClick={toggleBlock}>{blockBusy?'Сохраняем…':hidden?'Разблокировать':'Заблокировать'}</button>
        <button className="synqr-public-report" onClick={()=>location.hash='#/support'}>Пожаловаться · Поддержка</button>
        <button className="synqr-profile-nexus-link" onClick={()=>location.hash='#/nexus'}><span>↗</span> NEXUS <b>›</b></button>
      </section>}
      {error&&<p className="text-sm">{error}</p>}
    </div>
  </div>
}
