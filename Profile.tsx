import { useState } from 'react'
import { sb, run } from './store'
import { card, pri, sec, Field, Badge, Empty, Msg, Ico, Support, Verified, Avatar, Stars, rating, fmtD, BS } from './ui'

const CARDS: any[] = [['svc', 'bag', 'Мои услуги'], ['team', 'users', 'Сотрудники'], ['sched', 'calendar', 'Расписание'], ['bk', 'check', 'Записи'], ['rv', 'star', 'Отзывы'], ['dash', 'bars', 'Статистика']]

// Главная профиля предпринимателя: баннер, аватар, название, галочка, карточки управления
export function ProfileHome({ mine, db, open }: any) {
  const rt = rating(db, mine.id), cat = mine.cat || 'Без категории'
  const tile = 'flex items-center gap-3 rounded-3xl bg-white/80 border border-sky-100 px-3 py-3.5 text-left font-semibold text-ink shadow-[0_6px_18px_-12px_rgba(21,94,239,.35)] active:scale-95 transition'
  const ic = 'w-10 h-10 rounded-2xl bg-sky-100 text-brand flex items-center justify-center shrink-0'
  return <>
    <div className="relative">
      <div className="h-40 rounded-3xl overflow-hidden bg-gradient-to-br from-brand/30 to-aqua/30">{mine.banner && <img src={mine.banner} alt="" className="w-full h-full object-cover" />}</div>
      <div className="absolute left-1/2 -translate-x-1/2 -bottom-12 w-24 h-24 rounded-full border-4 border-white overflow-hidden shadow-lg bg-white"><Avatar b={mine} /></div>
    </div>
    <div className="pt-12 text-center space-y-2">
      <h1 className="text-2xl font-black flex items-center justify-center gap-1.5">{mine.name}{mine.verified && <Verified s={24} />}</h1>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 text-brand text-sm font-semibold px-3 py-1"><Ico n="scissors" s={14} />{cat}</span>
      <div className="flex items-center justify-center gap-3 text-sm text-slate-600">
        {rt.n > 0 && <span><Stars n={rt.avg} /> <b>{rt.avg.toFixed(1)}</b> ({rt.n})</span>}
        {rt.n > 0 && mine.city && <span className="w-px h-4 bg-slate-300" />}
        {(mine.city || mine.addr) && <span>📍 {[mine.city, mine.addr].filter(Boolean).join(', ')}</span>}
      </div>
      <Badge t={BS[mine.status]} />
    </div>
    <button onClick={() => open('profile')} className="w-full rounded-full bg-gradient-to-r from-brand to-aqua text-white font-bold py-3.5 flex items-center justify-center gap-2 shadow-[0_10px_22px_-10px_rgba(21,94,239,.7)] active:scale-95 transition"><Ico n="pencil" s={20} />Редактировать бизнес</button>
    <div className="grid grid-cols-2 gap-3">
      {CARDS.map(([k, i, l]) => <button key={k} onClick={() => open(k)} className={tile}><span className={ic}><Ico n={i} s={22} /></span>{l}</button>)}
      <button onClick={() => open('profile')} className={tile + ' col-span-2'}><span className={ic}><Ico n="gear" s={22} /></span>Настройки</button>
      <a href="#/qr" className={tile}><span className={ic}><Ico n="qr" s={22} /></span>QR и ссылка</a>
      <button onClick={() => open('plan')} className={tile}><span className={ic}><Ico n="crown" s={22} /></span>Тариф</button>
    </div>
    {mine.verified
      ? <div className="flex items-center gap-3 rounded-3xl bg-sky-50 border border-sky-100 p-3 text-sm"><Verified s={30} />Галочка подтверждает проверку бизнеса платформой SYNQR</div>
      : <a href="#/verify" className="block text-center rounded-full border border-brand text-brand font-bold py-3 active:scale-95 transition">Получить верификацию</a>}
    <div className="flex justify-center"><Support label="Связаться с владельцем" /></div>
  </>
}

export function ReviewsList({ db, biz }: any) {
  const l = db.reviews.filter((x: any) => x.bizId === biz.id).slice().reverse()
  return l.length ? <>{l.map((x: any) => <div key={x.id} className={card + ' text-sm'}><b>{x.clientName}</b> <Stars n={x.rating} /><div className="text-xs text-slate-400">{fmtD(x.date)}</div><p>{x.text}</p></div>)}</> : <Empty t="Отзывов пока нет. Они появятся после завершённых записей." />
}

