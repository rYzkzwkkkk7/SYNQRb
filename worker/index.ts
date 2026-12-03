type Env = {
  ASSETS: { fetch: (request: Request) => Promise<Response> }
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY: string
  TELEGRAM_BOT_TOKEN: string
  TELEGRAM_WEBHOOK_SECRET: string
  PUBLIC_APP_URL: string
}
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})
const configured=(env:Env)=>!!(env.SUPABASE_URL&&env.SUPABASE_SERVICE_ROLE_KEY&&env.TELEGRAM_BOT_TOKEN&&env.TELEGRAM_WEBHOOK_SECRET)
async function supabase(env:Env,path:string,init:RequestInit={}){
  const response=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/'+path,{...init,headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'content-type':'application/json',...(init.headers||{})}})
  const body=await response.text()
  if(!response.ok)throw new Error('Supabase '+response.status+': '+body.slice(0,400))
  return body?JSON.parse(body):null
}
const rpc=(env:Env,name:string,args:Record<string,unknown>)=>supabase(env,'rpc/'+name,{method:'POST',body:JSON.stringify(args)})
async function telegram(env:Env,method:string,args:Record<string,unknown>={}){
  const response=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(args)})
  const data=await response.json() as any
  if(!response.ok||!data.ok)throw new Error(data.description||'Telegram API error')
  return data.result
}
async function ensureWebhook(env:Env,request:Request){
  const base=(env.PUBLIC_APP_URL||new URL(request.url).origin).replace(/\/$/,'')
  await telegram(env,'setWebhook',{url:base+'/api/telegram/webhook',secret_token:env.TELEGRAM_WEBHOOK_SECRET,allowed_updates:['message'],drop_pending_updates:false})
}
async function handleTelegramWebhook(request:Request,env:Env){
  if(!env.TELEGRAM_WEBHOOK_SECRET||request.headers.get('x-telegram-bot-api-secret-token')!==env.TELEGRAM_WEBHOOK_SECRET)return json({error:'Unauthorized'},401)
  const update=await request.json() as any
  const message=update.message
  if(!message?.chat?.id||typeof message.text!=='string')return json({ok:true})
  const text=message.text.trim()
  if(text.startsWith('/start ')){
    const token=text.slice(7).trim()
    try{
      await rpc(env,'consume_telegram_link_token',{p_token:token,p_telegram_id:Number(message.chat.id)})
      await telegram(env,'sendMessage',{chat_id:message.chat.id,text:'Готово! Telegram подключён к вашему профилю SYNQR. Настройте уведомления в разделе «Профиль → Уведомления».'})
    }catch(e:any){
      await telegram(env,'sendMessage',{chat_id:message.chat.id,text:'Не удалось подключить аккаунт. Ссылка могла истечь или уже быть использована. Создайте новую ссылку в SYNQR.'}).catch(()=>{})
    }
  }else if(text==='/start'){
    await telegram(env,'sendMessage',{chat_id:message.chat.id,text:'Чтобы подключить Telegram, откройте SYNQR → Профиль → Уведомления и нажмите «Подключить Telegram».'})
  }else{
    await telegram(env,'sendMessage',{chat_id:message.chat.id,text:'Управление уведомлениями доступно в приложении SYNQR → Профиль → Уведомления.'})
  }
  return json({ok:true})
}
async function processOutbox(env:Env){
  if(!configured(env))return
  await rpc(env,'enqueue_due_telegram_reminders',{p_now:new Date().toISOString()})
  const items=await rpc(env,'claim_telegram_outbox',{p_limit:50}) as any[]
  for(const item of items||[]){
    try{
      await telegram(env,'sendMessage',{chat_id:item.telegram_id,text:item.message,disable_web_page_preview:true})
      await rpc(env,'finish_telegram_outbox',{p_id:item.id,p_success:true,p_error:null})
    }catch(e:any){
      await rpc(env,'finish_telegram_outbox',{p_id:item.id,p_success:false,p_error:String(e?.message||e).slice(0,500)}).catch(()=>{})
    }
  }
}
export default {
  async fetch(request:Request,env:Env){
    const url=new URL(request.url)
    if(url.pathname==='/api/telegram/health'&&request.method==='GET'){
      return json({configured:configured(env),botConfigured:!!env.TELEGRAM_BOT_TOKEN,deliveryConfigured:!!(env.SUPABASE_URL&&env.SUPABASE_SERVICE_ROLE_KEY)})
    }
    if(url.pathname==='/api/telegram/bot-info'&&request.method==='GET'){
      if(!configured(env))return json({error:'Telegram-бот ещё не настроен на сервере.'},503)
      try{
        const me=await telegram(env,'getMe')
        await ensureWebhook(env,request)
        return json({username:me.username})
      }catch(e:any){return json({error:e.message||'Не удалось проверить Telegram-бота.'},502)}
    }
    if(url.pathname==='/api/telegram/webhook'&&request.method==='POST'){
      if(!env.TELEGRAM_BOT_TOKEN)return json({error:'Bot unavailable'},503)
      return handleTelegramWebhook(request,env)
    }
    return env.ASSETS.fetch(request)
  },
  async scheduled(_controller:any,env:Env){
    try{await processOutbox(env)}catch(e:any){console.error('Telegram notification worker failed:',e?.message||e)}
  }
}
