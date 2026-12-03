const iso=(d)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
export const shiftIsoDate=(value,amount)=>{const d=new Date(value+'T12:00:00');d.setDate(d.getDate()+amount);return iso(d)}
export const shiftMonth=(value,amount)=>{const d=new Date(value+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()+amount);return iso(d)}
export const calendarDays=(value,view)=>{
  if(view==='day')return [value]
  const startOfWeek=(date)=>shiftIsoDate(date,-((new Date(date+'T12:00:00').getDay()+6)%7))
  const start=view==='week'?startOfWeek(value):startOfWeek(value.slice(0,8)+'01')
  return Array.from({length:view==='week'?7:42},(_,i)=>shiftIsoDate(start,i))
}
