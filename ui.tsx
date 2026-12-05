import { Children, isValidElement, useEffect, useState } from 'react'
import { IMG } from './assets'
import { removeEdgeWhiteMatte } from './image-matte.js'
import { QRCodeCanvas } from 'qrcode.react'
import { todayInZone, employeeSlotConflicts, intervalsOverlap } from './time.js'
export const SITE = window.location.origin
export const CATS0 = ['Салоны красоты', 'Барбершопы', 'Мастера и специалисты', 'Здоровье и wellness', 'Автосервисы', 'Образование', 'Спорт', 'Ремонт', 'Другое']
export const ST: any = { pending: 'Ожидает', confirmed: 'Подтверждена', done: 'Завершена', cancelled: 'Отменена', rejected: 'Отклонена', noshow: 'Не пришёл' }
export const BS: any = { draft: 'Черновик', pending: 'На проверке', approved: 'Одобрен', rejected: 'Отклонён', suspended: 'Приостановлен' }
export const FT: any = { question: 'Вопрос', booking: 'Запись', profile: 'Профиль', subscription: 'Тариф и подписка', complaint: 'Жалоба', bug: 'Ошибка', idea: 'Идея', other: 'Другое' }
export const FS: any = { new: 'Новое', progress: 'В работе', answered: 'Отвечено', closed: 'Закрыто' }
export const PLANS: any = { FREE: { price: 0, svc: 3, emp: 1, promo: 1, secure: false, features: ['Публичная страница бизнеса', 'Smart Link и QR-код', 'Онлайн-запись и базовые уведомления'] }, START: { price: 299, svc: 20, emp: 5, promo: 5, secure: false, features: ['Всё из FREE', 'Расширенное оформление страницы', 'Базовая аналитика записей'] }, PRO: { price: 699, svc: 80, emp: 20, promo: 20, secure: true, features: ['Всё из START', 'Расширенная аналитика', 'Инструменты продвижения и работы с клиентами', 'Приоритетная поддержка', 'Secure Booking — после подключения платёжного провайдера'] }, BUSINESS: { price: 1490, svc: 999, emp: 999, promo: 999, secure: true, features: ['Всё из PRO', 'Расширенные инструменты команды', 'Инструменты управления группой CLUSTER', 'Приоритетная поддержка', 'Secure Booking — после подключения платёжного провайдера'] } }
export const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
export const lim = (n: number) => n >= 999 ? 'без лимита' : String(n)

export const uid = () => crypto.randomUUID()
export const rub = (n: number) => Number(n).toLocaleString('ru-RU') + ' ₽'
export const m2t = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
export const t2m = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const nowStr = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ')
export const fmtD = (d: string) => (d || '').slice(0, 10).split('-').reverse().join('.')
export const go = (p: string) => { location.hash = '#/' + p }
export const notify = (d: any, userId: string, text: string) => d.notes.push({ id: uid(), userId, text, date: nowStr(), read: false })
export const logA = (d: any, text: string) => d.log.unshift({ id: uid(), date: nowStr(), text })

export const card = 'synqr-card bg-white rounded-3xl border border-sky-100/80 shadow-[0_8px_24px_-12px_rgba(21,94,239,0.22)] p-4'
export const btn = 'synqr-button px-4 py-2.5 rounded-2xl font-semibold text-sm transition active:scale-95 disabled:opacity-50'
export const pri = btn + ' synqr-button--primary bg-gradient-to-r from-brand to-[#2F86FF] text-white shadow-[0_8px_18px_-8px_rgba(21,94,239,0.65)]'
export const sec = btn + ' synqr-button--secondary bg-white/80 border border-sky-200 text-ink'
export const dng = btn + ' synqr-button--danger bg-red-50 text-red-600'
export const inp = 'synqr-input w-full rounded-2xl border border-sky-100 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand/30'

