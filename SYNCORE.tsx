import { useEffect, useMemo, useState } from 'react'
import { sb } from './store'
import { BrandSelect, DateTimeField } from './ui'
import { fromUtcToBusinessTime, todayInZone, wallTimeToUtc } from './time.js'
import { addIsoDays, listShiftDates, monthRange, resolveShiftStatus, shiftDayParts, shiftStatusSymbol } from './shift-graphs.js'
import { aggregateBy, aggregateDays, toCsv } from './syncore-analytics.js'
import SYNCORELoyalty from './SYNCORELoyalty'
import SYNCOREAI from './SYNCOREAI'

type Business = {
  id: string
  owner_id: string
  name: string
  city: string | null
  status: string
  image_url: string | null
  timezone: string
  open_time: string | null
  close_time: string | null
  days: number[] | null
  break_start: string | null
  break_end: string | null
}
type ModuleId = 'overview'|'team'|'schedule'|'shifts'|'payroll'|'expenses'|'finance'|'inventory'|'tasks'|'analytics'|'loyalty'|'ai'|'settings'
type Workspace = {
  bookings:any[]; services:any[]; employees:any[]; employeeServices:any[]; members:any[]; invites:any[]
  finance:any[]; budgets:any[]; debts:any[]; periods:any[]; payroll:any[]; tasks:any[]; inventory:any[]; movements:any[]; settings:any
}
const modules:{id:ModuleId;title:string;code:string;desc:string;permission:string}[] = [
  {id:'overview',title:'Обзор',code:'OVERVIEW',desc:'Показатели и ближайшие события',permission:'business.view'},
  {id:'team',title:'Команда',code:'TEAM',desc:'Сотрудники, приглашения и права',permission:'team.view'},
  {id:'schedule',title:'Расписание',code:'SCHEDULE',desc:'Рабочие дни и часы работы',permission:'schedule.view'},
  {id:'shifts',title:'Графики',code:'SHIFTS',desc:'Смены сотрудников и статусы выплат',permission:'schedule.view'},
  {id:'payroll',title:'Зарплаты',code:'PAYROLL',desc:'Расчёт начислений сотрудникам',permission:'payroll.view'},
  {id:'expenses',title:'Расходы',code:'EXPENSES',desc:'Затраты и категории',permission:'finance.view'},
  {id:'finance',title:'Финансы',code:'FINANCE',desc:'Доходы, расходы, долги и прибыль',permission:'finance.view'},
  {id:'inventory',title:'Склад',code:'INVENTORY',desc:'Материалы, остатки и движения',permission:'inventory.view'},
  {id:'tasks',title:'Задачи',code:'TASKS',desc:'Поручения и контроль работы',permission:'tasks.view'},
  {id:'analytics',title:'Аналитика',code:'ANALYTICS',desc:'Отчёты и динамика бизнеса',permission:'analytics.view'},
  {id:'loyalty',title:'Лояльность',code:'LOYALTY',desc:'Баллы и персональные предложения',permission:'loyalty.view'},
  {id:'ai',title:'SYNQR AI',code:'AI',desc:'Загрузка, спрос и рекомендации',permission:'analytics.view'},
  {id:'settings',title:'Настройки',code:'SETTINGS',desc:'Параметры и права системы',permission:'business.view'}
]
const emptyWorkspace:Workspace={bookings:[],services:[],employees:[],employeeServices:[],members:[],invites:[],finance:[],budgets:[],debts:[],periods:[],payroll:[],tasks:[],inventory:[],movements:[],settings:null}
const roleNames:Record<string,string>={manager:'Управляющий',accountant:'Бухгалтер',scheduler:'Администратор расписания',specialist:'Специалист'}
const dayNames=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
const rub=(v:any)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(Number(v)||0)
const dateLabel=(v:string,tz:string)=>{try{return new Intl.DateTimeFormat('ru-RU',{timeZone:tz,day:'2-digit',month:'short',year:'numeric'}).format(new Date(v))}catch{return new Date(v).toLocaleDateString('ru-RU')}}
const timeLabel=(v:string,tz:string)=>{try{return fromUtcToBusinessTime(v,tz).time}catch{return '—'}}
const inputClass='w-full rounded-xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] px-3 py-2.5 text-sm text-[var(--sc-text)] outline-none focus:border-[#155EEF]'
const primaryClass='rounded-xl bg-[#155EEF] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50'
const secondaryClass='rounded-xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] px-3 py-2 text-sm font-semibold text-[var(--sc-text)] disabled:opacity-50'
const cardClass='syn-core-card p-4 sm:p-5'
const rolePermissions:Record<string,string[]> = {
  manager:['business.view','team.view','team.manage','schedule.view','schedule.manage','finance.view','finance.manage','payroll.view','payroll.manage','tasks.view','tasks.manage','inventory.view','inventory.manage','analytics.view','loyalty.view','loyalty.manage','settings.manage'],
  accountant:['business.view','finance.view','finance.manage','payroll.view','payroll.manage','analytics.view','loyalty.view'],
  scheduler:['business.view','team.view','schedule.view','schedule.manage','tasks.view'],
  specialist:['business.view','team.view','schedule.view','tasks.view']
}
function ErrorText({children}:any){return children?<p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">{children}</p>:null}
function Field({label,value,onChange,type='text',placeholder='',min,step}:any){return type==='date'||type==='time'?<DateTimeField label={label} type={type} value={value} min={min} onChange={(e:any)=>onChange(e.target.value)}/>:<label className="block min-w-0"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">{label}</span><input className={inputClass} type={type} value={value} min={min} step={step} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/></label>}
function SelectField({label,value,onChange,options,disabled}:any){return <label className="block min-w-0"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">{label}</span><BrandSelect disabled={disabled} className={inputClass} value={value} onChange={(e:any)=>onChange(e.target.value)} options={options}/></label>}
function Empty({children}:any){return <div className="rounded-2xl border border-dashed border-[var(--sc-border)] bg-[var(--sc-panel2)] p-5 text-center text-sm syn-core-muted">{children}</div>}
function Stat({label,value,note}:any){return <article className={cardClass}><div className="text-2xl sm:text-3xl font-black text-[#12B8A6] tabular-nums">{value}</div><h3 className="mt-2 text-sm font-bold">{label}</h3><p className="syn-core-muted mt-1 text-[11px]">{note}</p></article>}
function SectionTitle({code,title,desc,action}:any){return <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="syn-core-eyebrow">{code}</div><h2 className="mt-1 text-2xl font-extrabold">{title}</h2><p className="syn-core-muted mt-1 text-sm">{desc}</p></div>{action}</div>}

async function getOwnedAndMemberBusinesses(userId:string):Promise<Business[]>{
  if(!sb) throw new Error('Подключение к базе данных недоступно.')
  const [owned,members]=await Promise.all([
    sb.from('businesses').select('id,owner_id,name,city,status,image_url,timezone,open_time,close_time,days,break_start,break_end').eq('owner_id',userId).order('created_at',{ascending:true}),
    sb.from('syncore_members').select('business_id').eq('user_id',userId).eq('status','active')
  ])
  if(owned.error) throw owned.error
  if(members.error) throw members.error
  const ids=(members.data||[]).map((x:any)=>x.business_id).filter((id:string)=>!(owned.data||[]).some((b:any)=>b.id===id))
  let delegated:any[]=[]
  if(ids.length){const r=await sb.from('businesses').select('id,owner_id,name,city,status,image_url,timezone,open_time,close_time,days').in('id',ids);if(r.error)throw r.error;delegated=r.data||[]}
  return [...(owned.data||[]),...delegated] as Business[]
}
async function fetchAllPages(query:any):Promise<any[]>{
  const rows:any[]=[]
  let offset=0
  while(true){
    const {data,error}=await query.range(offset,offset+999)
    if(error)throw error
    const page=data||[]
    rows.push(...page)
    if(page.length<1000)break
    offset+=1000
  }
  return rows
}

async function loadWorkspace(businessId:string):Promise<Workspace>{
  if(!sb) throw new Error('Подключение к базе данных недоступно.')
  const names=['bookings','services','employees','syncore_members','syncore_invites','syncore_finance_entries','syncore_budgets','syncore_debts','syncore_payroll_periods','syncore_payroll_items','syncore_tasks','syncore_inventory_items','syncore_inventory_movements','syncore_settings']
  const results=await Promise.all(names.map(n=>{
    let q=sb.from(n).select('*').eq('business_id',businessId)
    if(n==='bookings') return fetchAllPages(q.order('starts_at',{ascending:false}))
    if(n==='syncore_finance_entries') return fetchAllPages(q.order('occurred_on',{ascending:false}))
    if(n==='syncore_tasks'||n==='syncore_inventory_movements'||n==='syncore_invites'||n==='syncore_members'||n==='syncore_debts'||n==='syncore_budgets'||n==='syncore_payroll_periods'||n==='syncore_payroll_items') q=q.order('created_at',{ascending:false}).limit(100)
    else if(n==='employees'||n==='services'||n==='syncore_inventory_items') q=q.order('name',{ascending:true})
    return q
  }))
  const failed=results.find((r:any)=>!Array.isArray(r)&&(r as any).error) as any
  if(failed?.error) throw failed.error
  const rows=results.map((r:any)=>Array.isArray(r)?r:(r.data||[]))
  const employeeIds=rows[2].map((employee:any)=>employee.id)
  let employeeServices:any[]=[]
  if(employeeIds.length){
    const links=await sb.from('employee_services').select('employee_id,service_id').in('employee_id',employeeIds)
    if(links.error) throw links.error
    employeeServices=links.data||[]
  }
  return {
    bookings:rows[0],services:rows[1],employees:rows[2],employeeServices,members:rows[3],invites:rows[4],
    finance:rows[5],budgets:rows[6],debts:rows[7],periods:rows[8],payroll:rows[9],tasks:rows[10],
    inventory:rows[11],movements:rows[12],settings:rows[13][0]||null
  }
}

export default function SYNCORE({user}:{user:any}){
  const [phase,setPhase]=useState<'checking'|'choosing'|'loading'|'workspace'|'empty'|'denied'|'unavailable'|'error'>('checking')
  const [businesses,setBusinesses]=useState<Business[]>([])
  const [activeBusiness,setActiveBusiness]=useState<Business|null>(null)
  const [data,setData]=useState<Workspace>(emptyWorkspace)
  const [activeModule,setActiveModule]=useState<ModuleId>('overview')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [inviteUrl,setInviteUrl]=useState('')
  const [inviteEmail,setInviteEmail]=useState('')
  const [inviteRole,setInviteRole]=useState('specialist')
  const [inviteEmployee,setInviteEmployee]=useState('')
  const [employeeName,setEmployeeName]=useState('')
  const [financeKind,setFinanceKind]=useState('income')
  const [financeCategory,setFinanceCategory]=useState('Продажи')
  const [financeAmount,setFinanceAmount]=useState('')
  const [financeDate,setFinanceDate]=useState(new Date().toISOString().slice(0,10))
  const [financeDescription,setFinanceDescription]=useState('')
  const [debtDirection,setDebtDirection]=useState('receivable')
  const [debtName,setDebtName]=useState('')
  const [debtAmount,setDebtAmount]=useState('')
  const [debtDue,setDebtDue]=useState('')
  const [budgetKind,setBudgetKind]=useState('expense')
  const [budgetCategory,setBudgetCategory]=useState('Аренда')
  const [budgetAmount,setBudgetAmount]=useState('')
  const [budgetStart,setBudgetStart]=useState(new Date().toISOString().slice(0,8)+'01')
  const [budgetEnd,setBudgetEnd]=useState(new Date().toISOString().slice(0,10))
  const [budgetNote,setBudgetNote]=useState('')
  const [taskTitle,setTaskTitle]=useState('')
  const [taskDescription,setTaskDescription]=useState('')
  const [taskPriority,setTaskPriority]=useState('normal')
  const [taskEmployee,setTaskEmployee]=useState('')
  const [taskDue,setTaskDue]=useState('')
  const [itemName,setItemName]=useState('')
  const [itemUnit,setItemUnit]=useState('шт.')
  const [itemQuantity,setItemQuantity]=useState('0')
  const [itemMin,setItemMin]=useState('0')
  const [itemCost,setItemCost]=useState('0')
  const [movementItem,setMovementItem]=useState('')
  const [movementKind,setMovementKind]=useState('receipt')
  const [movementQty,setMovementQty]=useState('')
  const [movementCost,setMovementCost]=useState('')
  const [periodTitle,setPeriodTitle]=useState('Расчёт зарплаты')
  const [selectedPeriodId,setSelectedPeriodId]=useState('')
  const [periodStart,setPeriodStart]=useState(new Date().toISOString().slice(0,8)+'01')
  const [periodEnd,setPeriodEnd]=useState(new Date().toISOString().slice(0,10))
  const [payEmployee,setPayEmployee]=useState('')
  const [payBase,setPayBase]=useState('0')
  const [payCommission,setPayCommission]=useState('0')
  const [payBonus,setPayBonus]=useState('0')
  const [payDeduction,setPayDeduction]=useState('0')
  const [scheduleEmployee,setScheduleEmployee]=useState('')
  const [scheduleDay,setScheduleDay]=useState('1')
  const [scheduleOpen,setScheduleOpen]=useState('09:00')
  const [scheduleClose,setScheduleClose]=useState('18:00')
  const [employeeOpen,setEmployeeOpen]=useState('')
  const [employeeClose,setEmployeeClose]=useState('')
  const [scheduleDays,setScheduleDays]=useState<number[]>([1,2,3,4,5,6])
  const [scheduleBreakStart,setScheduleBreakStart]=useState('')
  const [scheduleBreakEnd,setScheduleBreakEnd]=useState('')
  const [shiftRangeStart,setShiftRangeStart]=useState('')
  const [shiftRangeEnd,setShiftRangeEnd]=useState('')
  const [shiftRows,setShiftRows]=useState<any[]>([])
  const [shiftBookings,setShiftBookings]=useState<any[]>([])
  const [shiftLoading,setShiftLoading]=useState(false)
  const [shiftError,setShiftError]=useState('')
  const [selectedShiftDay,setSelectedShiftDay]=useState<{employee:any;date:string}|null>(null)
  const [currency,setCurrency]=useState('RUB')
  const [weekStart,setWeekStart]=useState('1')
  const [analyticsStart,setAnalyticsStart]=useState(new Date().toISOString().slice(0,8)+'01')
  const [analyticsEnd,setAnalyticsEnd]=useState(new Date().toISOString().slice(0,10))
  const [analyticsEmployee,setAnalyticsEmployee]=useState('')

  const tokenMatch=typeof window!=='undefined'?window.location.hash.match(/^#\/syncore\/invite\/([0-9a-f-]{20,})$/i):null
  const pendingInviteToken=tokenMatch?.[1]||(typeof window!=='undefined'?sessionStorage.getItem('synqr_syncore_invite_token'):null)
  const refresh=async(businessId?:string)=>{
    if(!activeBusiness && !businessId) return
    const id=businessId||activeBusiness!.id
    const fresh=await loadWorkspace(id)
    setData(fresh)
    if(fresh.settings){setCurrency(fresh.settings.currency||'RUB');setWeekStart(String(fresh.settings.week_starts_on??1))}
  }
  const openWorkspace=async(business:Business)=>{
    if(!sb){setPhase('unavailable');return}
    setPhase('loading');setMessage('')
    try{
      const {data:allowed,error}=await sb.rpc('syncore_has_permission',{p_business_id:business.id,p_permission:'business.view'})
      if(error) throw error
      if(!allowed){setPhase('denied');return}
      const fresh=await loadWorkspace(business.id)
      setActiveBusiness(business);setData(fresh);const currentMonth=monthRange(todayInZone(business.timezone||'Europe/Moscow'));setShiftRangeStart(currentMonth.start);setShiftRangeEnd(currentMonth.end);setAnalyticsStart(currentMonth.start);setAnalyticsEnd(todayInZone(business.timezone||'Europe/Moscow'));setAnalyticsEmployee('');setShiftRows([]);setShiftBookings([]);setShiftError('');setSelectedShiftDay(null);setScheduleOpen(business.open_time||'09:00');setScheduleClose(business.close_time||'18:00');setScheduleDays(business.days||[1,2,3,4,5,6]);setScheduleBreakStart(business.break_start||'');setScheduleBreakEnd(business.break_end||'');setActiveModule('overview');setPhase('workspace')
      if(fresh.settings){setCurrency(fresh.settings.currency||'RUB');setWeekStart(String(fresh.settings.week_starts_on??1))}
    }catch(e:any){setMessage(e?.message||'Не удалось загрузить данные бизнеса.');setPhase('error')}
  }

  useEffect(()=>{
    let alive=true
    const start=async()=>{
      if(!sb){if(alive)setPhase('unavailable');return}
      setPhase('checking');setMessage('')
      try{
        const {data:auth,error}=await sb.auth.getUser()
        if(error||!auth.user||auth.user.id!==user?.id){if(pendingInviteToken&&typeof window!=='undefined')sessionStorage.setItem('synqr_syncore_invite_token',pendingInviteToken);if(alive)setPhase('denied');return}
        if(pendingInviteToken){
          const accepted=await sb.rpc('syncore_accept_invite',{p_token:pendingInviteToken})
          if(accepted.error) throw accepted.error
          sessionStorage.removeItem('synqr_syncore_invite_token')
          window.location.hash='#/syncore'
        }
        const list=await getOwnedAndMemberBusinesses(user.id)
        if(!alive)return
        setBusinesses(list)
        if(!list.length){setPhase('empty');return}
        if(list.length===1){await openWorkspace(list[0]);return}
        setPhase('choosing')
      }catch(e:any){if(alive){setMessage(e?.message||'Не удалось проверить доступ.');setPhase('error')}}
    }
    start()
    return()=>{alive=false}
  },[user?.id])

  const backToProfile=()=>{location.hash=user?.role==='BUSINESS'?'#/cab':'#/me'}
  const switchBusiness=()=>{setActiveBusiness(null);setData(emptyWorkspace);setShiftRows([]);setShiftBookings([]);setSelectedShiftDay(null);setInviteUrl('');setPhase('choosing')}
  const isOwner=!!activeBusiness&&activeBusiness.owner_id===user?.id
  const member=data.members.find((m:any)=>m.user_id===user?.id)
  const permissions:string[]=isOwner?['*']:(member?.permissions||[])
  const can=(permission:string)=>permissions.includes('*')||permissions.includes(permission)||(permission.endsWith('.view')&&permissions.includes(permission.replace('.view','.manage')))
  const visibleModules=modules.filter(m=>can(m.permission))
  const timezone=activeBusiness?.timezone||'Europe/Moscow'
  const shiftDates=useMemo(()=>{try{return shiftRangeStart&&shiftRangeEnd?listShiftDates(shiftRangeStart,shiftRangeEnd):[]}catch{return []}},[shiftRangeStart,shiftRangeEnd])
  useEffect(()=>{
    if(phase!=='workspace'||activeModule!=='shifts'||!activeBusiness||!shiftRangeStart||!shiftRangeEnd||!sb)return
    let alive=true
    const loadShiftData=async()=>{
      setShiftLoading(true);setShiftError('');setShiftRows([]);setShiftBookings([])
      try{
        const dates=listShiftDates(shiftRangeStart,shiftRangeEnd)
        if(!dates.length)throw new Error('Выберите период просмотра.')
        const startsAt=wallTimeToUtc(shiftRangeStart,'00:00',timezone).toISOString()
        const endsAt=wallTimeToUtc(addIsoDays(shiftRangeEnd,1),'00:00',timezone).toISOString()
        const daysQuery=sb.from('syncore_shift_days').select('id,business_id,employee_id,shift_date,status,updated_at,updated_by').eq('business_id',activeBusiness.id).gte('shift_date',shiftRangeStart).lte('shift_date',shiftRangeEnd).order('shift_date',{ascending:true})
        const bookingsQuery=sb.from('bookings').select('id,employee_id,starts_at,ends_at,status,svc_name,price_rub,client_name').eq('business_id',activeBusiness.id).in('status',['done','pending','confirmed']).gte('starts_at',startsAt).lt('starts_at',endsAt).order('starts_at',{ascending:true})
        const [days,bookings]=await Promise.all([fetchAllPages(daysQuery),fetchAllPages(bookingsQuery)])
        if(!alive)return
        setShiftRows(days);setShiftBookings(bookings)
      }catch(e:any){
        if(!alive)return
        const code=e?.code
        setShiftError(code==='42P01'||code==='PGRST205'
          ? 'Таблица графиков ещё не создана в Supabase. Для работы раздела нужно применить миграцию 20261203100000_syncore_shift_graphs.'
          : code==='42501'
            ? 'Нет прав на просмотр графиков этого бизнеса. Проверьте разрешение «Просмотр расписания».'
            : e?.message||'Не удалось загрузить график смен.')
      }finally{if(alive)setShiftLoading(false)}
    }
    loadShiftData()
    return()=>{alive=false}
  },[phase,activeModule,activeBusiness?.id,timezone,shiftRangeStart,shiftRangeEnd])
  const activeServices=data.services.filter((s:any)=>s.is_active)
  const activeEmployees=data.employees.filter((e:any)=>e.is_active)
  const totalIncome=data.finance.filter((x:any)=>x.kind==='income').reduce((a:number,x:any)=>a+Number(x.amount),0)
  const totalExpense=data.finance.filter((x:any)=>x.kind==='expense').reduce((a:number,x:any)=>a+Number(x.amount),0)
  const profit=totalIncome-totalExpense
  const completedBookings=data.bookings.filter((x:any)=>x.status==='done')
  const upcoming=data.bookings.filter((x:any)=>['pending','confirmed'].includes(x.status)&&new Date(x.starts_at)>=new Date()).sort((a:any,b:any)=>a.starts_at.localeCompare(b.starts_at)).slice(0,8)
  const lowStock=data.inventory.filter((x:any)=>Number(x.quantity)<=Number(x.min_quantity))
  const analyticsBookings=data.bookings.filter((b:any)=>{const d=fromUtcToBusinessTime(b.starts_at,timezone).date;return d>=analyticsStart&&d<=analyticsEnd&&(!analyticsEmployee||b.employee_id===analyticsEmployee)})
  const analyticsDone=analyticsBookings.filter((b:any)=>b.status==='done')
  const analyticsFinance=data.finance.filter((x:any)=>x.occurred_on>=analyticsStart&&x.occurred_on<=analyticsEnd)
  const analyticsIncome=analyticsFinance.filter((x:any)=>x.kind==='income').reduce((s:number,x:any)=>s+Number(x.amount||0),0)
  const analyticsExpense=analyticsFinance.filter((x:any)=>x.kind==='expense').reduce((s:number,x:any)=>s+Number(x.amount||0),0)
  const analyticsNormalized=analyticsDone.map((b:any)=>({date:fromUtcToBusinessTime(b.starts_at,timezone).date,serviceKey:b.service_id||b.svc_name||'service-unknown',service:b.svc_name||'Услуга',employeeKey:b.employee_id||'unassigned',employee:b.emp_name||'Без специалиста',amount:Number(b.price_rub||0)}))
  const serviceReport=aggregateBy(analyticsNormalized,'serviceKey','service')
  const employeeReport=aggregateBy(analyticsNormalized,'employeeKey','employee')
  const dailyReport=aggregateDays(analyticsNormalized)
  const statusReport=['pending','confirmed','done','rejected','cancelled','noshow'].map(status=>({status,count:analyticsBookings.filter((b:any)=>b.status===status).length}))
  const downloadCsv=(filename:string,rows:any[][])=>{
    const blob=new Blob(['\uFEFF',toCsv(rows)],{type:'text/csv;charset=utf-8'})
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)
  }
  const exportBookings=()=>downloadCsv('synqr-bookings-'+analyticsStart+'-'+analyticsEnd+'.csv',[
    ['Дата','Время','Клиент','Телефон','Услуга','Специалист','Статус','Стоимость, RUB'],
    ...analyticsBookings.map((b:any)=>{const local=fromUtcToBusinessTime(b.starts_at,timezone);return [local.date,local.time,b.client_name||'',b.client_phone||'',b.svc_name||'',b.emp_name||'',b.status,Number(b.price_rub||0)]})
  ])
  const exportFinance=()=>downloadCsv('synqr-finance-'+analyticsStart+'-'+analyticsEnd+'.csv',[
    ['Дата','Тип','Категория','Сумма, RUB','Комментарий'],
    ...analyticsFinance.map((x:any)=>[x.occurred_on,x.kind,x.category,Number(x.amount||0),x.description||''])
  ])
  const getShiftStatus=(employeeId:string,date:string)=>resolveShiftStatus(date,shiftRows,employeeId)
  const selectedShiftBookings=useMemo(()=>{
    if(!selectedShiftDay)return []
    return shiftBookings.filter((booking:any)=>booking.employee_id===selectedShiftDay.employee.id&&fromUtcToBusinessTime(booking.starts_at,timezone).date===selectedShiftDay.date)
  },[selectedShiftDay,shiftBookings,timezone])
  const selectedShiftStatus=selectedShiftDay?getShiftStatus(selectedShiftDay.employee.id,selectedShiftDay.date):null
  const saveShiftStatus=async(status:'paid'|'unpaid'|'absent')=>{
    if(!selectedShiftDay||!can('schedule.manage')||!sb)return
    setBusy(true);setMessage('')
    try{
      const {data:row,error}=await sb.from('syncore_shift_days').upsert({
        business_id:activeBusiness!.id,
        employee_id:selectedShiftDay.employee.id,
        shift_date:selectedShiftDay.date,
        status,
        updated_by:user.id
      },{onConflict:'business_id,employee_id,shift_date'}).select('id,business_id,employee_id,shift_date,status,updated_at,updated_by').single()
      if(error)throw error
      setShiftRows(prev=>[...prev.filter(x=>!(x.employee_id===row.employee_id&&x.shift_date===row.shift_date)),row])
      setMessage('Статус смены сохранён.')
    }catch(e:any){setMessage(e?.message||'Не удалось сохранить статус смены.')}
    finally{setBusy(false)}
  }
  const setCurrentShiftMonth=()=>{
    if(!activeBusiness)return
    const currentMonth=monthRange(todayInZone(timezone))
    setShiftRangeStart(currentMonth.start);setShiftRangeEnd(currentMonth.end)
  }
  const selectedShiftDone=selectedShiftBookings.filter((b:any)=>b.status==='done')
  const selectedShiftUpcoming=selectedShiftBookings.filter((b:any)=>b.status==='pending'||b.status==='confirmed')
  const selectedShiftTotal=selectedShiftDone.reduce((sum:number,b:any)=>sum+Number(b.price_rub||0),0)
  const selectedShiftEmployee=selectedShiftDay?.employee
  const selectedShiftDateLabel=selectedShiftDay?shiftDayParts(selectedShiftDay.date).long:''
  const selectedShiftStatusLabel=selectedShiftStatus==='paid'?'Оплачено':selectedShiftStatus==='unpaid'?'Не оплачено':selectedShiftStatus==='absent'?'Отсутствовал':'Не отмечено'
  const selectedShiftStatusSymbol=shiftStatusSymbol(selectedShiftStatus)||'—'
  const selectedPeriod=data.periods.find((p:any)=>p.id===selectedPeriodId)||data.periods[0]
  const selectedPeriodItems=data.payroll.filter((x:any)=>x.period_id===selectedPeriod?.id)
  const money=(v:any)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:currency||'RUB',maximumFractionDigits:0}).format(Number(v)||0)
  const notify=async(action:()=>Promise<any>,success:string)=>{
    setBusy(true);setMessage('')
    try{const result=await action();if(result?.error)throw result.error;await refresh();setMessage(success)}
    catch(e:any){setMessage(e?.message||'Операция не выполнена. Проверьте права доступа.')}
    finally{setBusy(false)}
  }
  const insert=async(table:string,row:any)=>notify(async()=>sb!.from(table).insert(row),'Изменения сохранены.')
  const remove=async(table:string,id:string)=>notify(async()=>sb!.from(table).delete().eq('id',id),'Запись удалена.')
  const update=async(table:string,id:string,patch:any)=>notify(async()=>sb!.from(table).update(patch).eq('id',id),'Изменения сохранены.')
  const addFinance=async(kind:string)=>{
    if(!financeAmount||Number(financeAmount)<=0)return setMessage('Укажите сумму больше нуля.')
    await insert('syncore_finance_entries',{business_id:activeBusiness!.id,kind,category:financeCategory,amount:Number(financeAmount),description:financeDescription||null,occurred_on:financeDate,created_by:user.id})
    setFinanceAmount('');setFinanceDescription('')
  }
  const addDebt=async()=>{
    if(!debtName.trim()||Number(debtAmount)<=0)return setMessage('Укажите контрагента и сумму.')
    await insert('syncore_debts',{business_id:activeBusiness!.id,direction:debtDirection,counterparty:debtName.trim(),amount:Number(debtAmount),due_date:debtDue||null,created_by:user.id})
    setDebtName('');setDebtAmount('');setDebtDue('')
  }
  const addBudget=async()=>{
    if(Number(budgetAmount)<=0||budgetEnd<budgetStart)return setMessage('Проверьте сумму и период бюджета.')
    await insert('syncore_budgets',{business_id:activeBusiness!.id,kind:budgetKind,category:budgetCategory,planned_amount:Number(budgetAmount),starts_on:budgetStart,ends_on:budgetEnd,note:budgetNote||null,created_by:user.id})
    setBudgetAmount('');setBudgetNote('')
  }
  const addEmployee=async()=>{
    if(employeeName.trim().length<2)return setMessage('Введите имя специалиста.')
    await insert('employees',{business_id:activeBusiness!.id,name:employeeName.trim(),is_active:true})
    setEmployeeName('')
  }
  const createInvite=async()=>{
    if(!inviteEmail.trim())return setMessage('Укажите email сотрудника.')
    if(inviteRole==='specialist'&&!inviteEmployee)return setMessage('Выберите карточку сотрудника, к которой будет привязан специалист.')
    setBusy(true);setMessage('')
    try{
      const {data:result,error}=await sb!.rpc('syncore_create_invite',{p_business_id:activeBusiness!.id,p_email:inviteEmail,p_role:inviteRole,p_employee_id:inviteEmployee||null,p_permissions:rolePermissions[inviteRole]||null})
      if(error)throw error
      const row=Array.isArray(result)?result[0]:result
      if(!row?.invite_token)throw new Error('Сервер не вернул ссылку приглашения.')
      const url=window.location.origin+'/#/syncore/invite/'+row.invite_token
      setInviteUrl(url);setInviteEmail('')
      await refresh()
      setMessage('Приглашение создано. Передайте ссылку сотруднику.')
    }catch(e:any){setMessage(e?.message||'Не удалось создать приглашение.')}
    finally{setBusy(false)}
  }
  const saveMemberPermissions=async(m:any,perms:string[])=>{
    if(!isOwner)return
    await notify(async()=>sb!.from('syncore_members').update({permissions:perms}).eq('business_id',activeBusiness!.id).eq('user_id',m.user_id),'Права доступа обновлены.')
  }
  const addTask=async()=>{
    if(!taskTitle.trim())return setMessage('Введите название задачи.')
    await insert('syncore_tasks',{business_id:activeBusiness!.id,title:taskTitle.trim(),description:taskDescription||null,priority:taskPriority,employee_id:taskEmployee||null,due_at:taskDue?new Date(taskDue).toISOString():null,created_by:user.id})
    setTaskTitle('');setTaskDescription('')
  }
  const addItem=async()=>{
    if(!itemName.trim())return setMessage('Введите название позиции.')
    await insert('syncore_inventory_items',{business_id:activeBusiness!.id,name:itemName.trim(),unit:itemUnit,quantity:Number(itemQuantity)||0,min_quantity:Number(itemMin)||0,unit_cost:Number(itemCost)||0,created_by:user.id})
    setItemName('')
  }
  const addMovement=async()=>{
    if(!movementItem||Number(movementQty)<=0)return setMessage('Выберите товар и укажите количество.')
    await insert('syncore_inventory_movements',{business_id:activeBusiness!.id,item_id:movementItem,kind:movementKind,quantity:Number(movementQty),unit_cost:Number(movementCost)||0,created_by:user.id})
    setMovementQty('')
  }
  const addPeriod=async()=>{
    if(!periodTitle.trim()||!periodStart||!periodEnd||periodEnd<periodStart)return setMessage('Проверьте название и даты периода.')
    await insert('syncore_payroll_periods',{business_id:activeBusiness!.id,title:periodTitle,starts_on:periodStart,ends_on:periodEnd,created_by:user.id})
  }
  const addPayrollItem=async()=>{
    if(!selectedPeriod||!payEmployee)return setMessage('Создайте период и выберите сотрудника.')
    const base=Number(payBase)||0,commission=Number(payCommission)||0,bonus=Number(payBonus)||0,deduction=Number(payDeduction)||0
    if(base+commission+bonus<deduction)return setMessage('Удержание не может превышать сумму начислений.')
    await insert('syncore_payroll_items',{business_id:activeBusiness!.id,period_id:selectedPeriod.id,employee_id:payEmployee,base_amount:base,commission_amount:commission,bonus_amount:bonus,deduction_amount:deduction,calculated_amount:base+commission+bonus-deduction})
  }
  const saveBusinessSchedule=async()=>{
    if(!scheduleDays.length)return setMessage('Выберите хотя бы один рабочий день.')
    setBusy(true);setMessage('')
    try{
      const {error}=await sb!.rpc('syncore_update_business_hours',{p_business_id:activeBusiness!.id,p_open_time:scheduleOpen,p_close_time:scheduleClose,p_days:scheduleDays,p_break_start:scheduleBreakStart||null,p_break_end:scheduleBreakEnd||null})
      if(error)throw error
      setActiveBusiness({...activeBusiness!,open_time:scheduleOpen,close_time:scheduleClose,days:scheduleDays,break_start:scheduleBreakStart||null,break_end:scheduleBreakEnd||null})
      await refresh(activeBusiness!.id);setMessage('График бизнеса обновлён.')
    }catch(e:any){setMessage(e?.message||'Не удалось сохранить график.')}
    finally{setBusy(false)}
  }
  const saveEmployeeSchedule=async()=>{
    if(!scheduleEmployee)return setMessage('Выберите специалиста.')
    setBusy(true);setMessage('')
    try{
      const {error}=await sb!.rpc('syncore_update_employee_hours',{p_business_id:activeBusiness!.id,p_employee_id:scheduleEmployee,p_open_time:employeeOpen||null,p_close_time:employeeClose||null})
      if(error)throw error
      await refresh(activeBusiness!.id);setMessage('График специалиста обновлён.')
    }catch(e:any){setMessage(e?.message||'Не удалось сохранить график специалиста.')}
    finally{setBusy(false)}
  }
  const saveSettings=async()=>{
    await notify(async()=>sb!.from('syncore_settings').upsert({business_id:activeBusiness!.id,currency,week_starts_on:Number(weekStart),updated_by:user.id}), 'Настройки сохранены.')
  }
  const switchModule=(id:ModuleId)=>{setActiveModule(id);setMessage('');setSelectedShiftDay(null)}

  return <div className="syn-core-page" data-theme={document.documentElement.dataset.synqrTheme||'dark'}>
    <div className={activeModule==='shifts'?'syn-core-inner syn-core-inner--wide':'syn-core-inner'}>
      <header className="syn-core-topbar">
        <a href={user?.role==='BUSINESS'?'#/cab':'#/me'} className="syn-core-back">← Профиль</a>
        <div className="syn-core-brand">SYN<span>CORE</span></div>
        {businesses.length>1&&phase==='workspace'&&<button className="syn-core-switch" onClick={switchBusiness}>Сменить бизнес</button>}
      </header>

      {(phase==='checking'||phase==='loading')&&<section className={cardClass+' text-center'}><div className="syn-core-eyebrow">SYNCORE SECURITY</div><h1 className="syn-core-title">{phase==='checking'?'Проверяем доступ':'Загружаем рабочее пространство'}</h1><p className="syn-core-muted mt-3 text-sm">Проверяем аккаунт, выбранный бизнес и серверные разрешения.</p></section>}
      {phase==='choosing'&&<section className={cardClass+' space-y-4'}><div><div className="syn-core-eyebrow">BUSINESS SELECTION</div><h1 className="syn-core-title">Какой бизнес открыть?</h1><p className="syn-core-muted mt-2 text-sm">Выберите компанию. Доступ проверяется сервером перед загрузкой.</p></div>{businesses.map(b=><button key={b.id} className="syn-core-business" onClick={()=>openWorkspace(b)}><span className="syn-core-business-avatar">{b.image_url?<img src={b.image_url} alt=""/>:b.name.slice(0,1).toUpperCase()}</span><span className="min-w-0 flex-1 text-left"><strong className="block truncate">{b.name}</strong><small className="syn-core-muted">{b.city||'Город не указан'} · {b.status==='approved'?'Опубликован':b.status==='pending'?'На проверке':'Черновик'}</small></span><span className="text-xl text-[#12B8A6]">›</span></button>)}</section>}

      {phase==='workspace'&&activeBusiness&&<div className="space-y-5">
        <section className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="syn-core-eyebrow">SYNQR BUSINESS SYSTEM</div><h1 className="syn-core-title">Рабочее пространство</h1><p className="syn-core-muted mt-2 text-sm">Единый центр управления бизнесом.</p></div><span className="syn-core-status">{isOwner?'Владелец':roleNames[member?.role]||'Участник'}</span></div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-panel2)] p-3"><span className="syn-core-business-avatar">{activeBusiness.image_url?<img src={activeBusiness.image_url} alt=""/>:activeBusiness.name.slice(0,1).toUpperCase()}</span><div className="min-w-0 flex-1"><strong className="block truncate">{activeBusiness.name}</strong><small className="syn-core-muted">{activeBusiness.city||'Город не указан'} · {timezone}</small></div><button className={secondaryClass} onClick={()=>refresh()}>Обновить</button></div>
        </section>

        <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2" aria-label="Модули SYNCORE">
          {visibleModules.map(m=><button key={m.id} type="button" aria-pressed={activeModule===m.id} onClick={()=>switchModule(m.id)} className={'rounded-2xl border p-3 text-left transition '+(activeModule===m.id?'border-[#155EEF] bg-[#155EEF] text-white shadow-lg shadow-blue-950/20':'border-[var(--sc-border)] bg-[var(--sc-panel)] text-[var(--sc-text)]')}><span className={'block text-[9px] font-black tracking-[.15em] '+(activeModule===m.id?'text-blue-100':'text-[#12B8A6]')}>{m.code}</span><strong className="mt-1 block text-sm">{m.title}</strong><small className={'mt-1 block text-[10px] '+(activeModule===m.id?'text-blue-100':'syn-core-muted')}>{m.desc}</small></button>)}
        </nav>

        {activeModule==='overview'&&<section className="space-y-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <Stat label="Всего записей" value={data.bookings.length} note="Последние 500 записей"/>
            <Stat label="Ожидают ответа" value={data.bookings.filter((b:any)=>b.status==='pending').length} note="Требуют внимания"/>
            <Stat label="Доходы учёта" value={money(totalIncome)} note="Внесённые операции"/>
            <Stat label="Прибыль учёта" value={money(profit)} note="Доходы минус расходы"/>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <article className={cardClass}><div className="syn-core-eyebrow">UPCOMING</div><h3 className="mt-1 text-lg font-extrabold">Ближайшие записи</h3>{upcoming.length?upcoming.map((b:any)=><div key={b.id} className="mt-3 rounded-xl bg-[var(--sc-panel2)] p-3"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{dateLabel(b.starts_at,timezone)} · {timeLabel(b.starts_at,timezone)}</strong><span className="text-xs text-[#12B8A6]">{b.status==='pending'?'Ожидает':b.status==='confirmed'?'Подтверждена':b.status}</span></div><p className="mt-1 text-sm">{b.svc_name||'Услуга'} · {b.client_name||'Клиент'}</p></div>):<Empty>Ближайших записей нет.</Empty>}</article>
            <article className={cardClass}><div className="syn-core-eyebrow">ATTENTION</div><h3 className="mt-1 text-lg font-extrabold">Что требует внимания</h3><div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-[var(--sc-panel2)] p-3"><strong className="text-2xl text-[#12B8A6]">{data.tasks.filter((t:any)=>t.status!=='done'&&t.status!=='cancelled').length}</strong><p className="text-xs syn-core-muted">Открытых задач</p></div><div className="rounded-xl bg-[var(--sc-panel2)] p-3"><strong className="text-2xl text-[#12B8A6]">{lowStock.length}</strong><p className="text-xs syn-core-muted">Низкий остаток</p></div><div className="rounded-xl bg-[var(--sc-panel2)] p-3"><strong className="text-2xl text-[#12B8A6]">{activeEmployees.length}</strong><p className="text-xs syn-core-muted">Активных сотрудников</p></div><div className="rounded-xl bg-[var(--sc-panel2)] p-3"><strong className="text-2xl text-[#12B8A6]">{activeServices.length}</strong><p className="text-xs syn-core-muted">Активных услуг</p></div></div></article>
          </div>
          <p className="syn-core-muted text-xs">Финансовые показатели отражают только операции, внесённые в SYNCORE. Они не являются банковской выпиской и не включают автоматически все записи.</p>
        </section>}

        {activeModule==='team'&&<section className="space-y-4">
          <SectionTitle code="TEAM MANAGEMENT" title="Команда" desc="Сотрудники SYNQR, аккаунты и гибкие разрешения."/>
          <div className="grid sm:grid-cols-2 gap-3">
            <article className={cardClass}><h3 className="font-extrabold">Создать карточку сотрудника</h3><p className="mt-1 text-xs syn-core-muted">Карточка команды создаётся отдельно от аккаунта SYNQR. Затем можно пригласить существующего пользователя и привязать его к этой карточке.</p><div className="mt-3 space-y-2"><Field label="Имя сотрудника" value={employeeName} onChange={setEmployeeName} placeholder="Например, Анна"/><button disabled={busy||!can('team.manage')} className={primaryClass+' w-full'} onClick={addEmployee}>Добавить сотрудника</button></div></article>
            <article className={cardClass}><h3 className="font-extrabold">Привязать аккаунт к бизнесу</h3><p className="mt-1 text-xs syn-core-muted">Человек регистрируется как обычный пользователь. Статус специалиста появляется после принятия приглашения и привязки к выбранной карточке сотрудника.</p><div className="mt-3 space-y-2"><Field label="Email аккаунта SYNQR" value={inviteEmail} onChange={setInviteEmail} type="email" placeholder="name@example.com"/><SelectField label="Роль" value={inviteRole} onChange={setInviteRole} options={Object.keys(roleNames).map(k=>({value:k,label:roleNames[k]}))}/><SelectField label="Карточка сотрудника в этом бизнесе" value={inviteEmployee} onChange={setInviteEmployee} options={[{value:'',label:'Не связывать'},...data.employees.filter((e:any)=>inviteRole==='specialist'?e.is_active:true).map((e:any)=>({value:e.id,label:e.name}))]}/>{inviteRole==='specialist'&&!inviteEmployee&&<p className="text-xs text-amber-500">Для роли специалиста обязательно выбери карточку сотрудника.</p>}<button disabled={busy||!isOwner||(inviteRole==='specialist'&&!inviteEmployee)} className={primaryClass+' w-full'} onClick={createInvite}>Создать приглашение</button>{inviteUrl&&<div className="rounded-xl bg-[var(--sc-panel2)] p-3"><p className="text-xs syn-core-muted">Ссылка действует 7 дней и принимает приглашённый email.</p><p className="mt-2 break-all text-xs">{inviteUrl}</p><button className={secondaryClass+' mt-2 w-full'} onClick={()=>navigator.clipboard?.writeText(inviteUrl)}>Копировать ссылку</button></div>}</div></article>
          </div>
          <article className={cardClass}><h3 className="font-extrabold">Специалисты</h3>{data.employees.length?data.employees.map((e:any)=><div key={e.id} className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[var(--sc-panel2)] p-3"><div className="syn-core-business-avatar">{e.photo?<img src={e.photo} alt=""/>:e.name.slice(0,1).toUpperCase()}</div><div className="min-w-0 flex-1"><strong>{e.name}</strong><p className="text-xs syn-core-muted">{e.is_active?'Активен':'Неактивен'} · {(data.employeeServices.filter((l:any)=>l.employee_id===e.id).map((l:any)=>data.services.find((s:any)=>s.id===l.service_id)?.name).filter(Boolean)).join(', ')||'Услуги не назначены'}</p></div><button disabled={!can('team.manage')} className={secondaryClass} onClick={()=>update('employees',e.id,{is_active:!e.is_active})}>{e.is_active?'Отключить':'Включить'}</button></div>):<Empty>Специалисты ещё не добавлены.</Empty>}</article>
          <article className={cardClass}><h3 className="font-extrabold">Аккаунты и права</h3><p className="mt-1 text-xs syn-core-muted">Права сотрудника действуют только в выбранном бизнесе. Владелец всегда сохраняет полный доступ.</p>{data.members.length?data.members.map((m:any)=><MemberPermissions key={m.user_id} member={m} owner={isOwner} onSave={saveMemberPermissions} onRemove={(target:any)=>notify(async()=>sb!.from('syncore_members').delete().eq('business_id',activeBusiness!.id).eq('user_id',target.user_id),'Доступ сотрудника удалён.')}/>):<Empty>Пока нет приглашённых аккаунтов.</Empty>}</article>
          <article className={cardClass}><h3 className="font-extrabold">Ожидающие приглашения</h3>{data.invites.filter((i:any)=>!i.accepted_at).length?data.invites.filter((i:any)=>!i.accepted_at).map((i:any)=><div key={i.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--sc-panel2)] p-3"><div><strong className="text-sm">{i.email}</strong><p className="text-xs syn-core-muted">{roleNames[i.role]||i.role} · до {dateLabel(i.expires_at,timezone)}</p></div><button disabled={!isOwner} className={secondaryClass} onClick={()=>notify(async()=>sb!.rpc('syncore_revoke_invite',{p_invite_id:i.id}),'Приглашение отменено.')}>Отменить</button></div>):<Empty>Нет активных приглашений.</Empty>}</article>
        </section>}

        {activeModule==='schedule'&&<section className="space-y-4">
          <SectionTitle code="SCHEDULE" title="Расписание" desc={'Используется действующий график SYNQR. Часовой пояс: '+timezone+'. Изменения влияют на доступные интервалы записи.'}/>
          <article className={cardClass}><h3 className="font-extrabold">График бизнеса</h3><div className="mt-3"><span className="mb-2 block text-xs font-semibold syn-core-muted">Рабочие дни</span><div className="flex flex-wrap gap-2">{[{value:1,label:'Пн'},{value:2,label:'Вт'},{value:3,label:'Ср'},{value:4,label:'Чт'},{value:5,label:'Пт'},{value:6,label:'Сб'},{value:0,label:'Вс'}].map(d=><label key={d.value} className={'flex items-center gap-2 rounded-xl border px-3 py-2 text-sm '+(scheduleDays.includes(d.value)?'border-[#155EEF] bg-[#155EEF]/15':'border-[var(--sc-border)]')}><input type="checkbox" checked={scheduleDays.includes(d.value)} onChange={()=>setScheduleDays(prev=>prev.includes(d.value)?prev.filter(x=>x!==d.value):[...prev,d.value])}/>{d.label}</label>)}</div></div><div className="mt-3 grid sm:grid-cols-2 gap-3"><Field label="Открытие" value={scheduleOpen} onChange={setScheduleOpen} type="time"/><Field label="Закрытие" value={scheduleClose} onChange={setScheduleClose} type="time"/><Field label="Начало перерыва" value={scheduleBreakStart} onChange={setScheduleBreakStart} type="time"/><Field label="Конец перерыва" value={scheduleBreakEnd} onChange={setScheduleBreakEnd} type="time"/></div><button disabled={busy||!can('schedule.manage')} className={primaryClass+' mt-3'} onClick={saveBusinessSchedule}>Сохранить график бизнеса</button></article>
          <article className={cardClass}><h3 className="font-extrabold">Индивидуальный график</h3><div className="mt-3"><SelectField label="Специалист" value={scheduleEmployee} onChange={(v:string)=>{setScheduleEmployee(v);const e=data.employees.find((x:any)=>x.id===v);setEmployeeOpen(e?.open_time||'');setEmployeeClose(e?.close_time||'')}} options={[{value:'',label:'Выберите специалиста'},...data.employees.map((e:any)=>({value:e.id,label:e.name}))]}/></div>{scheduleEmployee&&<><p className="mt-2 text-xs syn-core-muted">Оставьте оба поля пустыми, чтобы специалист использовал общий график бизнеса.</p><div className="mt-3 grid sm:grid-cols-2 gap-3"><Field label="Начало работы" value={employeeOpen} onChange={setEmployeeOpen} type="time"/><Field label="Окончание работы" value={employeeClose} onChange={setEmployeeClose} type="time"/></div><button disabled={busy||!can('schedule.manage')} className={primaryClass+' mt-3'} onClick={saveEmployeeSchedule}>Сохранить график специалиста</button></>}</article>
          <article className={cardClass}><h3 className="font-extrabold">Текущий график команды</h3>{data.employees.length?data.employees.map((e:any)=><div key={e.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--sc-panel2)] p-3"><div><strong>{e.name}</strong><p className="text-xs syn-core-muted">{e.is_active?'Активен':'Неактивен'} · {e.open_time&&e.close_time?'Индивидуальный график':'Общий график бизнеса'}</p></div><strong className="text-sm">{e.open_time||activeBusiness.open_time||'09:00'}–{e.close_time||activeBusiness.close_time||'18:00'}</strong></div>):<Empty>Специалисты ещё не добавлены.</Empty>}</article>
          <p className="syn-core-muted text-xs">Расписание сохраняется в исходных полях businesses и employees, которые уже использует система онлайн-записи. Сервер не позволит сохранить график, конфликтующий с будущими pending/confirmed записями.</p>
        </section>}

        {activeModule==='shifts'&&<section className="space-y-4">
          <SectionTitle code="SHIFT GRAPHS" title="Графики" desc={'Таблица смен сотрудников за выбранный период. Часовой пояс бизнеса: '+timezone+'.'} action={<button type="button" className={secondaryClass} onClick={setCurrentShiftMonth}>Текущий месяц</button>}/>
          <article className={cardClass}>
            <div className="grid sm:grid-cols-2 gap-3">
              <DateTimeField label="Начало периода" type="date" value={shiftRangeStart} allowYear onChange={(e:any)=>{setSelectedShiftDay(null);setShiftRangeStart(e.target.value)}}/>
              <DateTimeField label="Конец периода" type="date" value={shiftRangeEnd} allowYear onChange={(e:any)=>{setSelectedShiftDay(null);setShiftRangeEnd(e.target.value)}}/>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs syn-core-muted">
              <span>{shiftDates.length?shiftDates.length+' дней в выбранном периоде':'Проверьте выбранный период'}</span>
              <span>Данные обновляются из Supabase</span>
            </div>
          </article>
          {shiftError&&<ErrorText>{shiftError}</ErrorText>}
          {shiftLoading&&<Empty>Загружаем график смен и записи за выбранный период…</Empty>}
          {!shiftLoading&&!shiftError&&<article className={cardClass+' !p-0 overflow-hidden'}>
            {activeEmployees.length?<>
              <div className="syn-core-shift-scroll">
                <table className="syn-core-shift-table">
                  <thead><tr>
                    <th className="employee-col">Сотрудник</th>
                    {shiftDates.map(date=>{const parts=shiftDayParts(date);return <th key={date}><span>{parts.weekday}</span><strong>{parts.day}</strong><small>{parts.month}</small></th>})}
                  </tr></thead>
                  <tbody>{activeEmployees.map((employee:any)=><tr key={employee.id}>
                    <th scope="row" className="employee-col"><div className="syn-core-shift-employee-wrap"><span className="syn-core-shift-employee">{employee.photo?<img src={employee.photo} alt=""/>:employee.name.slice(0,1).toUpperCase()}</span><span className="min-w-0"><strong className="block truncate">{employee.name}</strong><small className="syn-core-muted">{employee.open_time&&employee.close_time?employee.open_time+'–'+employee.close_time:'Общий график'}</small></span></div></th>
                    {shiftDates.map(date=>{const status=getShiftStatus(employee.id,date);const symbol=shiftStatusSymbol(status);return <td key={date}><button type="button" className={'syn-core-shift-cell '+(status?'is-'+status:'is-empty')} aria-label={employee.name+', '+shiftDayParts(date).long+': '+(status==='paid'?'оплачено':status==='unpaid'?'не оплачено':status==='absent'?'отсутствовал':'не отмечено')} onClick={()=>setSelectedShiftDay({employee,date})}><span>{symbol||'·'}</span></button></td>})}
                  </tr>)}</tbody>
                </table>
              </div>
              <div className="syn-core-shift-legend">
                <span><b className="is-unpaid">−</b> Не оплачено</span>
                <span><b className="is-paid">+</b> Оплачено</span>
                <span><b className="is-absent">Н</b> Отсутствовал</span>
              </div>
            </>:<div className="p-5"><Empty>В этом бизнесе пока нет активных сотрудников.</Empty></div>}
          </article>}
          <p className="syn-core-muted text-xs">Каждый день отмечается отдельно для каждого сотрудника владельцем или администратором: «+» — выплачено, «−» — не выплачено, «Н» — отсутствовал. Пустая ячейка означает, что статус ещё не установлен. Отметки не выполняют денежный перевод.</p>
          {selectedShiftDay&&<div className="syn-core-shift-overlay" onClick={()=>setSelectedShiftDay(null)}>
            <section className="syn-core-shift-modal" role="dialog" aria-modal="true" aria-labelledby="syn-core-shift-title" onClick={e=>e.stopPropagation()}>
              <header className="syn-core-shift-modal-header"><div><small>SYNQR · SHIFT DETAILS</small><h2 id="syn-core-shift-title">{selectedShiftEmployee?.name} · {selectedShiftDateLabel}</h2></div><button type="button" aria-label="Закрыть" onClick={()=>setSelectedShiftDay(null)}>×</button></header>
              <div className="syn-core-shift-status-panel">
                <div><span className="syn-core-muted text-xs">Статус смены</span><strong className={'syn-core-shift-status is-'+(selectedShiftStatus||'empty')}>{selectedShiftStatusSymbol} {selectedShiftStatusLabel}</strong></div>
                {can('schedule.manage')?<div className="syn-core-shift-actions">
                  <button type="button" disabled={busy} className="is-unpaid" onClick={()=>saveShiftStatus('unpaid')}>− Не оплачено</button>
                  <button type="button" disabled={busy} className="is-paid" onClick={()=>saveShiftStatus('paid')}>+ Оплачено</button>
                  <button type="button" disabled={busy} className="is-absent" onClick={()=>saveShiftStatus('absent')}>Н Отсутствовал</button>
                </div>:<p className="syn-core-muted text-xs">Изменять отметки может владелец или администратор с правом управления расписанием.</p>}
              </div>
              <div className="syn-core-shift-detail-section">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3>Выполненные услуги</h3><strong className="text-[#12B8A6]">{rub(selectedShiftTotal)}</strong></div>
                {selectedShiftDone.length?selectedShiftDone.map((booking:any)=><div key={booking.id} className="syn-core-shift-booking"><div><strong>{booking.svc_name||'Услуга'}</strong><small>{timeLabel(booking.starts_at,timezone)}–{timeLabel(booking.ends_at,timezone)} · {booking.client_name||'Клиент'}</small></div><b>{rub(booking.price_rub)}</b></div>):<Empty>В этот день нет завершённых услуг сотрудника.</Empty>}
              </div>
              <div className="syn-core-shift-detail-section">
                <h3>Предстоящие записи</h3>
                {selectedShiftUpcoming.length?selectedShiftUpcoming.map((booking:any)=><div key={booking.id} className="syn-core-shift-booking"><div><strong>{booking.svc_name||'Услуга'}</strong><small>{timeLabel(booking.starts_at,timezone)}–{timeLabel(booking.ends_at,timezone)} · {booking.client_name||'Клиент'}</small></div><b>{rub(booking.price_rub)}</b></div>):<Empty>Предстоящих записей на этот день нет.</Empty>}
              </div>
            </section>
          </div>}
        </section>}

        {activeModule==='payroll'&&<section className="space-y-4">
          <SectionTitle code="PAYROLL" title="Расчёт зарплат" desc="Управленческий калькулятор начислений. Денежные выплаты не выполняются."/>
          <article className={cardClass}><h3 className="font-extrabold">Период начисления</h3><div className="mt-3 grid sm:grid-cols-3 gap-3"><Field label="Название" value={periodTitle} onChange={setPeriodTitle}/><Field label="Начало" value={periodStart} onChange={setPeriodStart} type="date"/><Field label="Окончание" value={periodEnd} onChange={setPeriodEnd} type="date"/></div><button disabled={busy||!can('payroll.manage')} className={primaryClass+' mt-3'} onClick={addPeriod}>Создать период</button></article>
          <article className={cardClass}><h3 className="font-extrabold">Начисление сотруднику</h3><div className="mt-3 grid sm:grid-cols-2 gap-3"><SelectField label="Период" value={selectedPeriod?.id||''} onChange={(v:string)=>{setSelectedPeriodId(v);const p=data.periods.find((x:any)=>x.id===v);if(p)setPeriodTitle(p.title)}} options={data.periods.map((p:any)=>({value:p.id,label:p.title+' · '+p.starts_on+' — '+p.ends_on}))}/><SelectField label="Сотрудник" value={payEmployee} onChange={setPayEmployee} options={[{value:'',label:'Выберите сотрудника'},...data.employees.map((e:any)=>({value:e.id,label:e.name}))]}/><Field label="Базовая часть, ₽" value={payBase} onChange={setPayBase} type="number" min="0"/><Field label="Комиссия, ₽" value={payCommission} onChange={setPayCommission} type="number" min="0"/><Field label="Премия, ₽" value={payBonus} onChange={setPayBonus} type="number" min="0"/><Field label="Удержание, ₽" value={payDeduction} onChange={setPayDeduction} type="number" min="0"/></div><div className="mt-3 rounded-xl bg-[var(--sc-panel2)] p-3"><span className="syn-core-muted text-xs">Итого к начислению</span><strong className="mt-1 block text-2xl text-[#12B8A6]">{money((Number(payBase)||0)+(Number(payCommission)||0)+(Number(payBonus)||0)-(Number(payDeduction)||0))}</strong></div><button disabled={busy||!can('payroll.manage')||!selectedPeriod} className={primaryClass+' mt-3'} onClick={addPayrollItem}>Добавить начисление</button></article>
          <article className={cardClass}><h3 className="font-extrabold">Периоды и начисления</h3>{data.periods.length?data.periods.map((p:any)=><div key={p.id} className="mt-3 rounded-xl bg-[var(--sc-panel2)] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><strong>{p.title}</strong><p className="text-xs syn-core-muted">{p.starts_on} — {p.ends_on} · {p.status}</p></div><strong className="text-[#12B8A6]">{money(data.payroll.filter((x:any)=>x.period_id===p.id).reduce((a:number,x:any)=>a+Number(x.calculated_amount),0))}</strong></div>{data.payroll.filter((x:any)=>x.period_id===p.id).map((x:any)=><div key={x.id} className="mt-2 flex justify-between border-t border-[var(--sc-border)] pt-2 text-sm"><span>{data.employees.find((e:any)=>e.id===x.employee_id)?.name||'Сотрудник'}</span><span>{money(x.calculated_amount)}</span></div>)}</div>):<Empty>Создайте первый расчётный период.</Empty>}</article>
          <p className="syn-core-muted text-xs">Начисления — внутренний управленческий расчёт. Они не отправляются сотрудникам и не являются налоговым или банковским расчётом.</p>
        </section>}

        {activeModule==='expenses'&&<section className="space-y-4">
          <SectionTitle code="EXPENSES" title="Расходы" desc="Фиксируйте затраты и отслеживайте категории."/>
          <FinanceForm kind="expense" category={financeCategory} setCategory={setFinanceCategory} amount={financeAmount} setAmount={setFinanceAmount} date={financeDate} setDate={setFinanceDate} description={financeDescription} setDescription={setFinanceDescription} onAdd={()=>addFinance('expense')} busy={busy} canEdit={can('finance.manage')}/>
          <FinanceList rows={data.finance.filter((x:any)=>x.kind==='expense')} money={money} timezone={timezone} onDelete={(id:string)=>remove('syncore_finance_entries',id)} canEdit={can('finance.manage')}/>
        </section>}

        {activeModule==='finance'&&<section className="space-y-4">
          <SectionTitle code="FINANCE" title="Финансы" desc="Движение денег, обязательства и управленческий результат."/>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3"><Stat label="Доходы" value={money(totalIncome)} note="Внесённые операции"/><Stat label="Расходы" value={money(totalExpense)} note="Внесённые операции"/><Stat label="Результат" value={money(profit)} note="Доходы минус расходы"/><Stat label="Долги открыты" value={data.debts.filter((d:any)=>!['paid','cancelled'].includes(d.status)).length} note="К оплате или получению"/></div>
          <article className={cardClass}><h3 className="font-extrabold">Добавить операцию</h3><div className="mt-3 flex gap-2"><button className={financeKind==='income'?primaryClass:secondaryClass} onClick={()=>setFinanceKind('income')}>Доход</button><button className={financeKind==='expense'?primaryClass:secondaryClass} onClick={()=>setFinanceKind('expense')}>Расход</button></div><FinanceForm kind={financeKind} category={financeCategory} setCategory={setFinanceCategory} amount={financeAmount} setAmount={setFinanceAmount} date={financeDate} setDate={setFinanceDate} description={financeDescription} setDescription={setFinanceDescription} onAdd={()=>addFinance(financeKind)} busy={busy} canEdit={can('finance.manage')}/></article>
          <FinanceList rows={data.finance} money={money} timezone={timezone} onDelete={(id:string)=>remove('syncore_finance_entries',id)} canEdit={can('finance.manage')}/>
          <article className={cardClass}><h3 className="font-extrabold">Планирование бюджета</h3><div className="mt-3 grid sm:grid-cols-2 gap-3"><SelectField label="Тип бюджета" value={budgetKind} onChange={setBudgetKind} options={[{value:'expense',label:'План расходов'},{value:'income',label:'План доходов'}]}/><SelectField label="Категория" value={budgetCategory} onChange={setBudgetCategory} options={['Продажи','Услуги','Материалы','Аренда','Зарплата','Реклама','Налоги','Коммунальные','Оборудование','Прочее'].map(x=>({value:x,label:x}))}/><Field label="Плановая сумма, ₽" value={budgetAmount} onChange={setBudgetAmount} type="number" min="0.01" step="0.01"/><Field label="Комментарий" value={budgetNote} onChange={setBudgetNote}/><Field label="Начало периода" value={budgetStart} onChange={setBudgetStart} type="date"/><Field label="Конец периода" value={budgetEnd} onChange={setBudgetEnd} type="date"/></div><button disabled={busy||!can('finance.manage')} className={primaryClass+' mt-3'} onClick={addBudget}>Сохранить бюджет</button>{data.budgets.length?data.budgets.map((b:any)=>{const actual=data.finance.filter((x:any)=>x.kind===b.kind&&x.category===b.category&&x.occurred_on>=b.starts_on&&x.occurred_on<=b.ends_on).reduce((a:number,x:any)=>a+Number(x.amount),0);const ratio=actual/Number(b.planned_amount);return <div key={b.id} className="mt-3 rounded-xl bg-[var(--sc-panel2)] p-3"><div className="flex flex-wrap justify-between gap-2"><div><strong>{b.kind==='income'?'Доход':'Расход'} · {b.category}</strong><p className="text-xs syn-core-muted">{b.starts_on} — {b.ends_on}</p></div><button disabled={!can('finance.manage')} className={secondaryClass} onClick={()=>remove('syncore_budgets',b.id)}>Удалить</button></div><div className="mt-2 flex justify-between text-sm"><span>Факт: {money(actual)}</span><strong>План: {money(b.planned_amount)}</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--sc-panel)]"><div className={'h-full rounded-full '+(ratio>1?'bg-amber-500':'bg-[#12B8A6]')} style={{width:Math.min(100,ratio*100)+'%'}}/></div><p className="mt-1 text-xs syn-core-muted">{Math.round(ratio*100)}% от плана {ratio>1?'· превышение':''}</p></div>}):<Empty>Бюджеты ещё не заданы.</Empty>}</article>
          <article className={cardClass}><h3 className="font-extrabold">Долги и обязательства</h3><div className="mt-3 grid sm:grid-cols-2 gap-3"><SelectField label="Направление" value={debtDirection} onChange={setDebtDirection} options={[{value:'receivable',label:'Нам должны'},{value:'payable',label:'Мы должны'}]}/><Field label="Контрагент" value={debtName} onChange={setDebtName}/><Field label="Сумма, ₽" value={debtAmount} onChange={setDebtAmount} type="number" min="1"/><Field label="Срок" value={debtDue} onChange={setDebtDue} type="date"/></div><button disabled={busy||!can('finance.manage')} className={primaryClass+' mt-3'} onClick={addDebt}>Добавить долг</button>{data.debts.length?data.debts.map((d:any)=><div key={d.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--sc-panel2)] p-3"><div><strong>{d.counterparty}</strong><p className="text-xs syn-core-muted">{d.direction==='receivable'?'Нам должны':'Мы должны'} · {d.due_date||'Без срока'} · {d.status}</p><p className="text-sm">{money(d.paid_amount)} из {money(d.amount)}</p></div><div className="flex gap-2"><button disabled={!can('finance.manage')} className={secondaryClass} onClick={()=>update('syncore_debts',d.id,{paid_amount:Number(d.amount),status:'paid'})}>Погашен</button><button disabled={!can('finance.manage')} className={secondaryClass} onClick={()=>remove('syncore_debts',d.id)}>Удалить</button></div></div>):<Empty>Долги не зарегистрированы.</Empty>}</article>
        </section>}

        {activeModule==='inventory'&&<section className="space-y-4">
          <SectionTitle code="INVENTORY" title="Склад и материалы" desc="Учёт остатков, поступлений и расхода материалов."/>
          <article className={cardClass}><h3 className="font-extrabold">Новая позиция</h3><div className="mt-3 grid sm:grid-cols-2 gap-3"><Field label="Название" value={itemName} onChange={setItemName}/><Field label="Единица" value={itemUnit} onChange={setItemUnit}/><Field label="Стартовый остаток" value={itemQuantity} onChange={setItemQuantity} type="number" min="0" step="0.001"/><Field label="Минимальный остаток" value={itemMin} onChange={setItemMin} type="number" min="0" step="0.001"/><Field label="Себестоимость единицы, ₽" value={itemCost} onChange={setItemCost} type="number" min="0"/></div><button disabled={busy||!can('inventory.manage')} className={primaryClass+' mt-3'} onClick={addItem}>Добавить позицию</button></article>
          <article className={cardClass}><h3 className="font-extrabold">Движение товара</h3><div className="mt-3 grid sm:grid-cols-3 gap-3"><SelectField label="Позиция" value={movementItem} onChange={setMovementItem} options={[{value:'',label:'Выберите товар'},...data.inventory.filter((i:any)=>i.is_active).map((i:any)=>({value:i.id,label:i.name}))]}/><SelectField label="Тип" value={movementKind} onChange={setMovementKind} options={[{value:'receipt',label:'Поступление'},{value:'consumption',label:'Расход'}]}/><Field label="Количество" value={movementQty} onChange={setMovementQty} type="number" min="0.001" step="0.001"/><Field label="Цена за единицу, ₽" value={movementCost} onChange={setMovementCost} type="number" min="0"/></div><button disabled={busy||!can('inventory.manage')} className={primaryClass+' mt-3'} onClick={addMovement}>Записать движение</button></article>
          <article className={cardClass}><h3 className="font-extrabold">Остатки</h3>{data.inventory.length?data.inventory.map((i:any)=><div key={i.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--sc-panel2)] p-3"><div><strong>{i.name}</strong><p className="text-xs syn-core-muted">{i.is_active?'Активна':'Отключена'} · {i.unit_cost?money(i.unit_cost)+' / '+i.unit:''} · минимум {i.min_quantity} {i.unit}</p></div><div className="text-right"><strong className={Number(i.quantity)<=Number(i.min_quantity)?'text-amber-400':'text-[#12B8A6]'}>{i.quantity} {i.unit}</strong><p className="text-xs syn-core-muted">{Number(i.quantity)<=Number(i.min_quantity)?'Низкий остаток':'В наличии'}</p></div><button disabled={!can('inventory.manage')} className={secondaryClass} onClick={()=>update('syncore_inventory_items',i.id,{is_active:!i.is_active})}>{i.is_active?'Отключить':'Включить'}</button></div>):<Empty>Склад пока пуст. Добавьте первую позицию.</Empty>}</article>
          <article className={cardClass}><h3 className="font-extrabold">Последние движения</h3>{data.movements.slice(0,15).map((m:any)=><div key={m.id} className="mt-2 flex justify-between gap-2 text-sm"><span>{data.inventory.find((i:any)=>i.id===m.item_id)?.name||'Позиция'}</span><strong className={m.kind==='receipt'?'text-[#12B8A6]':'text-amber-400'}>{m.kind==='receipt'?'+':'−'}{m.quantity}</strong></div>)}{!data.movements.length&&<Empty>Движений пока нет.</Empty>}</article>
        </section>}

        {activeModule==='tasks'&&<section className="space-y-4">
          <SectionTitle code="TASKS" title="Задачи и процессы" desc="Назначайте поручения команде и отслеживайте выполнение."/>
          <article className={cardClass}><h3 className="font-extrabold">Новая задача</h3><div className="mt-3 grid sm:grid-cols-2 gap-3"><Field label="Название" value={taskTitle} onChange={setTaskTitle}/><SelectField label="Приоритет" value={taskPriority} onChange={setTaskPriority} options={[{value:'low',label:'Низкий'},{value:'normal',label:'Обычный'},{value:'high',label:'Высокий'}]}/><SelectField label="Специалист" value={taskEmployee} onChange={setTaskEmployee} options={[{value:'',label:'Не назначен'},...data.employees.map((e:any)=>({value:e.id,label:e.name}))]}/><Field label="Срок" value={taskDue} onChange={setTaskDue} type="datetime-local"/></div><label className="mt-3 block"><span className="mb-1.5 block text-xs font-semibold syn-core-muted">Описание</span><textarea className={inputClass} rows={3} value={taskDescription} onChange={e=>setTaskDescription(e.target.value)}/></label><button disabled={busy||!can('tasks.manage')} className={primaryClass+' mt-3'} onClick={addTask}>Создать задачу</button></article>
          <article className={cardClass}><h3 className="font-extrabold">Список задач</h3>{data.tasks.length?data.tasks.map((t:any)=><div key={t.id} className="mt-3 rounded-xl bg-[var(--sc-panel2)] p-3"><div className="flex flex-wrap justify-between gap-2"><strong>{t.title}</strong><span className="text-xs text-[#12B8A6]">{t.priority==='high'?'Высокий приоритет':t.priority==='low'?'Низкий приоритет':'Обычный приоритет'}</span></div>{t.description&&<p className="mt-1 text-xs syn-core-muted">{t.description}</p>}<div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xs syn-core-muted">{data.employees.find((e:any)=>e.id===t.employee_id)?.name||'Без исполнителя'} · {t.due_at?dateLabel(t.due_at,timezone):'Без срока'}</span><div className="flex gap-2"><SelectField label="" disabled={!can('tasks.manage')} value={t.status} onChange={(v:string)=>update('syncore_tasks',t.id,{status:v,completed_at:v==='done'?new Date().toISOString():null})} options={[{value:'todo',label:'К выполнению'},{value:'in_progress',label:'В работе'},{value:'done',label:'Готово'},{value:'cancelled',label:'Отменено'}]}/><button disabled={!can('tasks.manage')} className={secondaryClass} onClick={()=>remove('syncore_tasks',t.id)}>Удалить</button></div></div></div>):<Empty>Задач пока нет.</Empty>}</article>
        </section>}

        {activeModule==='analytics'&&<section className="space-y-4">
          <SectionTitle code="ANALYTICS" title="Аналитика и отчёты" desc="Периодические отчёты по записям, услугам, специалистам и ручному финансовому учёту."/>
          <article className={cardClass}>
            <div className="grid sm:grid-cols-3 gap-3">
              <Field label="Начало периода" type="date" value={analyticsStart} onChange={setAnalyticsStart}/>
              <Field label="Конец периода" type="date" value={analyticsEnd} onChange={setAnalyticsEnd}/>
              <SelectField label="Специалист" value={analyticsEmployee} onChange={setAnalyticsEmployee} options={[{value:'',label:'Все специалисты'},...data.employees.map((e:any)=>({value:e.id,label:e.name}))]}/>
            </div>
            {analyticsEnd<analyticsStart&&<p className="mt-2 text-xs text-red-400">Конец периода не может быть раньше начала.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button disabled={analyticsEnd<analyticsStart} className={secondaryClass} onClick={exportBookings}>Экспорт записей CSV</button>
              <button disabled={analyticsEnd<analyticsStart} className={secondaryClass} onClick={exportFinance}>Экспорт финансов CSV</button>
            </div>
          </article>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <Stat label="Записей" value={analyticsBookings.length} note="Все статусы за период"/>
            <Stat label="Завершено" value={analyticsDone.length} note="Фактически завершённые записи"/>
            <Stat label="Стоимость услуг" value={money(analyticsDone.reduce((s:number,b:any)=>s+Number(b.price_rub||0),0))} note="По цене записи, не подтверждение оплаты"/>
            <Stat label="Финансовый результат" value={money(analyticsIncome-analyticsExpense)} note="По внесённым вручную операциям"/>
          </div>
          <div className="grid xl:grid-cols-2 gap-4">
            <article className={cardClass}>
              <h3 className="font-extrabold">Статусы записей</h3>
              {statusReport.map(({status,count}:any)=><div key={status} className="mt-3">
                <div className="flex justify-between text-sm"><span>{({pending:'Ожидают',confirmed:'Подтверждены',done:'Завершены',rejected:'Отклонены',cancelled:'Отменены',noshow:'Неявки'} as any)[status]}</span><strong>{count}</strong></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--sc-panel2)]"><div className="h-full rounded-full bg-[#155EEF]" style={{width:(analyticsBookings.length?count/analyticsBookings.length*100:0)+'%'}}/></div>
              </div>)}
            </article>
            <article className={cardClass}>
              <h3 className="font-extrabold">Динамика завершённых услуг</h3>
              {dailyReport.length?dailyReport.slice(-14).map((d:any)=><div key={d.date} className="mt-2 grid grid-cols-[76px_1fr_auto] items-center gap-2 text-xs"><span className="syn-core-muted">{d.date.slice(5)}</span><div className="h-2 overflow-hidden rounded-full bg-[var(--sc-panel2)]"><div className="h-full rounded-full bg-[#12B8A6]" style={{width:(Math.max(...dailyReport.map((x:any)=>x.count),1)?d.count/Math.max(...dailyReport.map((x:any)=>x.count),1)*100:0)+'%'}}/></div><b>{d.count} · {money(d.amount)}</b></div>):<Empty>Нет завершённых услуг за выбранный период.</Empty>}
            </article>
          </div>
          <div className="grid xl:grid-cols-2 gap-4">
            <article className={cardClass}>
              <h3 className="font-extrabold">Выручка по услугам</h3>
              {serviceReport.length?serviceReport.map((x:any)=><div key={x.label} className="mt-3 flex justify-between gap-3 border-b border-[var(--sc-border)] pb-2 text-sm"><span>{x.label}<small className="block syn-core-muted">{x.count} завершено</small></span><strong>{money(x.amount)}</strong></div>):<Empty>Нет завершённых услуг за период.</Empty>}
            </article>
            <article className={cardClass}>
              <h3 className="font-extrabold">Результаты по специалистам</h3>
              {employeeReport.length?employeeReport.map((x:any)=><div key={x.label} className="mt-3 flex justify-between gap-3 border-b border-[var(--sc-border)] pb-2 text-sm"><span>{x.label}<small className="block syn-core-muted">{x.count} завершено</small></span><strong>{money(x.amount)}</strong></div>):<Empty>Нет завершённых услуг за период.</Empty>}
            </article>
          </div>
          <article className={cardClass}>
            <h3 className="font-extrabold">Финансовый учёт за период</h3>
            <div className="grid grid-cols-3 gap-2 mt-3"><Stat label="Доходы" value={money(analyticsIncome)} note="Ручные операции бизнеса; без фильтра специалиста"/><Stat label="Расходы" value={money(analyticsExpense)} note="Ручные операции"/><Stat label="Разница" value={money(analyticsIncome-analyticsExpense)} note="Не банковский баланс"/></div>
          </article>
          <p className="syn-core-muted text-xs">Записи и финансовые операции загружаются постранично из доступных данных выбранного бизнеса. Стоимость завершённых услуг рассчитывается по цене записи и не означает, что клиент оплатил её. Доходы и расходы отражают только вручную внесённые операции. Выгрузки CSV формируются в браузере.</p>
        </section>}

        {activeModule==='loyalty'&&<SYNCORELoyalty business={activeBusiness} user={user} bookings={data.bookings} can={can}/>}

        {activeModule==='ai'&&<SYNCOREAI business={activeBusiness} bookings={data.bookings} services={data.services} employees={data.employees} finance={data.finance}/>}

        {activeModule==='settings'&&<section className="space-y-4">
          <SectionTitle code="SETTINGS" title="Настройки SYNCORE" desc="Региональные параметры и доступы к системе."/>
          <article className={cardClass}><h3 className="font-extrabold">Региональные настройки</h3><div className="mt-3 grid sm:grid-cols-2 gap-3"><SelectField label="Валюта управленческого учёта" value={currency} onChange={setCurrency} options={[{value:'RUB',label:'Российский рубль · RUB'}]}/><SelectField label="Первый день недели" value={weekStart} onChange={setWeekStart} options={dayNames.map((d,i)=>({value:String((i+1)%7),label:d}))}/></div><button disabled={busy||!can('settings.manage')} className={primaryClass+' mt-3'} onClick={saveSettings}>Сохранить настройки</button><p className="mt-2 text-xs syn-core-muted">Часовой пояс берётся из настроек бизнеса SYNQR и не дублируется.</p></article>
          <article className={cardClass}><h3 className="font-extrabold">Роли и права</h3><p className="mt-2 text-sm syn-core-muted">Владелец управляет доступами. Роли по умолчанию: управляющий, бухгалтер, администратор расписания и специалист. Индивидуальные разрешения можно настроить в разделе «Команда».</p><div className="mt-3 space-y-2">{Object.keys(rolePermissions).map(role=><div key={role} className="rounded-xl bg-[var(--sc-panel2)] p-3"><strong>{roleNames[role]}</strong><p className="mt-1 text-xs syn-core-muted">{rolePermissions[role].map(p=>p.split('.')[0]).filter((v,i,a)=>a.indexOf(v)===i).join(' · ')}</p></div>)}</div></article>
        </section>}
      </div>}

      {phase==='empty'&&<section className={cardClass+' text-center'}><div className="syn-core-eyebrow">SYNCORE ACCESS</div><h1 className="syn-core-title">Бизнес не найден</h1><p className="syn-core-muted mt-3 text-sm">Создайте бизнес в SYNQR или примите приглашение владельца на email.</p><a href="#/auth/business" className="mt-5 inline-flex rounded-xl bg-[#155EEF] px-5 py-3 font-bold text-white">Создать бизнес</a></section>}
      {phase==='denied'&&<section className={cardClass+' text-center'}><div className="syn-core-eyebrow">SYNCORE SECURITY</div><h1 className="syn-core-title">Нет доступа</h1><p className="syn-core-muted mt-3 text-sm">Не удалось подтвердить права текущего аккаунта. Для приглашения войдите под email, на который оно отправлено.</p><a href="#/auth" className="mt-4 inline-flex rounded-xl bg-[#155EEF] px-5 py-3 font-bold text-white">Войти в аккаунт</a><button className={secondaryClass+' ml-2'} onClick={backToProfile}>Профиль</button></section>}
      {phase==='unavailable'&&<section className={cardClass+' text-center'}><h1 className="syn-core-title">База данных недоступна</h1><p className="syn-core-muted mt-3 text-sm">SYNCORE требует подключённую серверную авторизацию.</p></section>}
      {phase==='error'&&<section className={cardClass+' text-center'}><h1 className="syn-core-title">Не удалось открыть систему</h1><p className="syn-core-muted mt-3 text-sm">{message||'Проверьте подключение и повторите попытку.'}</p><button className={secondaryClass+' mt-4'} onClick={()=>location.reload()}>Повторить</button></section>}
      {message&&phase==='workspace'&&<div role="status" className="rounded-xl border border-[var(--sc-border)] bg-[var(--sc-panel)] px-4 py-3 text-sm">{message}</div>}
    </div>
  </div>
}

function FinanceForm({kind,category,setCategory,amount,setAmount,date,setDate,description,setDescription,onAdd,busy,canEdit}:any){
  return <div className="mt-3 grid sm:grid-cols-2 gap-3"><SelectField label="Категория" value={category} onChange={setCategory} options={['Продажи','Услуги','Материалы','Аренда','Зарплата','Реклама','Налоги','Коммунальные','Оборудование','Прочее'].map(x=>({value:x,label:x}))}/><Field label="Сумма, ₽" value={amount} onChange={setAmount} type="number" min="0.01" step="0.01"/><Field label="Дата" value={date} onChange={setDate} type="date"/><Field label="Комментарий" value={description} onChange={setDescription} placeholder="Необязательно"/><button disabled={busy||!canEdit} className={primaryClass+' sm:col-span-2'} onClick={onAdd}>Добавить {kind==='income'?'доход':'расход'}</button></div>
}
function FinanceList({rows,money,timezone,onDelete,canEdit}:any){
  return <article className={cardClass}><h3 className="font-extrabold">Операции</h3>{rows.length?rows.slice(0,50).map((r:any)=><div key={r.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--sc-panel2)] p-3"><div><strong className="text-sm">{r.category}</strong><p className="text-xs syn-core-muted">{r.description||'Без комментария'} · {r.occurred_on}</p></div><div className="flex items-center gap-2"><strong className={r.kind==='income'?'text-[#12B8A6]':'text-amber-400'}>{r.kind==='income'?'+':'−'}{money(r.amount)}</strong><button disabled={!canEdit} className={secondaryClass} onClick={()=>onDelete(r.id)}>×</button></div></div>):<Empty>Операций пока нет.</Empty>}</article>
}
function MemberPermissions({member,owner,onSave,onRemove}:any){
  const [selected,setSelected]=useState<string[]>(member.permissions||[])
  const [expanded,setExpanded]=useState(false)
  const groups=[['Команда','team.view','team.manage'],['Расписание','schedule.view','schedule.manage'],['Финансы','finance.view','finance.manage'],['Зарплаты','payroll.view','payroll.manage'],['Задачи','tasks.view','tasks.manage'],['Склад','inventory.view','inventory.manage'],['Аналитика','analytics.view'],['Лояльность','loyalty.view','loyalty.manage'],['Настройки','settings.manage']]
  const toggle=(permission:string)=>setSelected(prev=>{
    if(permission.endsWith('.manage')){
      if(prev.includes(permission))return prev.filter(x=>x!==permission)
      const view=permission.replace('.manage','.view')
      return Array.from(new Set([...prev,permission,view]))
    }
    if(permission.endsWith('.view')){
      const manage=permission.replace('.view','.manage')
      return prev.includes(permission)?prev.filter(x=>x!==permission&&x!==manage):Array.from(new Set([...prev,permission]))
    }
    return prev.includes(permission)?prev.filter(x=>x!==permission):[...prev,permission]
  })
  return <div className="mt-3 rounded-xl bg-[var(--sc-panel2)] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><strong className="text-sm">{member.role==='manager'?'Управляющий':member.role==='accountant'?'Бухгалтер':member.role==='scheduler'?'Администратор расписания':'Специалист'}</strong><p className="text-xs syn-core-muted">{member.user_id.slice(0,8)}… · {member.status==='active'?'Активен':'Приостановлен'}</p></div><button disabled={!owner} className={secondaryClass} onClick={()=>setExpanded(!expanded)}>{expanded?'Свернуть':'Настроить права'}</button></div>{expanded&&<div className="mt-3 grid sm:grid-cols-2 gap-2">{groups.map(([label,...perms]:any)=><div key={label} className="rounded-lg border border-[var(--sc-border)] p-2"><strong className="text-xs">{label}</strong>{perms.map((p:string)=><label key={p} className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={selected.includes(p)} onChange={()=>toggle(p)} disabled={!owner}/>{p.endsWith('.manage')?'Управление':'Просмотр'}</label>)}</div>)}<button disabled={!owner} className={primaryClass+' sm:col-span-2'} onClick={()=>onSave(member,selected)}>Сохранить права</button><button disabled={!owner} className={secondaryClass+' sm:col-span-2'} onClick={()=>onRemove(member)}>Удалить доступ к бизнесу</button></div>}</div>
}
