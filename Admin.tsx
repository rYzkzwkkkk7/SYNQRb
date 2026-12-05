import { useEffect, useState } from 'react'
import { Tariffs, Codes, Rewards, PromosMod } from './Admin2'
import { Overview, VerifyAdmin, Businesses, Moderation, Users, Complaints } from './Admin3'
import { card, pri, dng, Field, Empty, Msg, ST, fmtD, logA, Ico } from './ui'

export default function Admin({ db, save, user, sub, section, onSwitch, searchQuery = '' }: any) {
  const has = (p: string) => p === 'owner_only' ? user?.role === 'OWNER' : user?.role === 'OWNER' || (db.perms || []).some((x: any) => x.user_id === user?.id && x.perm === p)
  const can = (p: string) => p === 'moderate_business' ? has('moderate_business') || has('manage_businesses') : has(p)
  const [tab, setTab] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [nc, setNc] = useState('')
  const [m, setM] = useState('')
  const [accountQuery, setAccountQuery] = useState('')
  const [accountActionOpen, setAccountActionOpen] = useState('')
  const [copyNotice, setCopyNotice] = useState('')
  const globalSearch = String(searchQuery || '').trim().toLowerCase()
  const copyAccountValue = async (value: string, label: string) => {
    try { await navigator.clipboard.writeText(value); setCopyNotice(label + ' скопирован'); window.setTimeout(() => setCopyNotice(''), 2200) }
    catch { setCopyNotice('Не удалось скопировать: проверьте разрешение браузера'); window.setTimeout(() => setCopyNotice(''), 2600) }
  }
  const pend = db.biz.filter((b: any) => b.status === 'pending').length
  const newFb = db.feedback.filter((x: any) => x.status === 'new').length
  const allTabs: [string, string][] = [
    ['st', 'Статистика'],
    ['mod', 'Модерация' + (pend ? ' (' + pend + ')' : '')],
    ['biz', 'Бизнесы'],
    ['verify', 'Верификация'],
    ['usr', 'Пользователи'],
    ['tf', 'Тарифы'],
    ['pc', 'Промокоды'],
    ['rw', 'SYNQRE'],
    ['pm', 'Акции'],
    ['fb', 'Обращения' + (newFb ? ' (' + newFb + ')' : '')],
    ['cat', 'Категории'],
    ['bk', 'Записи'],
    ['log', 'Журнал'],
    ['accounts', 'Аккаунты']
  ]
  const permissionMap: Record<string, string[]> = {
    st: ['view_analytics'], mod: ['moderate_business', 'manage_businesses'],
    biz: ['manage_businesses', 'moderate_business'], verify: ['verify'],
    usr: ['block_users'], tf: ['manage_tariffs'], pc: ['manage_codes'],
    rw: ['manage_synqre'], pm: ['manage_promos'], fb: ['view_complaints'],
    cat: ['manage_businesses', 'manage_content'], bk: ['view_analytics'],
    log: ['view_analytics', 'manage_content'], accounts: ['owner_only']
  }
  const tabs = allTabs.filter(([k]) => permissionMap[k].some(can))
  const tabKey = tabs.map(([k]) => k).join('|')
  const sectionMap: Record<string,string> = { users:'usr', business:'biz', bookings:'bk', categories:'cat', tariffs:'tf', moderation:'mod', feedback:'fb', stats:'st', accounts:'accounts' }
  useEffect(() => {
    if (sub) {
      setTab('usr')
      setDialogOpen(true)
      return
    }
    if (section && sectionMap[section] && tabs.some(([k]) => k === sectionMap[section])) {
      setTab(sectionMap[section])
      setDialogOpen(true)
      return
    }
    if (tab && !tabs.some(([k]) => k === tab)) {
      setTab('')
      setDialogOpen(false)
    }
  }, [sub, section, tab, tabKey])
  const addCat = () => {
    const n = nc.trim()
    if (n.length < 2 || db.cats.includes(n)) return setM('Введите новое название категории')
    save((d: any) => { d.cats.push(n); logA(d, `Добавлена категория «${n}»`) })
    setNc('')
    setM('Готово')
  }
  const delCat = (c: string) => db.biz.some((b: any) => b.cat === c)
    ? setM('Категория используется компаниями, удалить нельзя')
    : save((d: any) => { d.cats = d.cats.filter((x: string) => x !== c); logA(d, `Удалена категория «${c}»`) })
  const bizName = (id: string) => db.biz.find((b: any) => b.id === id)?.name

  const navIcons: Record<string,string> = { st:'bars', mod:'shield', biz:'bag', verify:'check', usr:'users', tf:'crown', pc:'gift', rw:'wallet', pm:'percent', fb:'headphones', cat:'grid', bk:'calendar', log:'history', accounts:'user' }
  const metrics = [
    ['Всего аккаунтов', db.users.length.toLocaleString('ru-RU'), 'users', 'blue'],
    ['Бизнес аккаунт', db.users.filter((x:any)=>x.role==='BUSINESS').length.toLocaleString('ru-RU'), 'bag', 'teal'],
    ['Клиент аккаунт', db.users.filter((x:any)=>x.role==='CLIENT').length.toLocaleString('ru-RU'), 'user', 'violet'],
    ['Админ аккаунт', db.users.filter((x:any)=>['ADMIN','OWNER'].includes(x.role)).length.toLocaleString('ru-RU'), 'crown', 'gold']
  ]
  const visibleUsers = db.users.filter((u:any)=>(String(u.name||'')+' '+String(u.email||'')+' '+String(u.role||'')).toLowerCase().includes(accountQuery.toLowerCase())).slice(0,12)
  const globalSearchResults = globalSearch ? [
    ...db.users.filter((u:any)=>(String(u.name||'')+' '+String(u.email||'')+' '+String(u.role||'')).toLowerCase().includes(globalSearch)).map((u:any)=>({type:'Пользователь',name:u.name||'Без имени',detail:u.email||u.role,href:'#/admin/users/'+u.id})),
    ...db.biz.filter((b:any)=>(String(b.name||'')+' '+String(b.slug||'')+' '+String(b.cat||'')+' '+String(b.city||'')).toLowerCase().includes(globalSearch)).map((b:any)=>({type:'Бизнес',name:b.name||'Без названия',detail:[b.cat,b.city].filter(Boolean).join(' · '),href:'#/admin/business'})),
    ...db.bookings.filter((b:any)=>(String(b.clientName||'')+' '+String(b.svcName||'')+' '+String(b.date||'')+' '+String(b.time||'')).toLowerCase().includes(globalSearch)).map((b:any)=>({type:'Запись',name:b.svcName||'Запись',detail:[b.clientName,b.date,b.time].filter(Boolean).join(' · '),href:'#/admin/bookings'}))
  ].slice(0,8) : []
  const createdLabel = (value:any) => {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ru-RU') + ' • ' + date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})
  }
  return <div className={"synqr-admin space-y-5 text-[#10234A]"+(dialogOpen?" has-open-section":"")}>
    <div className="synqr-admin-dashboard-heading">
      <div><div className="synqr-admin-eyebrow">SYNQR · CONTROL CENTER</div><h1>Панель управления</h1><p>Обзор системы и управление аккаунтами</p></div>
      <span className="synqr-admin-heading-mark"><Ico n="shield" s={23}/></span>
    </div>
    {globalSearch&&<section className="synqr-admin-global-results"><div className="synqr-admin-global-results-title">Результаты поиска по системе <span>{globalSearchResults.length}</span></div>{globalSearchResults.length?globalSearchResults.map((item:any,i:number)=><a key={item.type+'-'+i} href={item.href}><span className="synqr-admin-global-result-type">{item.type}</span><b>{item.name}</b><small>{item.detail||'Открыть раздел'}</small><i>↗</i></a>):<p>По запросу ничего не найдено.</p>}</section>}
    <section className="synqr-admin-overview">
      <div className="synqr-admin-metrics">
        {metrics.map(([label,value,ico,tone])=><article key={label} className={'synqr-admin-metric-card tone-'+tone}>
          <span className="synqr-admin-metric-icon"><Ico n={ico} s={27}/></span>
          <span className="synqr-admin-metric-copy"><b>{value}</b><small>{label}</small></span>
          <span className="synqr-admin-metric-trend" aria-hidden="true">↗</span>
        </article>)}
      </div>
    </section>
    <section className="synqr-admin-quicklinks rounded-[26px] border border-blue-100 bg-white p-3 md:p-4 shadow-sm">
      <h2 className="px-2 pb-2 text-sm font-bold text-slate-500">РАЗДЕЛЫ УПРАВЛЕНИЯ</h2>
      <div className="grid gap-2 md:grid-cols-2">
        {tabs.map(([k,label])=><button key={k} onClick={()=>{setTab(k);setDialogOpen(true);setM('')}} className={'flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition '+(tab===k?'border-blue-300 bg-blue-50 shadow-sm':'border-slate-100 bg-white hover:border-blue-200 hover:bg-slate-50')}>
          <span className={'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl '+(tab===k?'bg-blue-600 text-white':'bg-blue-50 text-blue-600')}><span className="text-lg">{navIcons[k]==='shield'?'✓':navIcons[k]==='bag'?'▣':navIcons[k]==='users'?'♙':navIcons[k]==='crown'?'♛':navIcons[k]==='calendar'?'▦':navIcons[k]==='history'?'◷':navIcons[k]==='headphones'?'◖':navIcons[k]==='gift'?'◇':navIcons[k]==='wallet'?'₴':navIcons[k]==='percent'?'%':navIcons[k]==='grid'?'▦':'•'}</span></span>
          <span className="min-w-0 flex-1"><b className="block text-sm">{label}</b><span className="block text-xs text-slate-500">{({st:'Общая статистика платформы',mod:'Проверка новых компаний',biz:'Управление карточками бизнеса',verify:'Заявки на подтверждение',usr:'Аккаунты и права доступа',tf:'Тарифы и лимиты',pc:'Промокоды платформы',rw:'Бонусная система',pm:'Продвижение и акции',fb:'Обращения пользователей',cat:'Категории услуг',bk:'Контроль записей',log:'Журнал действий',accounts:'Тестовые роли владельца'} as any)[k]}</span></span><span className="text-xl text-blue-500">›</span>
        </button>)}
      </div>
    </section>
    <section className="synqr-admin-accounts-table">
      <div className="synqr-admin-table-heading">
        <span className="synqr-admin-table-heading-icon"><Ico n="users" s={27}/></span>
        <div><h2>Аккаунты системы</h2><p>Пользователи и роли платформы SYNQR</p></div>
        <label><Ico n="search" s={19}/><input aria-label="Поиск аккаунтов" placeholder="Поиск по имени, email или роли..." value={accountQuery} onChange={e=>setAccountQuery(e.target.value)}/></label>
        <a href="#/admin/users">Управление аккаунтами <span>↗</span></a>
      </div>
      {copyNotice&&<div className="synqr-admin-copy-notice" role="status">{copyNotice}</div>}
      <div className="synqr-admin-table-scroll"><table><thead><tr><th>Пользователь</th><th>Роль</th><th>Статус</th><th>Дата регистрации</th><th>Действия</th></tr></thead><tbody>
        {visibleUsers.map((u:any)=>{
          const blocked=db.blocks.some((b:any)=>b.user_id===u.id&&!b.lifted_at&&(!b.until||new Date(b.until)>new Date()))
          const roleLabel=u.role==='OWNER'?'Администратор':u.role==='ADMIN'?'Админ':u.role==='BUSINESS'?'Бизнес':'Клиент'
          const created=u.created_at||u.createdAt||u.created
          return <tr key={u.id}>
            <td><span className={'synqr-admin-table-avatar role-'+String(u.role||'CLIENT').toLowerCase()}>{String(u.name||'?').slice(0,1).toUpperCase()}</span><span className="synqr-admin-table-user"><b>{u.name||'Без имени'}</b><small>{u.email||u.id}</small></span></td>
            <td><span className={'synqr-admin-role role-'+String(u.role||'CLIENT').toLowerCase()}>{roleLabel}</span></td>
            <td><span className={'synqr-admin-status '+(blocked?'is-blocked':'') }><i/>{blocked?'Заморожен':'Активен'}</span></td>
            <td>{createdLabel(created)}</td>
            <td><div className="synqr-admin-row-actions"><a href={'#/admin/users/'+u.id} aria-label={'Просмотреть аккаунт '+(u.name||'')}><span className="synqr-admin-eye" aria-hidden="true">◉</span>Просмотр</a><div className="synqr-admin-row-menu-wrap"><button type="button" className="synqr-admin-row-more" aria-label="Дополнительные действия" aria-expanded={accountActionOpen===u.id} onClick={()=>setAccountActionOpen(v=>v===u.id?'':u.id)}>⋮</button>{accountActionOpen===u.id&&<div className="synqr-admin-row-menu"><a href={'#/admin/users/'+u.id} onClick={()=>setAccountActionOpen('')}>Открыть профиль</a><button type="button" onClick={()=>{void copyAccountValue(String(u.email||''),'Email');setAccountActionOpen('')}} disabled={!u.email}>Скопировать email</button><button type="button" onClick={()=>{void copyAccountValue(String(u.id||''),'ID аккаунта');setAccountActionOpen('')}}>Скопировать ID</button></div>}</div></div></td>
          </tr>
        })}
      </tbody></table>{visibleUsers.length===0&&<div className="synqr-admin-table-empty">По вашему запросу аккаунты не найдены.</div>}</div>
    </section>
    {dialogOpen && <div className="synqr-admin-modal-backdrop" onClick={() => { setDialogOpen(false); setTab(''); if (sub || section) location.hash = '#/admin' }}>
      <section className="synqr-admin-modal" role="dialog" aria-modal="true" aria-labelledby="synqr-admin-dialog-title" onClick={e => e.stopPropagation()}>
        <header className="synqr-admin-modal-header">
          <div><small>SYNQR · CONTROL CENTER</small><h2 id="synqr-admin-dialog-title">{allTabs.find(([k]) => k === tab)?.[1]?.replace(/ \(\d+\)/g, '') || 'Раздел управления'}</h2></div>
          <button type="button" aria-label="Закрыть окно" onClick={() => { setDialogOpen(false); setTab(''); if (sub || section) location.hash = '#/admin' }}>✕</button>
        </header>
        <div className="synqr-admin-modal-content space-y-3">
    {tab === 'st' && <Overview db={db} can={can} />}
    {tab === 'mod' && <Moderation db={db} can={can} />}
    {tab === 'biz' && <Businesses db={db} can={can} />}
    {tab === 'verify' && <VerifyAdmin db={db} />}
    {tab === 'usr' && can('block_users') && <Users db={db} user={user} can={can} sub={sub} />}
    {sub && !can('block_users') && <div className={card}>Нет доступа к управлению пользователями.</div>}
    {tab === 'tf' && <Tariffs db={db} />}
    {tab === 'pc' && <Codes db={db} />}
    {tab === 'rw' && <Rewards db={db} />}
    {tab === 'pm' && <PromosMod db={db} />}
    {tab === 'fb' && <Complaints db={db} user={user} />}
    {tab === 'cat' && <>
      <div className={card + ' space-y-2'}><Field l="Новая категория" value={nc} onChange={(e:any)=>setNc(e.target.value)}/><button className={pri+' w-full'} onClick={addCat}>Добавить</button></div>
      {db.cats.map((c:string)=><div key={c} className={card+' flex justify-between items-center'}>{c}<button className={dng} onClick={()=>delCat(c)}>Удалить</button></div>)}
    </>}
    {tab === 'bk' && (db.bookings.length ? db.bookings.slice().reverse().map((x:any)=><div key={x.id} className={card+' text-sm'}><b>{bizName(x.bizId)}</b> · {x.svcName}<div className="text-xs text-slate-500">{fmtD(x.date)} {x.time} · {x.clientName} · {ST[x.status]}</div></div>) : <Empty t="Записей пока нет."/>)}
    {tab === 'log' && (db.log.length ? db.log.map((l:any)=><div key={l.id} className={card+' text-sm'}>{l.text}<div className="text-xs text-slate-400">{l.date}</div></div>) : <Empty t="Журнал пуст: действия администратора появятся здесь."/>)}
    {tab === 'accounts' && user?.role === 'OWNER' && <div className={card+' space-y-4'}><div><h2 className="text-lg font-bold">Тестовые аккаунты</h2><p className="text-sm text-slate-500 mt-1">Переключение открывает настоящую сессию отдельного пользователя. Все действия в тестовом режиме сохраняются от имени выбранного аккаунта и подчиняются обычным ограничениям.</p></div><div className="grid gap-3 md:grid-cols-3"><div className="rounded-2xl border border-slate-200 p-4 space-y-2"><b>Клиент</b><p className="text-sm text-slate-500">Обычный профиль клиента: каталог, избранное, NEXUS и тестирование записей.</p><button className={pri+' w-full'} onClick={()=>onSwitch('CLIENT')}>Войти как клиент</button></div><div className="rounded-2xl border border-slate-200 p-4 space-y-2"><b>Предприниматель</b><p className="text-sm text-slate-500">Обычный бизнес-аккаунт на тарифе FREE с отдельной тестовой карточкой, услугой и специалистом.</p><button className={pri+' w-full'} onClick={()=>onSwitch('BUSINESS')}>Войти как предприниматель</button></div><div className="rounded-2xl border border-brand/30 bg-brand/5 p-4 space-y-2"><b>Владелец / Администратор</b><p className="text-sm text-slate-500">Твой основной аккаунт. Только он сохраняет права владельца и доступ ко всем функциям админ-панели.</p><span className="inline-flex rounded-full bg-white px-3 py-2 text-xs font-semibold text-brand">Текущий аккаунт</span></div></div><p className="text-xs text-slate-500">В тестовом режиме можно переключаться между клиентом и бизнесом, а также возвращаться в админ-панель из верхней панели.</p></div>}
    <Msg t={m}/>

        </div>
      </section>
    </div>}
    <a href="#/" className="block rounded-2xl border border-blue-100 bg-white py-3 text-center text-sm font-semibold text-blue-700">← Назад в приложение</a>
  </div>

}