const pad2 = (n:number) => String(n).padStart(2,'0')
const isoToday = () => { const d=new Date(); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()) }
const dateParts = (v:string) => { const [y,m,d]=(v||isoToday()).slice(0,10).split('-').map(Number); return {year:y||new Date().getFullYear(),month:m||1,day:d||1} }
const daysInMonth = (year:number,month:number) => new Date(year,month,0).getDate()
const safeDate = (year:number,month:number,day:number,min?:string) => {
  const d=year+'-'+pad2(month)+'-'+pad2(Math.min(day,daysInMonth(year,month)))
  return min && d<min.slice(0,10) ? min.slice(0,10) : d
}
function WheelColumn({title,values,value,onPick,format=(v:any)=>String(v)}:any){
  return <div className="synqr-wheel-column"><span className="synqr-wheel-title">{title}</span><div className="synqr-wheel-list">{values.map((v:any)=><button type="button" key={v} className={'synqr-wheel-item '+(v===value?'is-active':'')} aria-pressed={v===value} onClick={()=>onPick(v)}>{format(v)}</button>)}</div></div>
}
export function DateTimeField({label,l,type,value,min,onChange,disabled=false,allowedValues,allowYear=false}:any){
  const [open,setOpen]=useState(false)
  const defaultDate=min&&min.slice(0,10)>isoToday()?min.slice(0,10):isoToday()
  const defaultTime=allowedValues?.[0]||'09:00'
  const [draft,setDraft]=useState(value||(type==='date'?defaultDate:defaultTime))
  useEffect(()=>{if(!open)setDraft(value||(type==='date'?defaultDate:defaultTime))},[value,open,type,min,defaultTime])
  const isDate=type==='date'
  const p=isDate?dateParts(draft):null
  const commit=(next:string)=>{setDraft(next);onChange?.({target:{value:next}})}
  const shown=isDate?(value?value.slice(8,10)+'.'+value.slice(5,7)+'.'+value.slice(0,4):'Выбрать дату'):(value||'Выбрать время')
  return <div className="block min-w-0">
    <span className="mb-1.5 block text-xs font-semibold synqr-field-label">{label||l}</span>
    <button type="button" disabled={disabled} className="synqr-datetime-trigger" onClick={()=>setOpen(true)}><span>{shown}</span><span className="synqr-datetime-icon">{isDate?'▦':'◷'}</span></button>
    {open&&<div className="synqr-brand-modal-backdrop" onClick={()=>setOpen(false)}>
      <section className="synqr-brand-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
        <header className="synqr-brand-modal-header"><div><small>SYNQR · {isDate?'DATE':'TIME'}</small><h2>{isDate?'Выбор даты':'Выбор времени'}</h2></div><button type="button" aria-label="Закрыть" onClick={()=>setOpen(false)}>✕</button></header>
        {isDate&&p?<div className={'synqr-wheel-grid '+(allowYear?'synqr-wheel-grid--year':'')}>{allowYear&&<WheelColumn title="ГОД" values={Array.from({length:21},(_,i)=>new Date().getFullYear()-10+i)} value={p.year} format={(v:number)=>String(v)} onPick={(y:number)=>commit(safeDate(y,p.month,p.day,min))}/>}<WheelColumn title="МЕСЯЦ" values={Array.from({length:12},(_,i)=>i+1)} value={p.month} format={(v:number)=>pad2(v)} onPick={(m:number)=>commit(safeDate(p.year,m,p.day,min))}/><WheelColumn title="ДЕНЬ" values={Array.from({length:daysInMonth(p.year,p.month)},(_,i)=>i+1)} value={p.day} format={(v:number)=>pad2(v)} onPick={(d:number)=>commit(safeDate(p.year,p.month,d,min))}/></div>:<div className="synqr-wheel-grid">{(()=>{const allowed=allowedValues?.length?allowedValues as string[]:null;const hours=allowed?[...new Set(allowed.map(t=>Number(t.slice(0,2))))]:Array.from({length:24},(_,i)=>i);const hour=Number((draft||defaultTime).slice(0,2));const minutes=allowed?allowed.filter(t=>Number(t.slice(0,2))===hour).map(t=>Number(t.slice(3,5))):Array.from({length:60},(_,i)=>i);const minute=Number((draft||defaultTime).slice(3,5));return <><WheelColumn title="ЧАСЫ" values={hours} value={hour} format={pad2} onPick={(h:number)=>{const first=allowed?.find(t=>Number(t.slice(0,2))===h);commit(first||pad2(h)+':'+(draft||defaultTime).slice(3,5))}}/><WheelColumn title="МИНУТЫ" values={minutes} value={minute} format={pad2} onPick={(m:number)=>commit((draft||defaultTime).slice(0,2)+':'+pad2(m))}/></>})()}</div>}
        <div className="synqr-brand-modal-actions"><button type="button" className="synqr-brand-btn secondary" onClick={()=>setOpen(false)}>Отмена</button><button type="button" className="synqr-brand-btn primary" onClick={()=>{onChange?.({target:{value:draft}});setOpen(false)}}>Выбрать</button></div>
      </section>
    </div>}
  </div>
}
export function BrandSelect({value,onChange,options,children,className='',disabled=false,placeholder}:any){
  const [open,setOpen]=useState(false)
  const items=options||Children.toArray(children).filter((child:any)=>isValidElement(child)).map((child:any)=>({value:String(child.props.value??child.props.children),label:child.props.children,disabled:child.props.disabled}))
  const selected=items.find((item:any)=>String(item.value)===String(value))
  return <div className="synqr-select-root">
    <button type="button" disabled={disabled} className={'synqr-select-trigger '+className} aria-haspopup="listbox" aria-expanded={open} onClick={()=>setOpen(!open)}><span className="truncate">{selected?.label??placeholder??'Выбрать'}</span><span className="synqr-select-chevron">⌄</span></button>
    {open&&<><button type="button" aria-label="Закрыть список" className="synqr-select-dismiss" onClick={()=>setOpen(false)}/><div className="synqr-select-menu" role="listbox">{items.map((item:any)=><button type="button" role="option" aria-selected={String(item.value)===String(value)} disabled={item.disabled} key={String(item.value)} className={'synqr-select-option '+(String(item.value)===String(value)?'is-active':'')} onClick={()=>{onChange?.({target:{value:item.value}});setOpen(false)}}>{item.label}</button>)}</div></>}
  </div>
}
export function BrandConfirm({open,title='Подтвердите действие',message,onCancel,onConfirm,confirmText='Подтвердить'}:any){
  if(!open)return null
  return <div className="synqr-brand-modal-backdrop" onClick={onCancel}><section className="synqr-brand-modal synqr-brand-confirm" role="alertdialog" aria-modal="true" onClick={e=>e.stopPropagation()}><header className="synqr-brand-modal-header"><div><small>SYNQR · CONFIRM</small><h2>{title}</h2></div><button type="button" aria-label="Закрыть" onClick={onCancel}>✕</button></header><p>{message}</p><div className="synqr-brand-modal-actions"><button className="synqr-brand-btn secondary" onClick={onCancel}>Отмена</button><button className="synqr-brand-btn primary" onClick={onConfirm}>{confirmText}</button></div></section></div>
}

