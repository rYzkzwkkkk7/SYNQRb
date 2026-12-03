export function aggregateBy(rows,key,label=key){
  const map=new Map()
  for(const row of rows){
    const id=String(row[key]||'unknown')
    const title=String(row[label]||'Не указано')
    const item=map.get(id)||{key:id,label:title,count:0,amount:0}
    item.count+=1
    item.amount+=Number(row.amount)||0
    map.set(id,item)
  }
  return [...map.values()].sort((a,b)=>b.amount-a.amount||b.count-a.count||a.label.localeCompare(b.label,'ru'))
}
export function aggregateDays(rows){
  const map=new Map()
  for(const row of rows){
    const date=String(row.date||'')
    if(!date)continue
    const item=map.get(date)||{date,count:0,amount:0}
    item.count+=1
    item.amount+=Number(row.amount)||0
    map.set(date,item)
  }
  return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date))
}
const safeCell=value=>{
  let text=String(value??'')
  if(/^[=+@\-\t\r]/.test(text))text="'"+text
  return '"'+text.replace(/"/g,'""')+'"'
}
export function toCsv(rows){
  return rows.map(row=>row.map(safeCell).join(';')).join('\r\n')
}
