import { useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'

export const CATS0 = ['Салоны красоты', 'Барбершопы', 'Мастера и специалисты', 'Здоровье и wellness', 'Автосервисы', 'Образование', 'Спорт', 'Ремонт', 'Другое']
export const ST: any = { pending: 'Ожидает', confirmed: 'Подтверждена', done: 'Завершена', cancelled: 'Отменена', rejected: 'Отклонена', noshow: 'Не пришёл' }
export const BS: any = { draft: 'Черновик', pending: 'На проверке', approved: 'Одобрен', rejected: 'Отклонён', suspended: 'Приостановлен' }
export const FT: any = { question: 'Вопрос', idea: 'Предложение', complaint: 'Жалоба', bug: 'Ошибка' }
export const FS: any = { new: 'Новое', progress: 'В работе', answered: 'Отвечено', closed: 'Закрыто' }
export const PLANS: any = { FREE: { price: 0, svc: 5, emp: 2, promo: 1, secure: false, features: [] as string[] }, START: { price: 199, svc: 15, emp: 5, promo: 3, secure: false, features: [] as string[] }, PRO: { price: 399, svc: 50, emp: 15, promo: 10, secure: true, features: [] as string[] }, BUSINESS: { price: 799, svc: 999, emp: 999, promo: 50, secure: true, features: [] as string[] } }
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

export const card = 'bg-white rounded-2xl border border-slate-100 shadow-sm p-4'
export const btn = 'px-4 py-2.5 rounded-xl font-semibold text-sm transition active:scale-95 disabled:opacity-50'
export const pri = btn + ' bg-brand text-white'
export const sec = btn + ' bg-white border border-slate-200 text-ink'
export const dng = btn + ' bg-red-50 text-red-600'
export const inp = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand/30'
export const Field = ({ l, ...p }: any) => <label className="block"><span className="text-xs text-slate-500">{l}</span><input className={inp} {...p} /></label>
export const Area = ({ l, ...p }: any) => <label className="block"><span className="text-xs text-slate-500">{l}</span><textarea className={inp} rows={3} {...p} /></label>
export const Pill = ({ on, ...p }: any) => <button {...p} className={'px-3 py-1.5 rounded-full text-sm whitespace-nowrap ' + (on ? 'bg-brand text-white' : 'bg-white border border-slate-200')} />
export const Badge = ({ t }: any) => <span className="text-xs px-2 py-1 rounded-full bg-slate-100 h-fit whitespace-nowrap">{t}</span>
export const Empty = ({ t }: any) => <p className={card + ' text-sm text-slate-500'}>{t}</p>
export const Msg = ({ t }: any) => t ? <p className={'text-sm ' + (/^(Сохранено|Готово|Добавлено|Отправлено|Обращение)/.test(t) ? 'text-aqua' : 'text-red-600')}>{t}</p> : null
export const Stars = ({ n }: any) => <span className="text-amber-500">{'★'.repeat(Math.round(n))}{'☆'.repeat(5 - Math.round(n))}</span>
export const rating = (db: any, id: string) => { const r = db.reviews.filter((x: any) => x.bizId === id); return { n: r.length, avg: r.length ? r.reduce((s: number, x: any) => s + x.rating, 0) / r.length : 0 } }
export const Logo = ({ b, big }: any) => b.img ? <img src={b.img} className={(big ? 'w-full h-40' : 'w-14 h-14') + ' rounded-2xl object-cover'} /> : <div className={(big ? 'w-full h-40 text-5xl' : 'w-14 h-14 text-xl') + ' rounded-2xl bg-gradient-to-br from-brand to-aqua text-white font-black flex items-center justify-center shrink-0'}>{b.name[0]}</div>

// ---------- Демо-данные ----------
const mkBiz = (o: any) => ({ id: uid(), slug: uid().slice(0, 8), status: 'approved', desc: '', addr: '', phone: '', city: 'Москва', ownerName: '', img: '', open: '09:00', close: '18:00', days: [1, 2, 3, 4, 5, 6], breakS: '', breakE: '', plan: 'FREE', planStart: today(), planEnd: '', planLog: [{ d: today(), p: 'FREE', by: 'система' }], services: [] as any[], employees: [] as any[], created: today(), ...o })
export const newBiz = (owner: string, f: any) => mkBiz({ owner, status: 'pending', name: f.name, cat: f.cat, city: f.city, addr: f.addr || '', phone: f.phone, desc: f.desc || '', ownerName: f.ownerName || '', img: f.img || '' })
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
  if (!svc || !date || !b.days.includes(new Date(date + 'T00:00').getDay())) return []
  const open = t2m(emp?.open || b.open), close = t2m(emp?.close || b.close), key = emp?.id || 'biz'
  const taken: number[][] = db.bookings.filter((x: any) => x.bizId === b.id && x.date === date && x.id !== ignore && ['pending', 'confirmed'].includes(x.status) && (x.empId || 'biz') === key).map((x: any) => [t2m(x.time), t2m(x.time) + x.min])
  if (b.breakS && b.breakE) taken.push([t2m(b.breakS), t2m(b.breakE)])
  const now = new Date(), nm = now.getHours() * 60 + now.getMinutes(), out: string[] = []
  for (let s = open; s + svc.min <= close; s += 30) if (!(date === today() && s <= nm) && !taken.some(([a, e]) => s < e && s + svc.min > a)) out.push(m2t(s))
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