export const Field = ({ l, ...p }: any) => p.type === 'date' || p.type === 'time' ? <DateTimeField label={l} {...p} /> : <label className="block"><span className="text-xs text-slate-500">{l}</span><input className={inp} {...p} /></label>
export const Area = ({ l, ...p }: any) => <label className="block"><span className="text-xs text-slate-500">{l}</span><textarea className={inp} rows={3} {...p} /></label>
export const Pill = ({ on, ...p }: any) => <button {...p} className={'px-3 py-1.5 rounded-full text-sm whitespace-nowrap ' + (on ? 'bg-brand text-white' : 'bg-white border border-slate-200')} />
export const Badge = ({ t }: any) => <span className="text-xs px-2 py-1 rounded-full bg-slate-100 h-fit whitespace-nowrap">{t}</span>
export const Empty = ({ t }: any) => <div className={card + ' text-sm text-slate-500 flex gap-3 items-center'}><Qubi pose="think" h={64} /><span>{t}</span></div>
export const Msg = ({ t }: any) => t ? <p className={'text-sm ' + (/^(Сохранено|Готово|Добавлено|Отправлено|Обращение)/.test(t) ? 'text-aqua' : 'text-red-600')}>{t}</p> : null
export const Stars = ({ n }: any) => <span className="text-amber-500">{'★'.repeat(Math.round(n))}{'☆'.repeat(5 - Math.round(n))}</span>
export const rating = (db: any, id: string) => { const r = db.reviews.filter((x: any) => x.bizId === id); return { n: r.length, avg: r.length ? r.reduce((s: number, x: any) => s + x.rating, 0) / r.length : 0 } }
export const Logo = ({ b, big }: any) => b.img ? <img src={b.img} className={(big ? 'w-full h-40' : 'w-14 h-14') + ' rounded-2xl object-cover'} /> : <div className={(big ? 'w-full h-40 text-5xl' : 'w-14 h-14 text-xl') + ' rounded-2xl bg-gradient-to-br from-brand to-aqua text-white font-black flex items-center justify-center shrink-0'}>{b.name[0]}</div>

