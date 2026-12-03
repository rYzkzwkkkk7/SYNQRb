export const pointsForCompletedBooking=(priceRub,pointsPer100=1)=>{
  const price=Number(priceRub),rate=Number(pointsPer100)
  if(!Number.isFinite(price)||price<=0||!Number.isFinite(rate)||rate<=0)return 0
  return Math.floor(price/100*rate)
}
export const loyaltyBalance=(transactions,clientId)=>(transactions||[]).filter(row=>row.client_id===clientId).reduce((sum,row)=>sum+Number(row.amount_points||0),0)
export const canRedeemPoints=(balance,points)=>{
  const amount=Number(points)
  return Number.isFinite(amount)&&Number.isInteger(amount)&&amount>0&&amount<=Number(balance||0)
}
export const isOfferActive=(offer,today)=>!!offer&&offer.status==='active'&&offer.starts_on<=today&&offer.ends_on>=today
