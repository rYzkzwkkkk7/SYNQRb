import { useEffect, useState } from 'react'
import { Tariffs, Codes, Rewards, PromosMod } from './Admin2'
import { Overview, VerifyAdmin, Businesses, Moderation, Users, Complaints } from './Admin3'
import { card, pri, dng, Field, Pill, Empty, Msg, ST, fmtD, logA } from './ui'

export default function Admin({ db, save, user, sub }: any) {
  const has = (p: string) => user?.role === 'OWNER' || (db.perms || []).some((x: any) => x.user_id === user?.id && x.perm === p)
  const can = (p: string) => p === 'moderate_business' ? has('moderate_business') || has('manage_businesses') : has(p)
  const [tab, setTab] = useState('st')
  const [nc, setNc] = useState('')
  const [m, setM] = useState('')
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
    ['log', 'Журнал']
  ]
  const permissionMap: Record<string, string[]> = {
    st: ['view_analytics'], mod: ['moderate_business', 'manage_businesses'],
    biz: ['manage_businesses', 'moderate_business'], verify: ['verify'],
    usr: ['block_users'], tf: ['manage_tariffs'], pc: ['manage_codes'],
    rw: ['manage_synqre'], pm: ['manage_promos'], fb: ['view_complaints'],
    cat: ['manage_businesses', 'manage_content'], bk: ['view_analytics'],
    log: ['view_analytics', 'manage_content']
  }
  const tabs = allTabs.filter(([k]) => permissionMap[k].some(can))
  const tabKey = tabs.map(([k]) => k).join('|')
  useEffect(() => {
    if (sub) {
      setTab('usr')
      return
    }
    if (!tabs.some(([k]) => k === tab)) setTab(tabs[0]?.[0] || 'none')
  }, [sub, tab, tabKey])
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

  return <>
    <h1 className="text-xl font-bold">Администрирование</h1>
    <div className="flex gap-2 overflow-x-auto">{tabs.map(([k, label]) => <Pill key={k} on={tab === k} onClick={() => { setTab(k); setM('') }}>{label}</Pill>)}</div>
    {!tabs.length && <div className={card}>У вашей учётной записи пока нет административных разрешений.</div>}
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
      <div className={card + ' space-y-2'}>
        <Field l="Новая категория" value={nc} onChange={(e: any) => setNc(e.target.value)} />
        <button className={pri + ' w-full'} onClick={addCat}>Добавить</button>
      </div>
      {db.cats.map((c: string) => <div key={c} className={card + ' flex justify-between items-center'}>{c}<button className={dng} onClick={() => delCat(c)}>Удалить</button></div>)}
    </>}
    {tab === 'bk' && (db.bookings.length ? db.bookings.slice().reverse().map((x: any) => <div key={x.id} className={card + ' text-sm'}><b>{bizName(x.bizId)}</b> · {x.svcName}<div className="text-xs text-slate-500">{fmtD(x.date)} {x.time} · {x.clientName} · {ST[x.status]}</div></div>) : <Empty t="Записей пока нет." />)}
    {tab === 'log' && (db.log.length ? db.log.map((l: any) => <div key={l.id} className={card + ' text-sm'}>{l.text}<div className="text-xs text-slate-400">{l.date}</div></div>) : <Empty t="Журнал пуст: действия администратора появятся здесь." />)}
    <Msg t={m} />
  </>
}