// ---------- Демо-данные ----------
const mkBiz = (o: any) => ({ id: uid(), slug: uid().slice(0, 8), status: 'approved', desc: '', addr: '', phone: '', city: 'Москва', ownerName: '', img: '', banner: '', timezone: 'Europe/Moscow', open: '09:00', close: '18:00', days: [1, 2, 3, 4, 5, 6], breakS: '', breakE: '', plan: 'FREE', planStart: today(), planEnd: '', planLog: [{ d: today(), p: 'FREE', by: 'система' }], services: [] as any[], employees: [] as any[], created: today(), ...o })
export const newBiz = (owner: string, f: any) => mkBiz({ owner, status: 'pending', name: f.name, cat: f.cat, city: f.city, addr: f.addr || '', phone: f.phone, desc: f.desc || '', ownerName: f.ownerName || '', img: f.img || '', banner: f.banner || '', timezone: f.timezone || 'Europe/Moscow' })
export const seed = () => ({
  users: [
    { id: 'u-admin', email: 'admin@synqr.demo', pass: 'admin123', name: 'Администратор', role: 'ADMIN' },
    { id: 'u-biz', email: 'biz@synqr.demo', pass: 'demo123', name: 'Мария (демо)', role: 'BUSINESS' },
  ],
  prof: {} as any,
  biz: [
    mkBiz({ id: 'b1', slug: 'barber-no1', owner: 'u-biz', name: 'Барбершоп №1', cat: 'Барбершопы', city: 'Москва', desc: 'Стрижки, бритьё и уход за бородой.', addr: 'ул. Тверская, 10', phone: '+7 900 000-00-01', open: '10:00', close: '20:00', breakS: '14:00', breakE: '15:00', plan: 'PRO', services: [{ id: 's1', name: 'Мужская стрижка', price: 1200, min: 60, desc: '', active: true }, { id: 's2', name: 'Борода', price: 700, min: 30, desc: '', active: true }], employees: [{ id: 'e1', name: 'Артём', photo: '', svc: ['s1', 's2'], active: true, open: '', close: '' }, { id: 'e2', name: 'Денис', photo: '', svc: ['s1'], active: true, open: '12:00', close: '20:00' }] }),
    mkBiz({ id: 'b2', slug: 'avto-pro', owner: 'seed', name: 'АвтоПро', cat: 'Автосервисы', city: 'Казань', desc: 'Диагностика и ремонт легковых авто.', addr: 'ул. Баумана, 5', phone: '+7 900 000-00-02', open: '09:00', close: '18:00', services: [{ id: 's3', name: 'Замена масла', price: 2500, min: 60, desc: '', active: true }, { id: 's4', name: 'Диагностика', price: 1500, min: 90, desc: '', active: true }] }),
    mkBiz({ id: 'b3', slug: 'yoga-studio', owner: 'seed', name: 'Студия йоги «Поток»', cat: 'Спорт', city: 'Санкт-Петербург', desc: 'Групповые и индивидуальные занятия.', addr: 'Невский пр., 20', phone: '+7 900 000-00-03', open: '08:00', close: '21:00', days: [1, 2, 3, 4, 5, 6, 0], services: [{ id: 's5', name: 'Индивидуальное занятие', price: 2000, min: 60, desc: '', active: true }] }),
  ] as any[],
  bookings: [] as any[], reviews: [] as any[], notes: [] as any[], feedback: [] as any[], log: [] as any[],
  cats: CATS0, fav: {} as any,
})

// Свободное время: учитывает рабочие дни, часы (бизнеса или сотрудника), перерыв и занятые интервалы
export function freeSlots(db: any, b: any, svc: any, emp: any, date: string, ignore?: string) {
  const zone = b.timezone || 'Europe/Moscow'
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay()
  if (!svc || !date || !(b.days || []).includes(weekday)) return []
  const businessOpen = t2m(b.open), businessClose = t2m(b.close)
  const open = Math.max(businessOpen, emp?.open ? t2m(emp.open) : businessOpen), close = Math.min(businessClose, emp?.close ? t2m(emp.close) : businessClose)
  const taken: number[][] = db.bookings.filter((x: any) => x.bizId === b.id && x.date === date && x.id !== ignore && ['pending', 'confirmed'].includes(x.status) && employeeSlotConflicts(emp?.id, x.empId)).map((x: any) => [t2m(x.time), t2m(x.time) + x.min])
  if (b.breakS && b.breakE) taken.push([t2m(b.breakS), t2m(b.breakE)])
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
  const clock: any = Object.fromEntries(parts.map((x) => [x.type, x.value]))
  const nowMinutes = Number(clock.hour) * 60 + Number(clock.minute), out: string[] = []
  for (let s = open; s + svc.min <= close; s += 30) if (!(date === todayInZone(zone) && s <= nowMinutes) && !taken.some(([a, e]) => intervalsOverlap(s, s + svc.min, a, e))) out.push(m2t(s))
  return out
}

