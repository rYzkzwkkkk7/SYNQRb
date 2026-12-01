import { useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { seed, PLANS } from './ui'

const env = (import.meta as any).env
export const sb = env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY) : null

const KEY = 'synqr_demo_v2'
const empty = () => ({ users: [], prof: {}, biz: [], bookings: [], reviews: [], notes: [], feedback: [], log: [], cats: [], fav: {}, promotions: [], rules: [], ledger: [], perks: [], codes: [], redemptions: [], referrals: [], refCode: '', perms: [], blocks: [], verifs: [] } as any)
let CATS: any[] = []
let RELOAD: any = null
const catId = (n: string) => CATS.find((c) => c.name === n)?.id ?? null
const st2db = (s: string) => s === 'suspended' ? 'blocked' : s === 'draft' ? 'pending' : s
const st2app = (s: string) => s === 'blocked' ? 'suspended' : s
const pad = (n: number) => String(n).padStart(2, '0')
const loc = (ts: string) => { const d = new Date(ts); return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` } }
const msg = (e: any) => e?.code === '23P01' ? 'Это время уже занято. Выберите другое.' : e?.code === '42501' || /row-level security/.test(e?.message || '') ? 'Нет прав на это действие.' : e?.code === '42P01' || e?.code === '42703' ? 'База не подготовлена: выполните migration.sql в Supabase.' : e?.message || 'Ошибка связи с базой'

// ---------- Приложение -> строки таблиц ----------
const bizRow = (b: any) => ({ id: b.id, owner_id: b.owner, category_id: catId(b.cat), name: b.name, slug: b.slug, description: b.desc, address: b.addr, phone: b.phone, image_url: b.img || null, status: st2db(b.status), city: b.city, owner_name: b.ownerName, open_time: b.open, close_time: b.close, days: b.days, break_start: b.breakS || null, break_end: b.breakE || null })
const subRow = (b: any) => ({ plan: b.plan, price_rub: PLANS[b.plan]?.price ?? 0, plan_start: b.planStart, current_period_end: b.planEnd || null, plan_log: b.planLog })
const svcRow = (bid: string) => (s: any) => ({ id: s.id, business_id: bid, name: s.name, price_rub: s.price, duration_min: s.min, is_active: s.active, description: s.desc || null })
const empRow = (bid: string) => (e: any) => ({ id: e.id, business_id: bid, name: e.name, is_active: e.active, photo: e.photo || null, open_time: e.open || null, close_time: e.close || null })
const bkRow = (next: any) => (x: any) => { const s = new Date(x.date + 'T' + x.time); return { id: x.id, business_id: x.bizId, service_id: x.svcId, employee_id: x.empId || null, client_id: x.clientId, starts_at: s.toISOString(), ends_at: new Date(s.getTime() + x.min * 60000).toISOString(), status: x.status, svc_name: x.svcName, price_rub: x.price, duration_min: x.min, emp_name: x.empName || null, client_name: x.clientName, client_phone: x.clientPhone || next.prof?.[x.clientId]?.phone || null } }
const rvRow = (x: any) => ({ id: x.id, business_id: x.bizId, client_id: x.clientId, booking_id: x.bookingId, rating: x.rating, comment: x.text, client_name: x.clientName })
const ntRow = (n: any) => ({ id: n.id, user_id: n.userId, title: n.text, is_read: n.read })
const fbRow = (x: any) => ({ id: x.id, user_id: x.userId, user_name: x.userName, type: x.type, topic: x.topic, message: x.text, status: x.status, reply: x.reply || null })
const lgRow = (l: any) => ({ id: l.id, message: l.text })

// ---------- Запись изменений в Supabase ----------
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b)
const delta = (p: any[], n: any[]) => { const pm: any = {}, nm: any = {}; p.forEach((x) => pm[x.id] = x); n.forEach((x) => nm[x.id] = x); return { add: n.filter((x) => !pm[x.id]), chg: n.filter((x) => pm[x.id] && !same(pm[x.id], x)), del: p.filter((x) => !nm[x.id]) } }
const ok = async (p: any) => { const { error } = await p; if (error) throw error }
async function push(table: string, d: any, row: (x: any) => any) {
  if (d.add.length) await ok(sb!.from(table).insert(d.add.map(row)))
  for (const x of d.chg) await ok(sb!.from(table).update(row(x)).eq('id', x.id))
  for (const x of d.del) await ok(sb!.from(table).delete().eq('id', x.id))
}
const links = (b: any) => (b?.employees || []).flatMap((e: any) => e.svc.map((s: string) => e.id + '|' + s))

async function sync(prev: any, next: any, me: string) {
  const live = (a: any[]) => a.filter((x) => !x.busy)
  // категории
  for (const c of next.cats.filter((c: string) => !prev.cats.includes(c))) await ok(sb!.from('business_categories').insert({ name: c }))
  for (const c of prev.cats.filter((c: string) => !next.cats.includes(c))) await ok(sb!.from('business_categories').delete().eq('name', c))
  if (next.cats.length !== prev.cats.length) { const r = await sb!.from('business_categories').select('*'); CATS = r.data || [] }
  // бизнесы с услугами, сотрудниками, тарифом
  for (const nb of next.biz) {
    const pb = prev.biz.find((b: any) => b.id === nb.id)
    if (!pb) await ok(sb!.from('businesses').insert(bizRow(nb)))
    else if (!same(bizRow(pb), bizRow(nb))) await ok(sb!.from('businesses').update(bizRow(nb)).eq('id', nb.id))
    if (pb && !same(subRow(pb), subRow(nb))) await ok(sb!.from('subscriptions').update(subRow(nb)).eq('business_id', nb.id))
    const sd = delta(pb?.services || [], nb.services), ed = delta(pb?.employees || [], nb.employees)
    await push('services', { ...sd, del: [] }, svcRow(nb.id)); await push('employees', { ...ed, del: [] }, empRow(nb.id))
    const pl = links(pb), nl = links(nb)
    for (const k of nl.filter((k: string) => !pl.includes(k))) { const [e, s] = k.split('|'); await ok(sb!.from('employee_services').insert({ employee_id: e, service_id: s })) }
    for (const k of pl.filter((k: string) => !nl.includes(k))) { const [e, s] = k.split('|'); await ok(sb!.from('employee_services').delete().eq('employee_id', e).eq('service_id', s)) }
    await push('services', { add: [], chg: [], del: sd.del }, svcRow(nb.id)); await push('employees', { add: [], chg: [], del: ed.del }, empRow(nb.id))
  }
  await push('bookings', delta(live(prev.bookings), live(next.bookings)), bkRow(next))
  await push('reviews', delta(prev.reviews, next.reviews), rvRow)
  const noteDelta = delta(prev.notes, next.notes)
  // Notifications are server-generated; the client may update only is_read.
  for (const x of noteDelta.chg) await ok(sb!.from('notifications').update({ is_read: x.read }).eq('id', x.id))
  await push('feedback', delta(prev.feedback, next.feedback), fbRow)
  await push('admin_logs', { ...delta(prev.log, next.log), chg: [], del: [] }, lgRow)
  for (const u of new Set([...Object.keys(prev.fav), ...Object.keys(next.fav)])) {
    const a = prev.fav[u] || [], b = next.fav[u] || []
    for (const id of b.filter((i: string) => !a.includes(i))) await ok(sb!.from('favorites').insert({ user_id: u, business_id: id }))
    for (const id of a.filter((i: string) => !b.includes(i))) await ok(sb!.from('favorites').delete().eq('user_id', u).eq('business_id', id))
  }
  const np = next.prof[me]
  if (me && np && !same(prev.prof[me], np)) await ok(sb!.from('profiles').update({ full_name: np.name, phone: np.phone, city: np.city, avatar: np.avatar }).eq('id', me))
}

// ---------- Чтение из Supabase ----------
async function load() {
  const t = (n: string, o?: string) => { const q = sb!.from(n).select('*'); return o ? q.order(o) : q }
  const ses = await sb!.auth.getSession(), meId = ses.data.session?.user.id
  const ownProfile = meId ? t('profiles').eq('id', meId) : Promise.resolve({ data: [], error: null })
  // Preview branches can run before their SQL migrations are applied to Supabase.
  // Treat a not-yet-created admin RPC as an empty admin-only dataset, not a global load failure.
  const optionalAdminRpc = async (name: string) => {
    const result: any = await sb!.rpc(name)
    return result.error?.code === 'PGRST202' ? { data: [], error: null } : result
  }
  const userDirectory = meId ? optionalAdminRpc('admin_user_directory') : Promise.resolve({ data: [], error: null })
  const adminBookings = meId ? optionalAdminRpc('admin_booking_directory') : Promise.resolve({ data: [], error: null })
  const userBookingCounts = meId ? optionalAdminRpc('admin_user_booking_counts') : Promise.resolve({ data: [], error: null })
  const [c, b, sv, em, es, sub, bk, ab, ubc, rv, fv, nt, fb, lg, pr, ud, pl, pm, rl, sl, pk, pc, rd, rf, ap, ub, vr, bz]: any[] = await Promise.all([t('business_categories', 'id'), t('businesses', 'created_at'), t('services'), t('employees'), t('employee_services'), t('subscriptions'), t('bookings'), adminBookings, userBookingCounts, t('reviews', 'created_at'), t('favorites'), t('notifications', 'created_at'), t('feedback', 'created_at'), t('admin_logs', 'created_at'), ownProfile, userDirectory, t('subscription_plans'), t('promotions', 'created_at'), t('synqre_rules'), t('synqre_ledger', 'created_at'), t('synqre_perks'), t('promo_codes', 'created_at'), t('promo_redemptions', 'created_at'), t('referrals'), t('admin_permissions'), t('user_blocks'), t('verification_requests'), sb!.rpc('public_busy')])
  const bad = [c, b, sv, em, es, sub, bk, ab, ubc, rv, fv, nt, fb, lg, pr, ud, pl, pm, rl, sl, pk, pc, rd, rf, ap, ub, vr, bz].find((x) => x.error); if (bad) throw bad.error
  CATS = c.data
  const d = empty(), today = new Date().toISOString().slice(0, 10)
  d.cats = c.data.map((x: any) => x.name)
  pl.data.forEach((r: any) => { PLANS[r.plan] = { price: r.price_rub, svc: r.max_services, emp: r.max_employees, promo: r.max_promos, secure: r.plan === 'PRO' || r.plan === 'BUSINESS', features: (r.features || '').split('\n').filter(Boolean) } })
  d.promotions = pm.data.map((r: any) => ({ id: r.id, bizId: r.business_id, svcId: r.service_id || '', title: r.title, desc: r.description || '', img: r.image_url || '', kind: r.kind, value: r.value, start: r.starts_on, end: r.ends_on, status: r.status }))
  d.rules = rl.data; d.perks = pk.data; d.codes = pc.data; d.redemptions = rd.data; d.referrals = rf.data
  d.ledger = sl.data.map((r: any) => ({ id: r.id, userId: r.user_id, amount: r.amount, reason: r.reason, kind: r.kind, date: (r.created_at || '').slice(0, 16).replace('T', ' ') })).reverse()
  d.refCode = (pr.data.find((p: any) => p.id === meId) || {}).ref_code || ''
  d.perms = ap.data || []
  d.blocks = ub.data || []
  d.verifs = vr.data || []
  d.biz = b.data.map((r: any) => {
    const s = sub.data.find((x: any) => x.business_id === r.id)
    return { id: r.id, slug: r.slug, owner: r.owner_id, name: r.name, cat: c.data.find((x: any) => x.id === r.category_id)?.name || '', desc: r.description || '', addr: r.address || '', phone: r.phone || '', img: r.image_url || '', status: st2app(r.status), city: r.city || '', ownerName: r.owner_name || '', open: r.open_time || '09:00', close: r.close_time || '18:00', days: r.days || [1, 2, 3, 4, 5, 6], breakS: r.break_start || '', breakE: r.break_end || '', created: (r.created_at || '').slice(0, 10), plan: !s?.current_period_end || new Date(s.current_period_end) > new Date() ? (s?.plan || 'FREE') : 'FREE', planStart: s?.plan_start || today, planEnd: (s?.current_period_end || '').slice(0, 10), boostUntil: r.boost_until || '', promoUntil: r.promo_until || '', designUntil: r.design_until || '', extraPromos: r.extra_promos || 0, verified: !!r.verified, banner: r.banner_url || '', planLog: s?.plan_log || [],
      services: sv.data.filter((x: any) => x.business_id === r.id).map((x: any) => ({ id: x.id, name: x.name, price: x.price_rub, min: x.duration_min, active: x.is_active, desc: x.description || '' })),
      employees: em.data.filter((x: any) => x.business_id === r.id).map((x: any) => ({ id: x.id, name: x.name, photo: x.photo || '', active: x.is_active, open: x.open_time || '', close: x.close_time || '', svc: es.data.filter((l: any) => l.employee_id === x.id).map((l: any) => l.service_id) })) }
  })
  d.users = (ud.data || []).map((p: any) => ({ id: p.id, email: p.email || '', name: p.full_name || p.email || '', role: p.role }))
  d.userBookingCounts = Object.fromEntries((ubc.data || []).map((x: any) => [x.client_id, Number(x.booking_count)]))
  pr.data.forEach((p: any) => { d.prof[p.id] = { name: p.full_name || '', phone: p.phone || '', city: p.city || '', avatar: p.avatar || '' } })
  d.bookings = bk.data.map((r: any) => ({ id: r.id, bizId: r.business_id, svcId: r.service_id, svcName: r.svc_name || '', price: r.price_rub || 0, min: r.duration_min || 0, empId: r.employee_id || '', empName: r.emp_name || '', clientId: r.client_id, clientName: r.client_name || '', clientPhone: r.client_phone || '', status: r.status, ...loc(r.starts_at), created: r.created_at }))
  // Analytics and user-moderation admins receive a redacted booking list via RPC.
  const visibleBookingIds = new Set(d.bookings.map((x: any) => x.id))
  ;(ab.data || []).forEach((r: any) => {
    if (visibleBookingIds.has(r.id)) return
    visibleBookingIds.add(r.id)
    d.bookings.push({ id: r.id, bizId: r.business_id, svcId: r.service_id, svcName: r.svc_name || '', price: r.price_rub || 0, min: r.duration_min || 0, empId: '', empName: '', clientId: '', clientName: 'Клиент (данные скрыты)', clientPhone: '', status: r.status, ...loc(r.starts_at), created: r.created_at, adminSummary: true })
  })
  d.bookings.forEach((x: any) => { if (x.clientPhone && !d.prof[x.clientId]) d.prof[x.clientId] = { phone: x.clientPhone } })
  // Public availability must never depend on or expose the private booking UUID.
  const slotKey = (bizId: string, empId: string, startsAt: string, endsAt: string) =>
    [bizId, empId || '', +new Date(startsAt), +new Date(endsAt)].join('|')
  const have = new Set(d.bookings.map((x: any) => {
    const start = new Date(x.date + 'T' + x.time)
    return slotKey(x.bizId, x.empId || '', start.toISOString(), new Date(start.getTime() + x.min * 60000).toISOString())
  }))
  ;(bz.data || []).forEach((r: any) => {
    const key = slotKey(r.business_id, r.employee_id || '', r.starts_at, r.ends_at)
    if (have.has(key)) return
    have.add(key)
    d.bookings.push({ id: 'busy:' + key, bizId: r.business_id, empId: r.employee_id || '', ...loc(r.starts_at), min: Math.round((+new Date(r.ends_at) - +new Date(r.starts_at)) / 60000), status: 'confirmed', clientId: '', busy: true })
  })
  d.reviews = rv.data.map((r: any) => ({ id: r.id, bizId: r.business_id, bookingId: r.booking_id, clientId: r.client_id, clientName: r.client_name || '', rating: r.rating, text: r.comment || '', date: (r.created_at || '').slice(0, 10) }))
  d.notes = nt.data.map((r: any) => ({ id: r.id, userId: r.user_id, text: r.title, read: r.is_read, date: (r.created_at || '').slice(0, 16).replace('T', ' ') }))
  d.feedback = fb.data.map((r: any) => ({ id: r.id, userId: r.user_id, userName: r.user_name || '', type: r.type, topic: r.topic, text: r.message, status: r.status, reply: r.reply || '', date: (r.created_at || '').slice(0, 16).replace('T', ' ') })).reverse()
  d.log = lg.data.map((r: any) => ({ id: r.id, text: r.message, date: (r.created_at || '').slice(0, 16).replace('T', ' ') })).reverse()
  fv.data.forEach((r: any) => { (d.fav[r.user_id] = d.fav[r.user_id] || []).push(r.business_id) })
  return d
}

// ---------- Хук: тот же интерфейс [db, save], но данные в Supabase ----------
export function useDB(user: any) {
  const [db, setDb] = useState<any>(() => { if (sb) return empty(); try { return JSON.parse(localStorage.getItem(KEY) || '') } catch { return seed() } })
  const [ready, setReady] = useState(!sb), [err, setErr] = useState('')
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const ref = useRef(db), q = useRef<Promise<any>>(Promise.resolve()), pend = useRef(0), me = useRef('')
  me.current = user?.id || ''
  const set = (n: any) => { ref.current = n; setDb(n) }
  const reload = async () => {
    if (!sb || pend.current) return
    const markActiveSession = async () => {
      const { data } = await sb!.auth.getSession()
      setLoadedFor(data.session?.user.id || '')
    }
    try {
      set(await load())
      await markActiveSession()
      setReady(true)
    } catch (e: any) {
      setErr(msg(e))
      await markActiveSession()
      setReady(true)
    }
  }
  RELOAD = reload
  useEffect(() => {
    if (!sb) return
    // Do not render the previous account's cached rows while the next session loads.
    const blank = empty()
    ref.current = blank
    setDb(blank)
    setLoadedFor(null)
    setReady(false)
    setErr('')
    reload()
    const t = setInterval(reload, 20000)
    return () => clearInterval(t)
  }, [user?.id])
  const save = (fn: (d: any) => void, actorOverride?: string) => {
    const prev = ref.current, next = structuredClone(prev); fn(next); set(next)
    if (!sb) { localStorage.setItem(KEY, JSON.stringify(next)); return }
    // Registration can create the first business immediately after sign-up,
    // before React has rendered the newly authenticated user into me.current.
    const actor = actorOverride || me.current
    pend.current++
    q.current = q.current.then(async () => {
      const { data } = await sb!.auth.getSession()
      const active = data.session?.user.id || ''
      // A queued write is valid only for the exact account currently in Supabase Auth.
      // This also prevents guest/previous-account writes crossing account boundaries.
      if (!actor || actor !== active) return
      return sync(prev, next, actor)
    }).then(() => setErr('')).catch((e) => setErr(msg(e))).then(() => { pend.current--; return reload() })
  }
  return [db, save, { ready: !sb || (ready && loadedFor === (user?.id || '')), err, clear: () => setErr('') }] as const
}

export async function run(p: any) { const { data, error } = await p; if (error) { const e: any = new Error(error.message); e.code = error.code; e.details = error.details; e.hint = error.hint; throw e } await RELOAD?.(); return data }
export function trackView(slug: string, src: string) { if (!sb) return; const k = 'v:' + slug + ':' + src; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); sb.rpc('track_view', { p_slug: slug, p_src: src }).then(() => {}) }
