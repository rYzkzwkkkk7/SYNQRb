import { useEffect, useState } from 'react'
import { QRSection } from './qr'
import CRM from './CRM'
import { card, pri, sec, dng, inp, Field, Area, Pill, Badge, Empty, Msg, QR, Notes, PLANS, ST, BS, WD, lim, rub, t2m, uid, fmtD, newBiz, go, BrandSelect } from './ui'
import { todayInZone } from './time.js'
import { ImageUpload } from './Upload'

export default function Cab({ db, save, user, initialTab = 'dash' }: any) {
  const ownedBusinesses = db.biz.filter((b: any) => b.owner === user.id)
  const [selectedBiz, setSelectedBiz] = useState(''), [businessPickerOpen, setBusinessPickerOpen] = useState(false)
  const mine = ownedBusinesses.find((b: any) => b.id === selectedBiz) || ownedBusinesses[0]
  const [tab, setTab] = useState(initialTab), [sectionOpen, setSectionOpen] = useState(initialTab !== 'dash'), [msg, setMsg] = useState(''), [sel, setSel] = useState(''), [view, setView] = useState('list'), [eid, setEid] = useState('')
  const [f, setF] = useState<any>(mine || { name: '', cat: db.cats[0], desc: '', addr: '', phone: '', city: '', ownerName: user.name, img: '', timezone: 'Europe/Moscow' })
  const [ns, setNs] = useState({ name: '', price: '', min: '', desc: '' }), [ne, setNe] = useState({ name: '', photo: '' })
  const [sc, setSc] = useState<any>(null)
  useEffect(() => { if (mine) { setF({ ...mine }); setSc(null); setMsg(''); setSel(''); setEid('') } }, [mine?.id])
  useEffect(() => { if (initialTab) { setTab(initialTab); setSectionOpen(initialTab !== 'dash') } }, [initialTab])
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  const upd = (fn: (b: any) => void) => save((d: any) => { const target = d.biz.find((b: any) => b.id === mine.id && b.owner === user.id); if (target) fn(target) })

  const saveProfile = () => {
    if (f.name.trim().length < 2) return setMsg('Введите название')
    if (!f.city.trim() || f.phone.trim().length < 6) return setMsg('Укажите город и телефон')
    const timezone = (f.timezone || 'Europe/Moscow').trim()
    try { new Intl.DateTimeFormat('ru-RU', { timeZone: timezone }).format(new Date()) } catch { return setMsg('Укажите корректный часовой пояс IANA, например Europe/Moscow') }
    const v = { name: f.name.trim(), cat: f.cat, desc: f.desc, addr: f.addr, phone: f.phone, city: f.city, ownerName: f.ownerName, img: f.img, banner: f.banner || '', timezone }
    mine ? upd((b) => Object.assign(b, v)) : save((d: any) => d.biz.push(newBiz(user.id, v)))
    setMsg('Сохранено')
  }
  const profileForm = <div className={card + ' space-y-3'}>
    <Field l="Название" value={f.name} onChange={set('name')} />
    <label className="block"><span className="text-xs text-slate-500">Категория</span><BrandSelect className={inp} value={f.cat} onChange={set('cat')}>{db.cats.map((c: string) => <option key={c}>{c}</option>)}</BrandSelect></label>
    <Area l="Описание" value={f.desc} onChange={set('desc')} />
    <Field l="Город" value={f.city} onChange={set('city')} /><Field l="Адрес" value={f.addr} onChange={set('addr')} /><Field l="Телефон" value={f.phone} onChange={set('phone')} />
    <Field l="Часовой пояс бизнеса (IANA)" value={f.timezone || 'Europe/Moscow'} onChange={set('timezone')} placeholder="Europe/Moscow" />
    <p className="text-xs text-slate-500">Примеры: Europe/Moscow, Europe/Kaliningrad, Asia/Yekaterinburg, Asia/Vladivostok. Расписание и время записи будут отображаться в этом часовом поясе.</p>
    <Field l="Имя владельца" value={f.ownerName} onChange={set('ownerName')} />
    <ImageUpload label="Логотип или фото бизнеса" kind="business-logo" user={user} bizId={mine?.id} current={f.img || ''} onDone={(url:string)=>setF((p:any)=>({...p,img:url}))} ratio={1} out={600} round />
    <ImageUpload label="Обложка бизнес-страницы" kind="business-cover" user={user} bizId={mine?.id} current={f.banner || ''} onDone={(url:string)=>setF((p:any)=>({...p,banner:url}))} ratio={3.2} out={1280} />
    <Msg t={msg} /><button className={pri + ' w-full'} onClick={saveProfile}>{mine ? 'Сохранить' : 'Создать бизнес и отправить на проверку'}</button>
  </div>
  if (!mine) return <><h1 className="text-xl font-bold">Создайте свой бизнес</h1>{profileForm}</>

  const P = PLANS[mine.plan], link = location.origin + location.pathname + '#/b/' + mine.slug
  const S = sc || { days: mine.days, open: mine.open, close: mine.close, breakS: mine.breakS, breakE: mine.breakE }
  const bk = db.bookings.filter((x: any) => x.bizId === mine.id)
  const up = bk.filter((x: any) => ['pending', 'confirmed'].includes(x.status) && x.date >= todayInZone(mine.timezone || 'Europe/Moscow')).sort((a: any, b: any) => (a.date + a.time).localeCompare(b.date + b.time))
  const setSt = (x: any, st: string) => save((d: any) => { const y = d.bookings.find((i: any) => i.id === x.id); y.status = st })

  const saveSvc = () => {
    if (ns.name.trim().length < 2 || ns.price === '' || +ns.price < 0 || !(+ns.min > 0)) return setMsg('Заполните название, цену (от 0) и длительность в минутах')
    if (!eid && mine.services.length >= P.svc) return setMsg(`Лимит тарифа ${mine.plan}: ${lim(P.svc)} услуг. Тариф назначает администратор.`)
    const v = { name: ns.name.trim(), price: +ns.price, min: +ns.min, desc: ns.desc }
    upd((b) => { eid ? Object.assign(b.services.find((s: any) => s.id === eid), v) : b.services.push({ id: uid(), active: true, ...v }) })
    setNs({ name: '', price: '', min: '', desc: '' }); setEid(''); setMsg('Сохранено')
  }
  const delSvc = (id: string) => upd((b) => { b.services = b.services.filter((s: any) => s.id !== id); b.employees.forEach((e: any) => { e.svc = e.svc.filter((i: string) => i !== id) }) })
  const saveSched = () => {
    if (!S.days.length) return setMsg('Выберите хотя бы один рабочий день')
    if (t2m(S.close) <= t2m(S.open)) return setMsg('Время закрытия должно быть позже открытия')
    if ((S.breakS || S.breakE) && (!S.breakS || !S.breakE || t2m(S.breakE) <= t2m(S.breakS))) return setMsg('Проверьте перерыв: укажите начало и конец')
    upd((b) => Object.assign(b, S)); setMsg('Сохранено')
  }
  const addEmp = () => {
    if (ne.name.trim().length < 2) return setMsg('Введите имя сотрудника')
    if (mine.employees.length >= P.emp) return setMsg(`Лимит тарифа ${mine.plan}: ${lim(P.emp)} сотрудн. Тариф назначает администратор.`)
    upd((b) => b.employees.push({ id: uid(), name: ne.name.trim(), photo: ne.photo, svc: [], active: true, open: '', close: '' })); setNe({ name: '', photo: '' }); setMsg('Добавлено')
  }
  const updEmp = (id: string, fn: (e: any) => void) => upd((b) => fn(b.employees.find((e: any) => e.id === id)))
  const row = (x: any) => <div key={x.id} className={card + ' space-y-2'}>
    <button className="w-full flex justify-between text-left gap-2" onClick={() => setSel(sel === x.id ? '' : x.id)}><span><b>{fmtD(x.date)} {x.time}</b><span className="block text-sm">{x.svcName}{x.empName ? ' · ' + x.empName : ''}</span></span><Badge t={ST[x.status]} /></button>
    {sel === x.id && <div className="text-sm text-slate-600">Клиент: {x.clientName}{db.prof[x.clientId]?.phone ? ', ' + db.prof[x.clientId].phone : ''}<br />Стоимость: {rub(x.price)} · {x.min} мин</div>}
    <div className="flex gap-2 flex-wrap">
      {x.status === 'pending' && <><button className={pri} onClick={() => setSt(x, 'confirmed')}>Подтвердить</button><button className={dng} onClick={() => setSt(x, 'rejected')}>Отклонить</button></>}
      {x.status === 'confirmed' && <><button className={pri} onClick={() => setSt(x, 'done')}>Завершить</button><button className={sec} onClick={() => setSt(x, 'noshow')}>Не пришёл</button><button className={dng} onClick={() => setSt(x, 'cancelled')}>Отменить</button></>}
    </div></div>
  const sorted = bk.slice().sort((a: any, b: any) => (b.date + b.time).localeCompare(a.date + a.time))
  const days = [...new Set(bk.map((x: any) => x.date))].sort() as string[]
  const tabs = [['dash', 'Обзор'], ['profile', 'Бизнес'], ['svc', 'Услуги'], ['sched', 'Расписание'], ['team', 'Команда'], ['bk', 'Записи'], ['crm', 'CRM и календарь'], ['qr', 'QR'], ['plan', 'Тариф'], ['support', 'Поддержка']]
  return <>
    <a href="#/cab" className="synqr-cab-back" aria-label="Закрыть управление бизнесом" title="Закрыть">←</a>
    <section className="synqr-cab-business-profile overflow-hidden rounded-[28px] border border-blue-100 bg-white shadow-[0_14px_34px_-22px_rgba(21,94,239,.4)]">
      <div role="button" tabIndex={0} onClick={()=>{setTab('profile');setSectionOpen(true)}} onKeyDown={e=>{if(e.key==='Enter'){setTab('profile');setSectionOpen(true)}}} className="synqr-cab-business-cover relative h-36 sm:h-48 cursor-pointer bg-gradient-to-br from-[#064BFF] to-[#020B2B]">
        {mine.banner && <img src={mine.banner} alt="" className="h-full w-full object-cover"/>}
        <div className="absolute inset-0 bg-gradient-to-t from-[#020B2B]/75 to-transparent"/>
        
      </div>
      <div className="relative px-4 pb-4 -mt-10">
        <div className="flex items-end gap-3">
          <button type="button" aria-label="Изменить логотип бизнеса" onClick={()=>{setTab('profile');setSectionOpen(true)}} className="h-20 w-20 overflow-hidden rounded-2xl border-4 border-white bg-blue-50 shadow-lg">{mine.img ? <img src={mine.img} alt="" className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-3xl font-black text-blue-600">{mine.name?.[0]}</div>}</button>
          <div className="min-w-0 flex-1 pb-1"><h1 className="truncate text-xl font-black text-[#10234A]">{mine.name}</h1><div className="text-xs text-slate-500">{mine.cat} · {mine.city}</div><div className="mt-1"><Badge t={BS[mine.status]}/></div></div>
          
        </div>
        {mine.desc && <p className="mt-3 text-sm text-slate-600">{mine.desc}</p>}
      </div>
    </section>
    {ownedBusinesses.length > 1 && <button type="button" className={sec + ' w-full'} onClick={()=>setBusinessPickerOpen(true)}>Сменить бизнес · {mine.name}</button>}
    <a href="#/nexus" className={sec + ' block text-center'}>NEXUS — связи и партнёрства ↗</a>
    {mine.status !== 'approved' && <p className="text-sm text-amber-700 bg-amber-50 rounded-xl p-3">{mine.status === 'pending' ? 'Компания на проверке: клиенты увидят её в каталоге после одобрения администратором.' : 'Компания не опубликована (' + BS[mine.status].toLowerCase() + '). Обратитесь в раздел «Поддержка» в верхней части экрана.'}</p>}
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 synqr-cab-section-menu">{tabs.map(([k, l]) => <button key={k} type="button" onClick={() => { if (k === 'support') { go('support'); return } setTab(k); setSectionOpen(true); setMsg('') }} className="synqr-cab-section-item"><span>{({dash:'▦',profile:'⚙',svc:'✦',sched:'◷',team:'♙',bk:'▣',crm:'▤',qr:'▥',plan:'◇',support:'◖'} as any)[k]}</span><b>{l}</b><i>›</i></button>)}</div>

    {sectionOpen && <div className="synqr-cab-section-backdrop" onClick={()=>setSectionOpen(false)}>
      <section className="synqr-cab-section-modal" role="dialog" aria-modal="true" aria-labelledby="synqr-cab-section-title" onClick={e=>e.stopPropagation()}>
        <header><div><small>SYNQR BUSINESS · CONTROL</small><h2 id="synqr-cab-section-title">{tabs.find(([k])=>k===tab)?.[1] || 'Управление бизнесом'}</h2></div><button type="button" aria-label="Закрыть окно" onClick={()=>setSectionOpen(false)}>✕</button></header>
        <div className="space-y-3">
    {tab === 'dash' && <>
      <div className="grid grid-cols-2 gap-3">{[['Всего записей', bk.length], ['Новые заявки', bk.filter((x: any) => x.status === 'pending').length], ['Услуг', mine.services.length], ['Тариф', mine.plan]].map(([l, v]) => <div key={l as string} className={card}><div className="text-2xl font-black text-brand">{v}</div><div className="text-xs text-slate-500">{l}</div></div>)}</div>
      <div className="flex gap-2 flex-wrap"><button className={pri} onClick={() => {setTab('svc');setSectionOpen(true)}}>Добавить услугу</button><button className={sec} onClick={() => {setTab('bk');setSectionOpen(true)}}>Записи</button><button className={sec} onClick={() => {setTab('qr');setSectionOpen(true)}}>QR-код</button></div>
      <h2 className="font-bold">Ближайшие записи</h2>{up.length ? up.slice(0, 3).map(row) : <Empty t="Ближайших записей нет." />}
      <h2 className="font-bold">Уведомления</h2><Notes db={db} save={save} user={user} />
    </>}
    {tab === 'profile' && profileForm}
    {tab === 'svc' && <>
      <div className={card + ' space-y-2'}><b>{eid ? 'Изменить услугу' : 'Новая услуга'}</b> <span className="text-xs text-slate-500">{mine.services.length} из {lim(P.svc)}</span>
        <Field l="Название" value={ns.name} onChange={(e: any) => setNs({ ...ns, name: e.target.value })} />
        <div className="flex gap-2"><Field l="Цена, ₽" type="number" value={ns.price} onChange={(e: any) => setNs({ ...ns, price: e.target.value })} /><Field l="Минут" type="number" value={ns.min} onChange={(e: any) => setNs({ ...ns, min: e.target.value })} /></div>
        <Field l="Описание (необязательно)" value={ns.desc} onChange={(e: any) => setNs({ ...ns, desc: e.target.value })} />
        <Msg t={msg} /><button className={pri + ' w-full'} onClick={saveSvc}>{eid ? 'Сохранить изменения' : 'Добавить услугу'}</button></div>
      {mine.services.length === 0 && <Empty t="Услуг пока нет. Добавьте первую." />}
      {mine.services.map((s: any) => <div key={s.id} className={card + ' space-y-2'}><div className="flex justify-between"><div><b>{s.name}</b><div className="text-xs text-slate-500">{rub(s.price)} · {s.min} мин{s.desc ? ' · ' + s.desc : ''}</div></div><Badge t={s.active ? 'Включена' : 'Выключена'} /></div>
        <div className="flex gap-2 flex-wrap"><button className={sec} onClick={() => { setEid(s.id); setNs({ name: s.name, price: String(s.price), min: String(s.min), desc: s.desc || '' }); setMsg('') }}>Изменить</button><button className={sec} onClick={() => upd((b) => { const x = b.services.find((i: any) => i.id === s.id); x.active = !x.active })}>{s.active ? 'Отключить' : 'Включить'}</button><button className={dng} onClick={() => delSvc(s.id)}>Удалить</button></div></div>)}
    </>}
    {tab === 'sched' && <div className={card + ' space-y-3'}>
      <b>Рабочие дни</b><div className="flex gap-2 flex-wrap">{[1, 2, 3, 4, 5, 6, 0].map((d) => <Pill key={d} on={S.days.includes(d)} onClick={() => setSc({ ...S, days: S.days.includes(d) ? S.days.filter((x: number) => x !== d) : [...S.days, d] })}>{WD[d]}</Pill>)}</div>
      <div className="flex gap-2"><Field l="Открытие" type="time" value={S.open} onChange={(e: any) => setSc({ ...S, open: e.target.value })} /><Field l="Закрытие" type="time" value={S.close} onChange={(e: any) => setSc({ ...S, close: e.target.value })} /></div>
      <div className="flex gap-2"><Field l="Перерыв с" type="time" value={S.breakS} onChange={(e: any) => setSc({ ...S, breakS: e.target.value })} /><Field l="Перерыв до" type="time" value={S.breakE} onChange={(e: any) => setSc({ ...S, breakE: e.target.value })} /></div>
      <p className="text-xs text-slate-500">Дни, не отмеченные выше, считаются выходными. Индивидуальные часы сотрудников — на вкладке «Команда».</p>
      <Msg t={msg} /><button className={pri + ' w-full'} onClick={saveSched}>Сохранить расписание</button></div>}
    {tab === 'team' && <>
      <div className={card + ' space-y-2'}><b>Новый сотрудник</b> <span className="text-xs text-slate-500">{mine.employees.length} из {lim(P.emp)}</span>
        <Field l="Имя" value={ne.name} onChange={(e: any) => setNe({ ...ne, name: e.target.value })} />
        <ImageUpload label="Фото сотрудника" kind="employee-photo" user={user} bizId={mine.id} current={ne.photo} onDone={(url:string)=>setNe((p:any)=>({...p,photo:url}))} ratio={1} out={480} round />
        <Msg t={msg} /><button className={pri + ' w-full'} onClick={addEmp}>Добавить сотрудника</button></div>
      {mine.employees.length === 0 && <Empty t="Сотрудников пока нет: запись идёт на весь бизнес." />}
      {mine.employees.map((e: any) => <div key={e.id} className={card + ' space-y-2'}><div className="flex justify-between"><b>{e.name}</b><Badge t={e.active ? 'Активен' : 'Не активен'} /></div>
        <ImageUpload label="Фото сотрудника" kind="employee-photo" user={user} bizId={mine.id} current={e.photo || ''} onDone={(url:string)=>updEmp(e.id,(x)=>{x.photo=url})} ratio={1} out={480} round />
        <div className="text-xs text-slate-500">Услуги сотрудника:</div><div className="flex gap-2 flex-wrap">{mine.services.map((s: any) => <Pill key={s.id} on={e.svc.includes(s.id)} onClick={() => updEmp(e.id, (x) => { x.svc = x.svc.includes(s.id) ? x.svc.filter((i: string) => i !== s.id) : [...x.svc, s.id] })}>{s.name}</Pill>)}</div>
        <div className="flex gap-2"><Field l="Начало (пусто = как у бизнеса)" type="time" value={e.open} onChange={(ev: any) => updEmp(e.id, (x) => { x.open = ev.target.value })} /><Field l="Конец" type="time" value={e.close} onChange={(ev: any) => updEmp(e.id, (x) => { x.close = ev.target.value })} /></div>
        <div className="flex gap-2"><button className={sec} onClick={() => updEmp(e.id, (x) => { x.active = !x.active })}>{e.active ? 'Отключить' : 'Включить'}</button><button className={dng} onClick={() => upd((b) => { b.employees = b.employees.filter((x: any) => x.id !== e.id) })}>Удалить</button></div></div>)}
    </>}
    {tab === 'bk' && <>
      <div className="flex gap-2"><Pill on={view === 'list'} onClick={() => setView('list')}>Списком</Pill><Pill on={view === 'cal'} onClick={() => setView('cal')}>По дням</Pill></div>
      {bk.length === 0 && <Empty t="Записей пока нет. Поделитесь ссылкой или QR-кодом." />}
      {view === 'list' ? sorted.map(row) : days.map((d) => <div key={d} className="space-y-2"><h3 className="font-bold text-sm text-slate-500">{fmtD(d)}</h3>{bk.filter((x: any) => x.date === d).sort((a: any, b: any) => a.time.localeCompare(b.time)).map(row)}</div>)}
    </>}
    {tab === 'crm' && <CRM db={db} save={save} business={mine} user={user} />}
    {tab === 'qr' && <QRSection db={db} user={user} />}
    {tab === 'plan' && <>
      <div className={card + ' space-y-1 text-sm'}><div className="flex justify-between"><b>Текущий тариф: {mine.plan}</b><Badge t="Активна" /></div><div>Начало: {fmtD(mine.planStart)} · Окончание: {mine.planEnd ? fmtD(mine.planEnd) : 'не ограничено'}</div><div className="text-xs text-slate-500">Оплата пока не автоматизирована. Нажми «Запросить подключение» — тариф активируется вручную после подтверждения.</div></div>
      {Object.keys(PLANS).map((k) => <div key={k} className={card + ' text-sm ' + (k === mine.plan ? 'border-brand' : '')}><div className="flex justify-between"><b>{k}</b><b>{rub(PLANS[k].price)}/мес</b></div>Услуг: {lim(PLANS[k].svc)} · Сотрудников: {lim(PLANS[k].emp)}<br />Secure Booking (предоплата): {PLANS[k].secure ? 'в плане, платежи пока недоступны' : 'нет'}{(PLANS[k].features || []).map((f: string) => <div key={f} className="text-xs text-slate-500">• {f}</div>)}<a className={sec + ' inline-flex mt-2'} href={'https://t.me/wlooxe?text=' + encodeURIComponent('Здравствуйте! Хочу запросить тариф ' + k + ' для бизнеса «' + mine.name + '».')} target="_blank" rel="noreferrer">Запросить подключение в Telegram ↗</a></div>)}
      <h2 className="font-bold">История изменений</h2>{mine.planLog.map((l: any, i: number) => <div key={i} className="text-sm text-slate-600">{fmtD(l.d)} — {l.p} ({l.by})</div>)}
    </>}
        </div>
      </section>
    </div>}
    {businessPickerOpen && <div className="synqr-dialog-backdrop" onClick={()=>setBusinessPickerOpen(false)}><section className="synqr-dialog" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
      <h3>Выбрать бизнес</h3>
      <label className="text-sm font-semibold">Активная компания<BrandSelect className={inp+' mt-2'} value={mine.id} onChange={e=>{setSelectedBiz(e.target.value);setBusinessPickerOpen(false)}}>{ownedBusinesses.map((b:any)=><option key={b.id} value={b.id}>{b.name}</option>)}</BrandSelect></label>
      <button className={sec+' w-full'} onClick={()=>setBusinessPickerOpen(false)}>Закрыть</button>
    </section></div>}
  </>
}