export function QR({ link, id, name }: any) {
  const dl = () => { const c = document.getElementById(id) as HTMLCanvasElement; const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = name + '.png'; a.click() }
  return <div className={card + ' flex flex-col items-center gap-3'}>
    <QRCodeCanvas id={id} value={link} size={200} fgColor="#101828" marginSize={2} />
    <p className="text-xs break-all text-center text-slate-500">{link}</p>
    <div className="flex gap-2 flex-wrap justify-center"><button className={sec} onClick={() => navigator.clipboard?.writeText(link)}>Копировать ссылку</button><button className={pri} onClick={dl}>Скачать PNG</button></div>
  </div>
}

export function Notes({ db, save, user }: any) {
  const my = db.notes.filter((n: any) => n.userId === user.id)
  if (!my.length) return <Empty t="Уведомлений пока нет." />
  return <div className="space-y-2">{my.slice().reverse().slice(0, 10).map((n: any) => <div key={n.id} className={card + ' text-sm ' + (n.read ? 'opacity-60' : '')}>{n.text}<div className="text-xs text-slate-400">{n.date}</div></div>)}
    <button className={sec} onClick={() => save((d: any) => d.notes.forEach((n: any) => { if (n.userId === user.id) n.read = true }))}>Отметить прочитанными</button></div>
}

export function FeedbackForm({ db, save, user }: any) {
  const [f, setF] = useState({ type: 'question', topic: '', text: '' }), [m, setM] = useState('')
  const send = () => {
    if (f.topic.trim().length < 3 || f.text.trim().length < 10) return setM('Укажите тему (от 3 символов) и текст (от 10 символов)')
    save((d: any) => d.feedback.unshift({ id: uid(), userId: user.id, userName: user.name, type: f.type, topic: f.topic.trim(), text: f.text.trim(), status: 'new', reply: '', date: nowStr() }))
    setF({ ...f, topic: '', text: '' }); setM('Обращение отправлено')
  }
  const my = db.feedback.filter((x: any) => x.userId === user.id)
  return <div className="space-y-3">
    <div className={card + ' space-y-3'}>
      <h2 className="font-bold">SYNQR Feedback</h2>
      <div className="flex gap-2 flex-wrap">{Object.keys(FT).map((k) => <Pill key={k} on={f.type === k} onClick={() => setF({ ...f, type: k })}>{FT[k]}</Pill>)}</div>
      <Field l="Тема" value={f.topic} onChange={(e: any) => setF({ ...f, topic: e.target.value })} />
      <Area l="Текст обращения" value={f.text} onChange={(e: any) => setF({ ...f, text: e.target.value })} />
      <Msg t={m} /><button className={pri + ' w-full'} onClick={send}>Отправить</button>
    </div>
    {my.map((x: any) => <div key={x.id} className={card + ' text-sm space-y-1'}><div className="flex justify-between"><b>{x.topic}</b><Badge t={FS[x.status]} /></div><div className="text-xs text-slate-500">{FT[x.type]} · {x.date}</div><p>{x.text}</p>{x.reply && <p className="text-brand">Ответ: {x.reply}</p>}</div>)}
  </div>
}

