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
  const url=Deno.env.get("SUPABASE_URL")!, bot=Deno.env.get("TELEGRAM_BOT_TOKEN")!; const secretSet=Deno.env.get("SUPABASE_SECRET_KEYS"); let service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY"); if(!service&&secretSet){const parsed=JSON.parse(secretSet);service=parsed.default||Object.values(parsed)[0] as string;}
  if(!url||!service||!bot) return reply({error:"Server configuration missing"},500);
  const admin=createClient(url,service,{auth:{persistSession:false}});
  const body=await req.json(), action=body.action, initData=String(body.initData||"");
  const tg=await validInitData(initData,bot); if(!tg?.id) return reply({error:"Telegram session is invalid or expired"},401);
  const telegramId=String(tg.id), chatId=String(tg.id);
  if(action==="link"){
   const auth=req.headers.get("Authorization")||"";
   const token=auth.replace(/^Bearer\s+/i,"");
   const {data:{user},error}=await admin.auth.getUser(token);
   if(error||!user) return reply({error:"Sign in to link Telegram"},401);
   const {data:existing}=await admin.from("profiles").select("id").eq("telegram_id",telegramId).maybeSingle();
   if(existing&&existing.id!==user.id) return reply({error:"This Telegram account is already linked to another SYNQR account"},409);
   const {error:updateError}=await admin.from("profiles").update({telegram_id:telegramId}).eq("id",user.id);
   if(updateError) throw updateError;
   return reply({ok:true,telegram_id:telegramId,chat_id:chatId});
  }
  if(action==="login"){
   const {data:profile,error:lookupError}=await admin.from("profiles").select("id,email").eq("telegram_id",telegramId).maybeSingle();
   if(lookupError) throw lookupError;
   let email=profile?.email;
   if(!profile){
    email="tg_"+telegramId+"@telegram.synqr.ru";
    const {data:created,error:createError}=await admin.auth.admin.createUser({email,email_confirm:true,user_metadata:{name:[tg.first_name,tg.last_name].filter(Boolean).join(" ")||"Telegram user",telegram_id:telegramId,auth_provider:"telegram"}});
    if(createError&& !/already registered|already been registered/i.test(createError.message)) throw createError;
    await admin.from("profiles").update({telegram_id:telegramId,full_name:[tg.first_name,tg.last_name].filter(Boolean).join(" ")}).eq("email",email);
   }
   if(!email) return reply({error:"Account has no login email. Link Telegram from an active session first."},409);
   const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:"magiclink",email});
   if(linkError) throw linkError;
   return reply({token_hash:link.properties?.hashed_token,email,type:"magiclink"});
  }
  return reply({error:"Unsupported action"},400);
 }catch(e){return reply({error:e instanceof Error?e.message:"Unexpected server error"},500)}
});
