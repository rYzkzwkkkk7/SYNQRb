import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS", "Content-Type":"application/json" };
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const enc=(s:string)=>new TextEncoder().encode(s);
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const b64=(b:Uint8Array)=>btoa(String.fromCharCode(...b));
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function digest(s:string){return hex(await crypto.subtle.digest("SHA-256",enc(s)))}
async function keyedHash(s:string,key:string){
 const k=await crypto.subtle.importKey("raw",enc(key),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return hex(await crypto.subtle.sign("HMAC",k,enc(s)));
}
async function encrypt(value:unknown,key:string){
 const raw=await crypto.subtle.digest("SHA-256",enc(key));
 const cryptoKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt"]);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},cryptoKey,enc(JSON.stringify(value)));
 return b64(new Uint8Array([...iv,...new Uint8Array(data)]));
}
async function decrypt(value:string,key:string){
 const packed=unb64(value),iv=packed.slice(0,12),data=packed.slice(12);
 const raw=await crypto.subtle.digest("SHA-256",enc(key));
 const cryptoKey=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},cryptoKey,data);
 return JSON.parse(new TextDecoder().decode(plain));
}
async function validInitData(raw:string,token:string){
 const p=new URLSearchParams(raw), hash=p.get("hash"); if(!hash)return null; p.delete("hash");
 const authDate=Number(p.get("auth_date")); if(!Number.isFinite(authDate)||Math.abs(Date.now()/1000-authDate)>600)return null;
 const data=[...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
 const secret=await crypto.subtle.sign("HMAC",await crypto.subtle.importKey("raw",enc("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]),enc(token));
 const key=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=hex(await crypto.subtle.sign("HMAC",key,enc(data)));
 if(sig!==hash)return null;
 try{return JSON.parse(p.get("user")||"null")}catch{return null}
}
function getServiceKey(){
 const secretSet=Deno.env.get("SUPABASE_SECRET_KEYS");
 let service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY");
 if(!service&&secretSet){const parsed=JSON.parse(secretSet);service=parsed.default||Object.values(parsed)[0] as string;}
 if(!service)throw Error("Server database secret missing");
 return service;
}
async function telegramSend(bot:string,chatId:string|number,text:string){
 const r=await fetch("https://api.telegram.org/bot"+bot+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chatId,text})});
 const data=await r.json(); if(!r.ok||!data.ok)throw Error(data.description||"Не удалось отправить сообщение в Telegram");
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")!,bot=Deno.env.get("TELEGRAM_BOT_TOKEN")!,service=getServiceKey();
  const admin=createClient(url,service,{auth:{persistSession:false}});
  const body=await req.json(),action=String(body.action||"");
  if(action==="password-login"){
   const email=String(body.email||"").trim().toLowerCase(),password=String(body.password||"");
   if(!/^\S+@\S+\.\S+$/.test(email)||password.length<6)return reply({error:"Проверьте email и пароль."},400);
   const authKey=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||service;
   const authResponse=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{"Content-Type":"application/json",apikey:authKey,Authorization:"Bearer "+authKey},body:JSON.stringify({email,password})});
   const session=await authResponse.json();
   if(!authResponse.ok||!session.access_token||!session.refresh_token)return reply({error:session.msg||session.message||session.error_description||"Неверный email или пароль."},401);
   const userId=session.user?.id;
   const {data:profile,error}=await admin.from("profiles").select("telegram_id,telegram_2fa_enabled").eq("id",userId).maybeSingle();
   if(error)throw error;
   if(!profile?.telegram_2fa_enabled)return reply({ok:true,requires_2fa:false,session:{access_token:session.access_token,refresh_token:session.refresh_token}});
   if(!profile.telegram_id)return reply({error:"Для Telegram 2FA сначала привяжите Telegram в настройках аккаунта."},409);
   const challengeId=crypto.randomUUID(),code=String(crypto.getRandomValues(new Uint32Array(1))[0]%900000+100000);
   const challengeHash=await keyedHash(challengeId,service),codeHash=await keyedHash(code,service);
   const encrypted=await encrypt({access_token:session.access_token,refresh_token:session.refresh_token},service);
   const expires=new Date(Date.now()+5*60*1000).toISOString();
   const {error:insertError}=await admin.from("telegram_login_challenges").insert({user_id:userId,telegram_user_id:profile.telegram_id,challenge_hash:challengeHash,code_hash:codeHash,session_ciphertext:encrypted,expires_at:expires});
   if(insertError)throw insertError;
   await telegramSend(bot,String(profile.telegram_id),"🔐 SYNQR — подтверждение входа\n\nВаш код: "+code+"\n\nВведите его на сайте SYNQR. Код действует 5 минут и одноразовый. Никому не сообщайте этот код.");
   await admin.from("telegram_account_activity").insert({user_id:userId,telegram_user_id:profile.telegram_id,event:"telegram_2fa_challenge_sent",details:{expires_at:expires}});
   return reply({ok:true,requires_2fa:true,challenge_id:challengeId,expires_at:expires});
  }
  if(action==="verify-login-code"){
   const challengeId=String(body.challenge_id||""),code=String(body.code||"").replace(/\D/g,"");
   if(!/^\d{6}$/.test(code)||!challengeId)return reply({error:"Введите шестизначный код из Telegram."},400);
   const challengeHash=await keyedHash(challengeId,service),codeHash=await keyedHash(code,service);
   const {data:rows,error}=await admin.from("telegram_login_challenges").select("*").eq("challenge_hash",challengeHash).is("used_at",null).gt("expires_at",new Date().toISOString()).lt("attempts",5).limit(1);
   if(error)throw error; const row=rows?.[0];
   if(!row)return reply({error:"Запрос входа истёк или уже использован. Войдите заново."},410);
   if(row.code_hash!==codeHash){
    await admin.from("telegram_login_challenges").update({attempts:row.attempts+1}).eq("id",row.id).eq("attempts",row.attempts).is("used_at",null);
    return reply({error:"Неверный код. Проверьте сообщение от @synqragent."},400);
   }
   const {data:consumed,error:consumeError}=await admin.from("telegram_login_challenges").update({used_at:new Date().toISOString(),session_ciphertext:""}).eq("id",row.id).is("used_at",null).select("id");
   if(consumeError)throw consumeError;if(!consumed?.length)return reply({error:"Этот код уже использован. Войдите заново."},409);
   const session=await decrypt(row.session_ciphertext,service);
   await admin.from("telegram_account_activity").insert({user_id:row.user_id,telegram_user_id:row.telegram_user_id,event:"telegram_2fa_login_verified",details:{}});
   return reply({ok:true,session});
  }
  if(action==="set-2fa"){
   const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\s+/i,"");
   const {data:{user},error:userError}=await admin.auth.getUser(token);
   if(userError||!user)return reply({error:"Войдите в аккаунт SYNQR."},401);
   const enabled=body.enabled===true;
   const {data:profile,error:profileError}=await admin.from("profiles").select("telegram_id,telegram_2fa_enabled").eq("id",user.id).maybeSingle();
   if(profileError)throw profileError;
   if(enabled&&!profile?.telegram_id)return reply({error:"Сначала привяжите Telegram к аккаунту."},409);
   const {error:updateError}=await admin.from("profiles").update({telegram_2fa_enabled:enabled}).eq("id",user.id);
   if(updateError)throw updateError;
   if(profile?.telegram_id)await admin.from("telegram_account_activity").insert({user_id:user.id,telegram_user_id:profile.telegram_id,event:enabled?"telegram_2fa_enabled":"telegram_2fa_disabled",details:{}});
   return reply({ok:true,enabled});
  }
  if(action==="verify-code"){
   const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\s+/i,"");
   const {data:{user},error:userError}=await admin.auth.getUser(token);
   if(userError||!user)return reply({error:"Войдите в SYNQR, чтобы привязать Telegram."},401);
   const entered=String(body.code||"").replace(/\D/g,"");
   if(!/^\d{6}$/.test(entered))return reply({error:"Введите шестизначный код."},400);
   const hash=await digest(entered);
   const {data:rows,error:codeError}=await admin.from("telegram_auth_codes").select("id,telegram_user_id").eq("code_hash",hash).eq("purpose","link").is("used_at",null).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(1);
   if(codeError)throw codeError;const row=rows?.[0];
   if(!row)return reply({error:"Код неверный, уже использован или истёк. Запросите новый через /auth."},400);
   const {data:existing,error:existingError}=await admin.from("profiles").select("id").eq("telegram_id",String(row.telegram_user_id)).maybeSingle();
   if(existingError)throw existingError;if(existing&&existing.id!==user.id)return reply({error:"Этот Telegram уже привязан к другому аккаунту SYNQR."},409);
   const {data:consumed,error:consumeError}=await admin.from("telegram_auth_codes").update({used_at:new Date().toISOString()}).eq("id",row.id).is("used_at",null).select("id");
   if(consumeError)throw consumeError;if(!consumed?.length)return reply({error:"Код уже был использован. Запросите новый."},409);
   const {error:linkError}=await admin.rpc("link_telegram_to_profile",{p_user_id:user.id,p_telegram_id:String(row.telegram_user_id)});
   if(linkError)throw linkError;
   await admin.from("telegram_account_activity").insert({user_id:user.id,telegram_user_id:row.telegram_user_id,event:"telegram_linked",details:{source:"website_code"}});
   await telegramSend(bot,row.telegram_user_id,"✅ Telegram успешно привязан к аккаунту SYNQR. Откройте /auth, чтобы посмотреть недавние действия, войти на сайт или отвязать Telegram.");
   return reply({ok:true,telegram_id:String(row.telegram_user_id)});
  }
  const initData=String(body.initData||"");
  const tg=await validInitData(initData,bot);if(!tg?.id)return reply({error:"Telegram session is invalid or expired"},401);
  const telegramId=String(tg.id);
  if(action==="link"){
   const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\s+/i,"");
   const {data:{user},error}=await admin.auth.getUser(token);
   if(error||!user)return reply({error:"Sign in to link Telegram"},401);
   const {data:existing,error:existingError}=await admin.from("profiles").select("id").eq("telegram_id",telegramId).maybeSingle();
   if(existingError)throw existingError;if(existing&&existing.id!==user.id)return reply({error:"This Telegram account is already linked to another SYNQR account"},409);
   const {error:linkError}=await admin.rpc("link_telegram_to_profile",{p_user_id:user.id,p_telegram_id:telegramId});
   if(linkError)throw linkError;return reply({ok:true,telegram_id:telegramId});
  }
  if(action==="login"){
   const {data:profile,error:lookupError}=await admin.from("profiles").select("id,email,telegram_2fa_enabled").eq("telegram_id",telegramId).maybeSingle();
   if(lookupError) throw lookupError;
   if(profile?.telegram_2fa_enabled) return reply({error:"Для этого аккаунта включена 2FA. Используйте вход по email и паролю, затем подтвердите кодом из Telegram."},403);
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