// ---------- Бренд: QUBI, SYNQRE, логотип, иконки ----------
const QUBI_CLEAN_CACHE: Record<string, string> = {}
export const Qubi = ({ pose = 'wave', h = 80, className = '' }: any) => {
  const [src, setSrc] = useState(IMG[pose]), [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    setReady(false)
    if (QUBI_CLEAN_CACHE[pose]) { setSrc(QUBI_CLEAN_CACHE[pose]); setReady(true); return }
    const source = IMG[pose]
    if (!source || typeof document === 'undefined') { setReady(true); return }
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) { QUBI_CLEAN_CACHE[pose] = source; if (alive) { setSrc(source); setReady(true) }; return }
        ctx.drawImage(img, 0, 0)
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const cleaned = removeEdgeWhiteMatte(frame.data, canvas.width, canvas.height)
        let changed = false
        for (let i = 3; i < cleaned.length; i += 4) {
          if (cleaned[i] !== frame.data[i]) { changed = true; break }
        }
        if (changed) {
          frame.data.set(cleaned)
          ctx.putImageData(frame, 0, 0)
          QUBI_CLEAN_CACHE[pose] = canvas.toDataURL('image/webp', .96)
        } else QUBI_CLEAN_CACHE[pose] = source
        if (alive) { setSrc(QUBI_CLEAN_CACHE[pose]); setReady(true) }
      } catch {
        QUBI_CLEAN_CACHE[pose] = source
        if (alive) { setSrc(source); setReady(true) }
      }
    }
    img.onerror = () => { if (alive) { setSrc(source); setReady(true) } }
    img.src = source
    return () => { alive = false }
  }, [pose])
  return <img src={src} alt="QUBI" style={{ height: h, opacity: ready ? 1 : 0, transition: 'opacity .12s ease' }} className={'object-contain select-none ' + className} draggable={false} />
}
export const Coin = ({ s = 22, big = false }: any) => <img src={big ? IMG.coin2 : IMG.coin} alt="SYNQRE" width={s} height={s} className="inline-block align-middle shrink-0" />
export const Glyph = ({ h = 34 }: any) => <img src={IMG.logo} alt="" style={{ height: h }} />
const P: any = {
  home: <><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></>,
  percent: <><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>,
  wallet: <><path d="M3 7a2 2 0 0 1 2-2h13v4" /><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z" /><circle cx="16.5" cy="14.5" r="1.2" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><path d="M14 14h3v3h-3zM20 14v3M17 20h4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" /></>,
  send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4z" /></>,
  download: <><path d="M12 3v12" /><path d="M7 11l5 5 5-5" /><path d="M4 21h16" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  gift: <><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 13h18" /><path d="M12 8c-2-4-6-3-5 0 .6 1.5 5 0 5 0zM12 8c2-4 6-3 5 0-.6 1.5-5 0-5 0z" /></>,
  star: <><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></>,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></>,
  userplus: <><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M19 8v6M16 11h6" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  crown: <><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /></>,
  scissors: <><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M8.1 8.1L20 20M8.1 15.9L20 4" /></>,
  car: <><path d="M5 16v-5l2-5h10l2 5v5" /><path d="M3 16h18v3H3z" /><circle cx="7.5" cy="13.5" r=".7" /><circle cx="16.5" cy="13.5" r=".7" /></>,
  dumbbell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  cap: <><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" /></>,
  heart: <><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  headphones: <><path d="M3 14v-3a9 9 0 0 1 18 0v3" /><path d="M5 14h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3v-2a2 2 0 0 1 2-2z" /><path d="M19 14h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a3 3 0 0 0 3-3v-2a2 2 0 0 0-2-2z" /></>,
  minus: <><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></>,
  scan: <><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" /></>,
}
export const Ico = ({ n, s = 24 }: any) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{P[n]}</svg>



// ---------- Общие элементы профиля и поддержки ----------
export function Verified({ s = 20 }: any) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-label="Бизнес проверен" className="inline-block shrink-0">
    <circle cx="12" cy="12" r="10" fill="#155EEF" />
    <path d="m7 12 3.2 3.2L17.5 8" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export function Avatar({ b, cls = '' }: any) {
  const src = b?.img || b?.image_url || b?.avatar || ''
  const name = String(b?.name || b?.full_name || 'S').trim()
  return src
    ? <img src={src} alt={name} className={'w-full h-full object-cover ' + cls} />
    : <div aria-label={name} className={'w-full h-full flex items-center justify-center rounded-full bg-gradient-to-br from-brand to-aqua text-white font-bold ' + cls}>{name.charAt(0).toUpperCase()}</div>
}

// Адрес поддержки задаётся через VITE_SUPPORT_URL; пока он не настроен,
// показываем честное сообщение вместо неработающей ссылки.
export function Support({ label = 'Поддержка' }: any) {
  return <a href="#/support" className={sec + ' inline-flex items-center gap-2'}>{label}</a>
}