// Страница верификации: заявка со ссылкой на справочник, статусы, причина отказа, повторная подача
export default function Verify({ db, user }: any) {
  const b = db.biz.find((x: any) => x.owner === user.id)
  const [link, setLink] = useState(''), [m, setM] = useState('')
  if (!b) return <Empty t="Сначала создайте бизнес в кабинете." />
  const reqs = db.verifs.filter((v: any) => v.business_id === b.id).sort((a: any, c: any) => (c.created_at || '').localeCompare(a.created_at || ''))
  const last = reqs[0], pending = last?.status === 'pending'
  const send = async () => {
    if (!sb) return setM('Верификация работает только при подключённой базе.')
    if (!/^https?:\/\/[^ ]+\.[^ ]+/i.test(link.trim())) return setM('Вставьте ссылку вида https://yandex.ru/maps/…')
    try { await run(sb.from('verification_requests').insert({ business_id: b.id, link: link.trim() })); setLink(''); setM('Готово: заявка отправлена на проверку') } catch (e: any) { setM(e.message) }
  }
  const step = (n: number, t: string) => <div className="flex items-start gap-3"><span className="w-7 h-7 rounded-full bg-sky-100 text-brand font-black flex items-center justify-center shrink-0 text-sm">{n}</span><span className="text-sm leading-snug">{t}</span></div>
  const st = (k: string, l: string, on: boolean, col: string) => <div className="flex flex-col items-center gap-1 text-xs"><span className={'w-9 h-9 rounded-full flex items-center justify-center ' + (on ? col : 'bg-slate-100 text-slate-400')}><Ico n={k === 'x' ? 'x' : 'check'} s={18} /></span>{l}</div>
  return <>
    <a href="#/cab" className="flex items-center gap-2 text-brand font-semibold"><Ico n="back" s={20} />Верификация бизнеса</a>
    <div className="text-center space-y-2"><div className="mx-auto w-24 h-24 rounded-3xl bg-sky-100 flex items-center justify-center"><svg viewBox="0 0 64 64" width="64" height="64"><path d="M32 4l22 8v16c0 14-9 25-22 30C19 53 10 42 10 28V12z" fill="#2B7BFF" /><path d="M21 32l8 8 15-16" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
      <h1 className="text-2xl font-black leading-tight">Подтвердите<br />свой бизнес</h1><p className="text-slate-500 text-sm">Получите галочку верификации и выделитесь среди других компаний</p></div>
    {b.verified ? <div className={card + ' flex items-center gap-3'}><Verified s={36} /><div><b>Бизнес подтверждён</b><div className="text-sm text-slate-500">Галочка отображается рядом с названием.</div></div></div> : <>
      <div className={card + ' space-y-3 bg-sky-50/70'}><b className="text-lg">Как это работает?</b>{step(1, 'Отправьте ссылку на ваш бизнес в Яндекс Картах, 2ГИС или другом общедоступном справочнике')}{step(2, 'Мы проверим информацию и подтвердим ваш бизнес')}{step(3, 'Вы получите галочку рядом с названием')}</div>
      {pending ? <div className={card + ' text-sm'}><b>Заявка на проверке.</b> Мы сообщим о решении уведомлением.<div className="break-all text-slate-500 mt-1">{last.link}</div></div> : <div className="space-y-3">
        {last?.status === 'rejected' && <div className="rounded-2xl bg-red-50 text-red-700 p-3 text-sm"><b>Заявка отклонена.</b> Причина: {last.reason}. Исправьте и подайте заявку снова.</div>}
        <Field l="Ссылка на ваш бизнес" value={link} onChange={(e: any) => setLink(e.target.value)} placeholder="https://yandex.ru/maps/…" /><Msg t={m} />
        <button className={pri + ' w-full !rounded-full !py-3.5'} onClick={send}>Отправить заявку</button></div>}
      <div className={card}><b>Статусы заявки:</b><div className="flex justify-around mt-3">{st('c', 'На проверке', pending, 'bg-sky-100 text-brand')}{st('c', 'Подтверждена', !!b.verified, 'bg-emerald-100 text-emerald-600')}{st('x', 'Отклонена', !pending && last?.status === 'rejected', 'bg-red-100 text-red-600')}</div></div></>}
    <p className="text-xs text-slate-500 text-center">Галочка означает, что бизнес прошёл проверку SYNQR, а не государственную сертификацию.</p>
    <div className="flex justify-center"><Support label="Задать вопрос" /></div>
  </>
}

export function BlockedScreen({ block, onLogout }: any) {
  return <div className="space-y-4 text-center pt-6">
    <div className="mx-auto w-28 h-28 rounded-[32px] bg-sky-100 text-brand flex items-center justify-center"><Ico n="lock" s={60} /></div>
    <h1 className="text-3xl font-black leading-tight">Пользователь<br />заблокирован</h1><p className="text-slate-500">Этот аккаунт ограничен в доступе к платформе SYNQR</p>
    <div className={card + ' text-left text-sm space-y-2'}><div><b>Причина блокировки:</b><br />{block.reason}</div><div><b>Срок блокировки:</b><br />{block.until ? 'До ' + fmtD(block.until) : 'Бессрочно'}</div></div>
    <Support label="Связаться с владельцем" /><div><button className={sec} onClick={onLogout}>Выйти из аккаунта</button></div>
  </div>
}
