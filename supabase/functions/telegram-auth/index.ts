import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS", "Content-Type":"application/json" };
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const enc=(s:string)=>new TextEncoder().encode(s);
async function validInitData(raw:string,token:string){
 const p=new URLSearchParams(raw), hash=p.get("hash"); if(!hash) return null; p.delete("hash");
 const authDate=Number(p.get("auth_date")); if(!Number.isFinite(authDate)||Math.abs(Date.now()/1000-authDate)>600) return null;
 const data=[...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
 const subtle=crypto.subtle;
 const secret=await subtle.sign("HMAC",await subtle.importKey("raw",enc("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]),enc(token));
 const key=await subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=new Uint8Array(await subtle.sign("HMAC",key,enc(data)));
 const hex=[...sig].map(x=>x.toString(16).padStart(2,"0")).join("");
 if(hex!==hash) return null;
 try{return JSON.parse(p.get("user")||"null")}catch{return null}
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return reply({error:"Method not allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")!, bot=Deno.env.get("TELEGRAM_BOT_TOKEN")!;
  const secretSet=Deno.env.get("SUPABASE_SECRET_KEYS");
  let service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY");
  if(!service&&secretSet){const parsed=JSON.parse(secretSet);service=parsed.default||Object.values(parsed)[0] as string;}
  if(!url||!service||!bot) return reply({error:"Server configuration missing"},500);
  const admin=createClient(url,service,{auth:{persistSession:false}});
  const body=await req.json(), action=body.action, initData=String(body.initData||"");
  const body=await req.json(), action=body.action, initData=String(body.initData||"");
  if(action==="verify-code"){
   const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\\s+/i,"");
   const {data:{user},error:userError}=await admin.auth.getUser(token);
   if(userError||!user)return reply({error:"Войдите в SYNQR, чтобы привязать Telegram."},401);
   const entered=String(body.code||"").replace(/\\D/g,"");
   if(!/^\\d{6}$/.test(entered))return reply({error:"Введите шестизначный код."},400);
   const hashBytes=await crypto.subtle.digest("SHA-256",enc(entered));
   const hash=[...new Uint8Array(hashBytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
   const {data:rows,error:codeError}=await admin.from("telegram_auth_codes").select("id,telegram_user_id,expires_at").eq("code_hash",hash).eq("purpose","link").is("used_at",null).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(1);
   if(codeError)throw codeError;
   const row=rows?.[0];if(!row)return reply({error:"Код неверный, уже использован или истёк. Запросите новый через /auth."},400);
   const {data:existing,error:existingError}=await admin.from("profiles").select("id").eq("telegram_id",String(row.telegram_user_id)).maybeSingle();
   if(existingError)throw existingError;
   if(existing&&existing.id!==user.id)return reply({error:"Этот Telegram уже привязан к другому аккаунту SYNQR."},409);
   const {data:consumed,error:consumeError}=await admin.from("telegram_auth_codes").update({used_at:new Date().toISOString()}).eq("id",row.id).is("used_at",null).select("id");
   if(consumeError)throw consumeError;if(!consumed?.length)return reply({error:"Код уже был использован. Запросите новый."},409);
   const {error:linkError}=await admin.rpc("link_telegram_to_profile",{p_user_id:user.id,p_telegram_id:String(row.telegram_user_id)});
   if(linkError)throw linkError;
   await admin.from("telegram_account_activity").insert({user_id:user.id,telegram_user_id:row.telegram_user_id,event:"telegram_linked",details:{source:"website_code"}});
   const botToken=bot;
   await fetch("https://api.telegram.org/bot"+botToken+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:row.telegram_user_id,text:"✅ Telegram успешно привязан к аккаунту SYNQR.\n\nОткройте /auth, чтобы посмотреть недавние действия, войти на сайт или отвязать Telegram.",reply_markup:{inline_keyboard:[[{text:"🔐 Открыть панель /auth",callback_data:"auth:panel"}],[{text:"🔓 Отвязать Telegram",callback_data:"auth:unlink"}]]}})});
   return reply({ok:true,telegram_id:String(row.telegram_user_id)});
  }
  const tg=await validInitData(initData,bot); if(!tg?.id) return reply({error:"Telegram session is invalid or expired"},401);
  const telegramId=String(tg.id), chatId=String(tg.id);
  if(action==="link"){
   const auth=req.headers.get("Authorization")||"";
   const token=auth.replace(/^Bearer\s+/i,"");
   const {data:{user},error}=await admin.auth.getUser(token);
   if(error||!user) return reply({error:"Sign in to link Telegram"},401);
   const {data:existing,error:existingError}=await admin.from("profiles").select("id").eq("telegram_id",telegramId).maybeSingle();
   if(existingError) throw existingError;
   if(existing&&existing.id!==user.id) return reply({error:"This Telegram account is already linked to another SYNQR account"},409);
   const {error:linkError}=await admin.rpc("link_telegram_to_profile",{p_user_id:user.id,p_telegram_id:telegramId});
   if(linkError) throw linkError;
   return reply({ok:true,telegram_id:telegramId,chat_id:chatId});
  }
  if(action==="login"){
   const {data:profile,error:lookupError}=await admin.from("profiles").select("id,email").eq("telegram_id",telegramId).maybeSingle();
   if(lookupError) throw lookupError;
   let email=profile?.email;
   if(!profile){
    email="tg_"+telegramId+"@telegram.synqr.ru";
    const {data:created,error:createError}=await admin.auth.admin.createUser({email,email_confirm:true,user_metadata:{name:[tg.first_name,tg.last_name].filter(Boolean).join(" ")||"Telegram user",telegram_id:telegramId,auth_provider:"telegram"}});
    if(createError&&!/already registered|already been registered/i.test(createError.message)) throw createError;
    const {error:profileError}=await admin.from("profiles").update({telegram_id:telegramId,full_name:[tg.first_name,tg.last_name].filter(Boolean).join(" ")}).eq("email",email);
    if(profileError) throw profileError;
   }
   if(!email) return reply({error:"Account has no login email. Link Telegram from an active session first."},409);
   const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:"magiclink",email});
   if(linkError) throw linkError;
   return reply({token_hash:link.properties?.hashed_token,email,type:"magiclink"});
  }
  return reply({error:"Unsupported action"},400);
 }catch(e){return reply({error:e instanceof Error?e.message:"Unexpected server error"},500)}
});