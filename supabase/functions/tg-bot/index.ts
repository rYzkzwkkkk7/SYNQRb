const API="https://api.telegram.org";
let commandsReady=false;
declare const EdgeRuntime:{waitUntil(p:Promise<unknown>):void};
function env(k:string){const v=Deno.env.get(k);if(!v)throw Error("Missing "+k);return v}
function reply(x:unknown,s=200){return new Response(JSON.stringify(x),{status:s,headers:{"Content-Type":"application/json"}})}
function creds(){const u=env("SUPABASE_URL"),m=Deno.env.get("SUPABASE_SECRET_KEYS");if(m){const x=JSON.parse(m);if(x.default)return{u,k:x.default}}const k=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(k)return{u,k};throw Error("DB secret missing")}
async function db(t:string,method="GET",p:Record<string,string>={},b?:unknown,prefer="return=representation"){const c=creds(),q=new URLSearchParams(p).toString(),r=await fetch(c.u+"/rest/v1/"+t+(q?"?"+q:""),{method,headers:{apikey:c.k,Authorization:"Bearer "+c.k,"Content-Type":"application/json",Prefer:prefer},...(b===undefined?{}:{body:JSON.stringify(b)}),signal:AbortSignal.timeout(12000)}),s=await r.text();if(!r.ok)throw Error("DB "+t+" "+r.status+" "+s);return s?JSON.parse(s):[]}
const get=(t:string,p:Record<string,string>)=>db(t,"GET",p),post=(t:string,b:unknown,p:Record<string,string>={})=>db(t,"POST",p,b,"resolution=merge-duplicates,return=representation"),patch=(t:string,p:Record<string,string>,b:unknown)=>db(t,"PATCH",p,b),del=(t:string,p:Record<string,string>)=>db(t,"DELETE",p);
async function tg(m:string,p:Record<string,unknown>){const r=await fetch(API+"/bot"+env("TELEGRAM_BOT_TOKEN")+"/"+m,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p),signal:AbortSignal.timeout(12000)}),x=await r.json();if(!r.ok||!x.ok)throw Error(x.description||"Telegram API error");return x.result}
const menu=(rows:any[])=>({inline_keyboard:rows});
const SYNQR_EMOJI_IDS=["5222156215861160319","5219779797571381895","5222173331305832652","5220045398348969302","5220018219795923515","5220058369150200511","5219754392839825279","5222060309241441775","5222110208171484906","5222256443217978653","5219940648391585079","5222212011781304554","5221939697969834030","5221930141667600096","5222214550106976078","5219685080657605843","5222377479691347852","5220110312484679898","5222081934401777396","5221989725748899277","5222476147975039919"];
function premiumHeading(title:string){
 const groups:[string,number][]=[["ПРОФИЛЬ",1],["ПОМОЩИ",2],["ПЛАТФОРМЕ",3],["АВТОРИЗАЦИИ",4],["ЗАЩИТЫ",5],["СТАТИСТИКА",6],["ПОЛЬЗОВАТЕЛИ",7],["КОМАНДА",8],["АДМИН",9],["SYNQR",10]];
 const slot=groups.find(([k])=>title.toUpperCase().includes(k))?.[1]??0;
 return '<tg-emoji emoji-id="'+SYNQR_EMOJI_IDS[slot]+'">🔹</tg-emoji> <b>'+esc(title)+'</b>';
}
async function say(c:number,t:string,x:Record<string,unknown>={}){return tg("sendMessage",{chat_id:c,text:t,...x})}
async function posterPng(fileId:string,title:string){
 const file=await tg("getFile",{file_id:fileId});
 if(!file?.file_path)throw new Error("Telegram poster file path missing");
 const imageResponse=await fetch("https://api.telegram.org/file/bot"+env("TELEGRAM_BOT_TOKEN")+"/"+file.file_path);
 if(!imageResponse.ok)throw new Error("Cannot download poster image");
 const imageBytes=new Uint8Array(await imageResponse.arrayBuffer());
 if(imageBytes.length>8*1024*1024)throw new Error("Poster image is too large");
 let binary="";
 for(let i=0;i<imageBytes.length;i+=0x8000)binary+=String.fromCharCode(...imageBytes.subarray(i,i+0x8000));
 const encoded=btoa(binary);
 const mime=imageBytes[0]===0x89&&imageBytes[1]===0x50?"image/png":"image/jpeg";
 const safeTitle=title.replace(/<[^>]*>/g,"").replace(/\p{Extended_Pictographic}/gu,"").replace(/[\uFE0F\u200D]/g,"").trim();
 const fontSize=Math.max(42,Math.min(104,Math.floor(1080/Math.max(safeTitle.length*0.68,6))));
 const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1280" height="720" viewBox="0 0 1280 720"><image x="0" y="0" width="1280" height="720" preserveAspectRatio="xMidYMid slice" href="data:'+mime+';base64,'+encoded+'"/><defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020B2B" stop-opacity=".16"/><stop offset=".42" stop-color="#020B2B" stop-opacity=".30"/><stop offset="1" stop-color="#020B2B" stop-opacity=".76"/></linearGradient><linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".22" stop-color="#DDF5FF"/><stop offset=".48" stop-color="#7EC8FF"/><stop offset=".53" stop-color="#FFFFFF"/><stop offset=".78" stop-color="#A9DFFF"/><stop offset="1" stop-color="#4B8DFF"/></linearGradient><linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#4D9BFF"/><stop offset="1" stop-color="#12B8A6"/></linearGradient><linearGradient id="site" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#155EEF"/><stop offset=".55" stop-color="#42A5FF"/><stop offset="1" stop-color="#12B8A6"/></linearGradient><filter id="glow" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="13" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="shadow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur in="SourceAlpha" stdDeviation="8" result="blur"/><feOffset dy="15" dx="2" result="offset"/><feComponentTransfer><feFuncA type="linear" slope=".8"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="1280" height="720" fill="url(#shade)"/><ellipse cx="640" cy="350" rx="490" ry="155" fill="#064BFF" opacity=".10" filter="url(#glow)"/><g text-anchor="middle" font-family="Manrope, Arial, sans-serif" font-weight="900" letter-spacing="2"><text x="640" y="372" font-size="'+fontSize+'" fill="#061A4A" stroke="#061A4A" stroke-width="18" stroke-linejoin="round" opacity=".95">'+xmlText(safeTitle)+'</text><text x="640" y="362" font-size="'+fontSize+'" fill="#0B2B70" stroke="#155EEF" stroke-width="8" stroke-linejoin="round">'+xmlText(safeTitle)+'</text><text x="640" y="354" font-size="'+fontSize+'" fill="url(#metal)" stroke="url(#edge)" stroke-width="2.5" stroke-linejoin="round" filter="url(#shadow)">'+xmlText(safeTitle)+'</text></g><text x="640" y="432" text-anchor="middle" font-family="Manrope, Arial, sans-serif" font-size="27" font-weight="800" letter-spacing="5" fill="url(#site)" stroke="#020B2B" stroke-width="1" paint-order="stroke" filter="url(#glow)">synqr.ru</text><rect x="535" y="464" width="210" height="2" rx="1" fill="url(#site)" opacity=".72"/></svg>';
 const {Resvg,initWasm}=await import("npm:@resvg/resvg-wasm@2.6.2");
 if(!resvgReady)resvgReady=initWasm(fetch("https://unpkg.com/@resvg/resvg-wasm@2.6.2/index_bg.wasm"));
 await resvgReady;
 let fontBuffers:Uint8Array[]=[];
 try{
  const fontResponse=await fetch("https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/Manrope%5Bwght%5D.ttf");
  if(fontResponse.ok)fontBuffers=[new Uint8Array(await fontResponse.arrayBuffer())];
 }catch(e){console.warn("SYNQR Manrope font fallback",e);}
 const renderer=new Resvg(svg,{fitTo:{mode:"width",value:1280},textRendering:1,font:{fontBuffers,defaultFontFamily:fontBuffers.length?"Manrope":"sans-serif"}});
 try{return renderer.render().asPng();}finally{renderer.free();}
}
let resvgReady:Promise<void>|null=null;
function xmlText(v:string){return v.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}
async function sendPosterPhoto(c:number,png:Uint8Array,caption:string,rows:any[]){
 const form=new FormData();
 form.append("chat_id",String(c));
 form.append("photo",new Blob([png],{type:"image/png"}),"synqr-poster.png");
 if(caption){form.append("caption",caption);form.append("parse_mode","HTML");}
 if(rows.length)form.append("reply_markup",JSON.stringify(menu(rows)));
 const response=await fetch(API+"/bot"+env("TELEGRAM_BOT_TOKEN")+"/sendPhoto",{method:"POST",body:form,signal:AbortSignal.timeout(20000)});
 const result=await response.json();
 if(!response.ok||!result.ok)throw new Error(result.description||"Telegram sendPhoto failed");
 return result.result;
}
async function sayPoster(c:number,title:string,body:string,rows:any[]=[]){
 const p=await get("bot_content",{select:"file_id,content_type",content_key:"eq.poster_default",limit:"1"});
 const caption=body||"";
 if(p[0]?.content_type==="photo"&&p[0]?.file_id){
  try{
   const png=await posterPng(p[0].file_id,title);
   if(caption.length>950){
    await sendPosterPhoto(c,png,"",[]);
    return say(c,caption,{parse_mode:"HTML",...(rows.length?{reply_markup:menu(rows)}:{})});
   }
   return await sendPosterPhoto(c,png,caption,rows);
  }catch(e){
   console.error("SYNQR poster render fallback",e);
   const legacy=premiumHeading(title)+(body?"\n\n"+body:"");
   try{return await tg("sendPhoto",{chat_id:c,photo:p[0].file_id,caption:legacy,parse_mode:"HTML",...(rows.length?{reply_markup:menu(rows)}:{})});}catch(err){console.error("SYNQR poster send fallback",err);}
  }
 }
 const text=premiumHeading(title)+(body?"\n\n"+body:"");
 return say(c,text,{parse_mode:"HTML",...(rows.length?{reply_markup:menu(rows)}:{})});
}
async function audit(a:number,action:string,target:number|null=null,details:unknown={}){await post("bot_admin_audit",{actor_id:a,action,target_id:target,details})}
async function admin(id:number){const r=await get("bot_admins",{select:"*",telegram_user_id:"eq."+id,is_active:"eq.true",limit:"1"});return r[0]||null}
async function showAdmin(c:number,a:any){const rows:any[]=[[{text:"📊 Статистика",callback_data:"adm:stats"},{text:"👥 Пользователи",callback_data:"adm:users"}],[{text:"🛡 Администрация",callback_data:"adm:admins"},{text:"📢 Рассылка",callback_data:"adm:broadcast"}],[{text:"🚫 Модерация",callback_data:"adm:mod"},{text:"📜 Журнал",callback_data:"adm:logs"}]];if(a.role==="owner")rows.push([{text:"✏️ Редактор сообщений",callback_data:"adm:edithelp"}]);await sayPoster(c,"🛠 АДМИН-ПАНЕЛЬ SYNQR","Роль: <b>"+esc(a.role)+"</b>\nID: <code>"+a.telegram_user_id+"</code>",rows)}
async function stat(c:number){const [u,b,a,h]=await Promise.all([get("bot_users",{select:"telegram_user_id",limit:"1000"}),get("bot_users",{select:"telegram_user_id",is_banned:"eq.true",limit:"1000"}),get("bot_admins",{select:"telegram_user_id",is_active:"eq.true",limit:"100"}),get("bot_edit_history",{select:"created_at",order:"created_at.desc",limit:"1"})]);await sayPoster(c,"📊 СТАТИСТИКА SYNQR","Пользователей: <b>"+u.length+"</b>\nБлокировок: <b>"+b.length+"</b>\nАдминистраторов: <b>"+a.length+"</b>\nПоследнее изменение приветствия: "+(h[0]?.created_at||"нет данных"))}
async function users(c:number){const r=await get("bot_users",{select:"telegram_user_id,username,first_name,is_banned,is_blocked,last_seen_at",order:"last_seen_at.desc",limit:"15"});await sayPoster(c,"👥 ПОЛЬЗОВАТЕЛИ SYNQR",(r.map((x:any)=> (x.is_banned?"🚫 ":"🔹 ")+esc(x.first_name||"Без имени")+" "+(x.username?"@"+esc(x.username):"")+"\nID: <code>"+x.telegram_user_id+"</code> · "+(x.is_blocked?"недоступен":"активен")).join("\n\n")||"Пользователей пока нет")+"\n\nКарточка: <code>/user ID</code>")}
async function admins(c:number){const r=await get("bot_admins",{select:"telegram_user_id,username,role,is_active",order:"created_at.asc",limit:"100"});await sayPoster(c,"🛡 КОМАНДА SYNQR",r.map((x:any)=>(x.role==="owner"?"👑": "🛡")+" "+(x.username?"@"+esc(x.username):"—")+" · "+esc(x.role)+" · <code>"+x.telegram_user_id+"</code> · "+(x.is_active?"активен":"отключён")).join("\n\n")+"\n\n<code>/promote ID</code> — назначить\n<code>/demote ID</code> — снять (только владелец)")}
async function userCard(c:number,id:number){const r=await get("bot_users",{select:"*",telegram_user_id:"eq."+id,limit:"1"});if(!r[0])return say(c,"Пользователь не найден.");const u=r[0];await sayPoster(c,"👤 КАРТОЧКА ПОЛЬЗОВАТЕЛЯ","Имя: <b>"+esc((u.first_name||"—")+" "+(u.last_name||""))+"</b>\nUsername: "+(u.username?"@"+esc(u.username):"—")+"\nID: <code>"+id+"</code>\nСтатус: "+(u.is_banned?"🚫 ЗАБАНЕН":u.is_blocked?"⚪ заблокировал бота":"🟢 активен")+"\nПоследняя активность: "+u.last_seen_at+"\n\n<code>/ban "+id+"</code>\n<code>/unban "+id+"</code>\n<code>/delprofile "+id+"</code>")}
async function ban(actor:number,c:number,id:number,on:boolean){if(id===8265904323)return say(c,"Нельзя заблокировать владельца.");const r=await get("bot_users",{select:"telegram_user_id",telegram_user_id:"eq."+id,limit:"1"});if(!r[0])return say(c,"Пользователь не найден.");await patch("bot_users",{telegram_user_id:"eq."+id},{is_banned:on,ban_reason:on?"Решение администрации":null,banned_by:on?actor:null,banned_at:on?new Date().toISOString():null,updated_at:new Date().toISOString()});await audit(actor,on?"user_banned":"user_unbanned",id,{});await say(c,on?"🚫 Пользователь заблокирован в боте.":"✅ Блокировка снята.")}
async function delProfile(actor:number,c:number,id:number){if(id===8265904323)return say(c,"Профиль владельца защищён.");const r=await get("bot_users",{select:"telegram_user_id,username",telegram_user_id:"eq."+id,limit:"1"});if(!r[0])return say(c,"Профиль не найден.");await audit(actor,"bot_profile_deleted",id,{username:r[0].username});await del("bot_users",{telegram_user_id:"eq."+id});await say(c,"🗑 Профиль удалён из базы бота. Бизнес-карточки SYNQR не затронуты.")}
async function promote(actor:number,c:number,id:number){const a=await admin(actor);if(a?.role!=="owner")return say(c,"Только владелец может назначать администраторов.");if(id===actor)return say(c,"Ты уже владелец.");const u=await get("bot_users",{select:"username",telegram_user_id:"eq."+id,limit:"1"});await db("bot_admins","POST",{on_conflict:"telegram_user_id"},{telegram_user_id:id,username:u[0]?.username||null,role:"admin",added_by:actor,is_active:true},"resolution=merge-duplicates,return=representation");await audit(actor,"admin_promoted",id,{});await say(c,"🛡 Администратор назначен: "+id)}
async function demote(actor:number,c:number,id:number){const a=await admin(actor);if(a?.role!=="owner")return say(c,"Только владелец может снимать администраторов.");if(id===8265904323||id===actor)return say(c,"Нельзя снять права владельца.");await patch("bot_admins",{telegram_user_id:"eq."+id,role:"neq.owner"},{is_active:false});await audit(actor,"admin_demoted",id,{});await say(c,"Права отключены для ID "+id)}
async function broadcastDraft(actor:number,c:number,text:string,entities:any[]){const d=await post("bot_broadcasts",{created_by:actor,message_text:text,entities,status:"draft"});await say(c,"📢 ПРЕДПРОСМОТР\n\n"+text+"\n\nОтправить всем активным пользователям?",{reply_markup:menu([[{text:"✅ ОТПРАВИТЬ",callback_data:"bcsend:"+d[0].id},{text:"Отмена",callback_data:"bccancel:"+d[0].id}]])})}
async function doBroadcast(id:string,actor:number,c:number){const d=await get("bot_broadcasts",{select:"*",id:"eq."+id,created_by:"eq."+actor,status:"eq.draft",limit:"1"});if(!d[0])return say(c,"Черновик не найден.");await patch("bot_broadcasts",{id:"eq."+id},{status:"sending"});const us=await get("bot_users",{select:"telegram_user_id,chat_id",is_banned:"eq.false",is_blocked:"eq.false",limit:"10000"});let ok=0,fail=0;for(let i=0;i<us.length;i++){try{await tg("sendMessage",{chat_id:us[i].chat_id,text:d[0].message_text,...(d[0].entities?.length?{entities:d[0].entities}:{})});ok++}catch(e){fail++;if(/blocked|deactivated|chat not found/i.test(String(e)))await patch("bot_users",{telegram_user_id:"eq."+us[i].telegram_user_id},{is_blocked:true})}if(i%20===19)await new Promise(r=>setTimeout(r,1000))}await patch("bot_broadcasts",{id:"eq."+id},{status:"sent",total_count:us.length,success_count:ok,failure_count:fail,finished_at:new Date().toISOString()});await audit(actor,"broadcast_sent",null,{total:us.length,success:ok,failure:fail});await say(c,"✅ Рассылка завершена\n\nВсего: "+us.length+"\nДоставлено: "+ok+"\nОшибок: "+fail)}
async function callback(q:any){const id=Number(q.from.id),c=Number(q.message.chat.id),d=String(q.data||"");await tg("answerCallbackQuery",{callback_query_id:q.id});const a=await admin(id);if(d==="auth:panel")return authPanel(c,id);if(d==="nav:profile")return playerProfile(c,id);if(d==="nav:help")return section(c,"help");if(d==="nav:about")return section(c,"about");if(d==="auth:login"||d==="auth:unlink"){
 const p=await get("profiles",{select:"id,email,telegram_2fa_enabled",telegram_id:"eq."+id,limit:"1"});
 if(!p[0])return say(c,"Telegram не привязан к аккаунту SYNQR.");
 if(d==="auth:unlink"){
  await patch("profiles",{id:"eq."+p[0].id},{telegram_id:null,telegram_2fa_enabled:false});
  await post("telegram_account_activity",{user_id:p[0].id,telegram_user_id:id,event:"telegram_unlinked",details:{source:"telegram_bot"}});
  return say(c,"Telegram отвязан. Двухэтапная проверка через Telegram отключена.");
 }
 if(p[0].telegram_2fa_enabled){
  await post("telegram_account_activity",{user_id:p[0].id,telegram_user_id:id,event:"telegram_login_redirected_to_2fa",details:{source:"telegram_bot"}});
  return say(c,"🔐 Для этого аккаунта включена двухэтапная защита. Войдите на сайте по email и паролю, затем подтвердите вход кодом из этого чата.",{reply_markup:menu([[{text:"Перейти ко входу SYNQR",url:"https://synqr.ru/#/auth/login"}]])});
 }
 const cfg=creds(),rr=await fetch(cfg.u+"/auth/v1/admin/generate_link",{method:"POST",headers:{apikey:cfg.k,Authorization:"Bearer "+cfg.k,"Content-Type":"application/json"},body:JSON.stringify({type:"magiclink",email:p[0].email})});
 const ll=await rr.json(),url=ll.action_link||ll.properties?.action_link;
 if(!rr.ok||!url)throw Error("Не удалось создать ссылку входа");
 await post("telegram_account_activity",{user_id:p[0].id,telegram_user_id:id,event:"telegram_login_link_issued",details:{source:"telegram_bot"}});
 return say(c,"🔐 Одноразовая ссылка входа в SYNQR. Она действует ограниченное время и может быть использована один раз.",{reply_markup:menu([[{text:"Войти в SYNQR",url}]])});
}
if(!a)return say(c,"⛔ Нет доступа.");if(d==="adm:edithelp"){if(a.role!=="owner"||id!==8265904323)return say(c,"⛔ Редактор доступен только владельцу.");return say(c,"✏️ РЕДАКТОР ПРИВЕТСТВИЯ\\n\\n/edit start — изменить приветственное сообщение для всех пользователей.\\nОтправь /edit start, затем новый текст.\\n/cancel — отмена.")}if(d==="adm:stats")return stat(c);if(d==="adm:users")return users(c);if(d==="adm:admins")return admins(c);if(d==="adm:broadcast"){await post("bot_admin_sessions",{telegram_user_id:id,action:"await_broadcast",payload:{}},{on_conflict:"telegram_user_id"});return say(c,"Отправь следующим сообщением текст рассылки. Для отмены /cancel.")}if(d==="adm:mod")return sayPoster(c,"🚫 МОДЕРАЦИЯ","<code>/ban ID</code> — ограничить доступ\n<code>/unban ID</code> — снять блокировку\n<code>/delprofile ID</code> — удалить профиль бота\n<code>/user ID</code> — карточка пользователя");if(d==="adm:logs"){const r=await get("bot_admin_audit",{select:"actor_id,action,target_id,created_at",order:"created_at.desc",limit:"15"});return sayPoster(c,"📜 ЖУРНАЛ ДЕЙСТВИЙ",r.map((x:any)=>"<b>"+esc(x.action)+"</b> · "+(x.target_id||"—")+"\n"+x.created_at).join("\n\n")||"Записей пока нет")}if(d.startsWith("bcsend:"))return doBroadcast(d.slice(7),id,c);if(d.startsWith("bccancel:")){await patch("bot_broadcasts",{id:"eq."+d.slice(9),created_by:"eq."+id},{status:"cancelled"});return say(c,"Рассылка отменена.")}}
async function contentText(key:string,fallback:string){const r=await get("bot_content",{select:"text_content,entities",content_key:"eq."+key,limit:"1"});return r[0]||{text_content:fallback,entities:[]}}
async function welcome(c:number,u:any){const r=await get("bot_content",{select:"*",content_key:"eq.welcome",limit:"1"}),w=r[0];let s:any;if(w?.content_type==="photo")s=await tg("sendPhoto",{chat_id:c,photo:w.file_id,caption:w.text_content||"",...(w.entities?.length?{caption_entities:w.entities}:{})});else if(w?.content_type==="video")s=await tg("sendVideo",{chat_id:c,video:w.file_id,caption:w.text_content||"",...(w.entities?.length?{caption_entities:w.entities}:{})});else {const msg=w?.text_content||"Привет! 👋\nЯ — официальный бот SYNQR.\n1 QR code — whole business ecosystem.";s=await sayPoster(c,"💠 SYNQR",esc(msg));}await db("bot_users","POST",{on_conflict:"telegram_user_id"},{telegram_user_id:u.id,chat_id:c,username:u.username||null,first_name:u.first_name||null,last_name:u.last_name||null,welcome_message_id:s.message_id,welcome_version:w?.version||1,is_blocked:false,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()},"resolution=merge-duplicates,return=representation")}

async function sha256(v:string){const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function authPanel(c:number,id:number){
 const p=await get("profiles",{select:"id,email,telegram_2fa_enabled",telegram_id:"eq."+id,limit:"1"});
 if(!p[0])return sayPoster(c,"🔐 ЗАЩИТА АККАУНТА","Telegram ещё не привязан. Используйте /auth для получения кода привязки.");
 const acts=await get("telegram_account_activity",{select:"event,created_at",user_id:"eq."+p[0].id,order:"created_at.desc",limit:"8"});
 const labels:any={telegram_linked:"Telegram привязан",telegram_unlinked:"Telegram отвязан",login:"Вход в аккаунт",password_login:"Вход по паролю",telegram_2fa_enabled:"Включена Telegram 2FA",telegram_2fa_disabled:"Отключена Telegram 2FA",telegram_login_link_issued:"Создана одноразовая ссылка входа"};
 const recent=acts.map((x:any)=>"• "+(labels[x.event]||x.event)+" · "+new Date(x.created_at).toLocaleString("ru-RU")).join("\n")||"Пока нет записей";
 return sayPoster(c,"🔐 ПАНЕЛЬ АВТОРИЗАЦИИ","Аккаунт: "+esc(p[0].email||"привязан")+"\nTelegram 2FA: "+(p[0].telegram_2fa_enabled?"🟢 включена":"⚪ выключена")+"\n\n<b>Последние действия</b>\n"+esc(recent),[[{text:"🔑 Войти на сайт",callback_data:"auth:login"}],[{text:"🔓 Отвязать Telegram",callback_data:"auth:unlink"}]]);
}

async function section(c:number,key:"profile"|"help"|"about"|"auth"){
 const cfg:any={
  profile:{title:"👤 ПРОФИЛЬ SYNQR",body:"Твой цифровой профиль и активность на платформе.",rows:[[{text:"👤 Открыть профиль",callback_data:"nav:profile"}],[{text:"🔐 Безопасность",callback_data:"auth:panel"}]]},
  help:{title:"🧭 ЦЕНТР ПОМОЩИ",body:"Основные команды и быстрые действия.",rows:[[{text:"👤 Мой профиль",callback_data:"nav:profile"}],[{text:"🔐 Авторизация",callback_data:"auth:panel"}],[{text:"ℹ️ О платформе",callback_data:"nav:about"}]]},
  about:{title:"💠 О ПЛАТФОРМЕ SYNQR",body:"Единая цифровая точка взаимодействия бизнеса и клиентов.\n\n> Один QR-код — целая бизнес-экосистема.",rows:[[{text:"👤 Мой профиль",callback_data:"nav:profile"}],[{text:"🧭 Помощь",callback_data:"nav:help"}]]},
  auth:{title:"🔐 БЕЗОПАСНОСТЬ АККАУНТА",body:"Привяжи Telegram к аккаунту SYNQR и управляй способом входа.\n\n> Код привязки действует 10 минут и используется один раз.",rows:[[{text:"Открыть панель защиты",callback_data:"auth:panel"}],[{text:"👤 Мой профиль",callback_data:"nav:profile"}]]}
 };
 const x=cfg[key];
 return sayPoster(c,x.title,x.body.replace(/> /g,""),x.rows);
}
async function playerProfile(c:number,id:number){
 const p=await get("profiles",{select:"id,full_name,role,created_at,telegram_2fa_enabled",telegram_id:"eq."+id,limit:"1"});
 if(!p[0])return sayPoster(c,"👤 ТВОЙ ПРОФИЛЬ SYNQR","Похоже, Telegram ещё не связан с аккаунтом сайта.\n\n🔗 Чтобы открыть профиль, привяжи аккаунт через /auth.\n\n<blockquote>После привязки здесь появятся данные профиля, бизнес и активность.</blockquote>",[[{text:"🔐 Привязать аккаунт",callback_data:"auth:panel"}],[{text:"🌐 Открыть SYNQR",url:"https://synqr.ru"}]]);
 const [biz,book,review]=await Promise.all([
  get("businesses",{select:"id,name,status",owner_id:"eq."+p[0].id,order:"created_at.desc",limit:"10"}),
  get("bookings",{select:"id,status",client_id:"eq."+p[0].id,limit:"1000"}),
  get("reviews",{select:"id",client_id:"eq."+p[0].id,limit:"1000"})
 ]);
 const role=p[0].role==="BUSINESS"?"Предприниматель":p[0].role==="ADMIN"?"Администратор":p[0].role==="OWNER"?"Владелец":"Клиент";
 const confirmed=book.filter((x:any)=>x.status==="confirmed").length;
 const done=book.filter((x:any)=>x.status==="done").length;
 const lines=biz.length?biz.map((x:any)=>"• <b>"+esc(x.name)+"</b> — "+(x.status==="approved"?"🟢 активен":x.status==="pending"?"🕓 на проверке":x.status==="blocked"?"🚫 заблокирован":"⚪ "+esc(x.status))).join("\n"):"Пока нет бизнес-карточек";
 const date=p[0].created_at?new Date(p[0].created_at).toLocaleDateString("ru-RU"):"—";
 const body="<b>👤 ПРОФИЛЬ SYNQR</b>\n\n<b>"+esc(p[0].full_name||"Пользователь SYNQR")+"</b>\n💠 "+role+"\n🗓 С нами с: "+date+"\n🔐 Защита Telegram: "+(p[0].telegram_2fa_enabled?"🟢 включена":"⚪ выключена")+"\n\n<b>📊 АКТИВНОСТЬ</b>\n📅 Записей: "+book.length+"\n✅ Подтверждено: "+confirmed+"\n🏁 Завершено: "+done+"\n⭐ Отзывов: "+review.length+"\n\n<b>🏢 МОЙ БИЗНЕС</b>\n"+lines+"\n\n<blockquote>Твой SYNQR-профиль всегда под рукой.</blockquote>";
 return sayPoster(c,"👤 ПРОФИЛЬ SYNQR",body.replace("<b>👤 ПРОФИЛЬ SYNQR</b>\n\n",""),[[{text:"🌐 Открыть профиль на сайте",url:"https://synqr.ru/#/profile"}],[{text:"🔐 Безопасность",callback_data:"auth:panel"}],[{text:"🧭 Помощь",callback_data:"nav:help"}]]);
}
function esc(v:unknown){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}

async function issueAuthCode(c:number,id:number,purpose:"link"|"login"="link"){
 const p=await get("profiles",{select:"id",telegram_id:"eq."+id,limit:"1"});
 if(p[0]&&purpose==="link")return authPanel(c,id);
 const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
 await del("telegram_auth_codes",{telegram_user_id:"eq."+id,purpose:"eq."+purpose});
 await post("telegram_auth_codes",{telegram_user_id:id,code_hash:await sha256(code),purpose,expires_at:new Date(Date.now()+10*60*1000).toISOString()});
 await say(c,"🔐 Код SYNQR: "+code+"\n\nВведите его на сайте в разделе Профиль → Безопасность. Код одноразовый, действует 10 минут. Никому его не пересылайте.");
}

async function message(m:any){if(!m?.from?.id||!m?.chat?.id)return;const id=Number(m.from.id),c=Number(m.chat.id),t=typeof m.text==="string"?m.text.trim():"",cmd=t.split(/\s+/)[0].split("@")[0].toLowerCase(),a=await admin(id),known=await get("bot_users",{select:"is_banned",telegram_user_id:"eq."+id,limit:"1"});if(known[0]?.is_banned&&!a)return say(c,"🚫 Доступ к боту ограничен администрацией SYNQR.");if(m.photo?.length&&a?.role==="owner"&&id===8265904323){const ss=await get("bot_admin_sessions",{select:"action",telegram_user_id:"eq."+id,limit:"1"});if(ss[0]?.action==="await_poster"){const photo=m.photo[m.photo.length-1];await post("bot_content",{content_key:"poster_default",content_type:"photo",file_id:photo.file_id,text_content:"SYNQR",entities:[],version:1,updated_by:id,updated_at:new Date().toISOString()},{on_conflict:"content_key"});await del("bot_admin_sessions",{telegram_user_id:"eq."+id});await audit(id,"bot_poster_updated",null,{file_unique_id:photo.file_unique_id});return say(c,"<b>✅ ПОСТЕР ПОДКЛЮЧЁН</b>\nТеперь он будет использоваться в разделах бота.",{parse_mode:"HTML"});}}if(cmd==="/auth")return issueAuthCode(c,id,"link");if(cmd==="/setposter"){if(id!==8265904323||a?.role!=="owner")return say(c,"⛔ Команда доступна только владельцу.");await post("bot_admin_sessions",{telegram_user_id:id,action:"await_poster",payload:{}},{on_conflict:"telegram_user_id"});return say(c,"🖼 <b>ЗАГРУЗКА ПОСТЕРА SYNQR</b>\\n\\nОтправь следующим сообщением изображение. Оно станет единым фоном для разделов бота; названия разделов будут подставляться в подпись автоматически.",{parse_mode:"HTML"});}if(cmd==="/profile"||cmd==="/me")return playerProfile(c,id);if(cmd==="/myid")return say(c,"Твой Telegram ID: "+id);if(cmd==="/start")return welcome(c,m.from);if(cmd==="/help")return section(c,"help");if(cmd==="/about")return section(c,"about");if(cmd==="/emojiid"){const s=m.reply_to_message||m,e=s.entities||s.caption_entities||m.entities||[],ids=e.filter((x:any)=>x.type==="custom_emoji").map((x:any)=>x.custom_emoji_id);return say(c,ids.length?"ID Premium Emoji:\n"+ids.join("\n"):"Не нашёл Premium Emoji. Ответь /emojiid на сообщение с ним.")}if(cmd==="/admin")return a?showAdmin(c,a):say(c,"⛔ Нет доступа.");if(a&&cmd==="/cancel"){await del("bot_admin_sessions",{telegram_user_id:"eq."+id});return say(c,"Действие отменено.")}if(cmd==="/edit"){if(id!==8265904323||a?.role!=="owner")return say(c,"⛔ Редактор доступен только владельцу.");if((t.split(/\s+/)[1]||"").toLowerCase()!=="start")return say(c,"Доступен только редактор приветствия: /edit start");await post("bot_admin_sessions",{telegram_user_id:id,action:"await_edit",payload:{content_key:"welcome"}},{on_conflict:"telegram_user_id"});return say(c,"✏️ Редактируем приветствие /start для всех пользователей.\nОтправь новый текст.\n/cancel — отмена.")}if(a&&["/ban","/unban","/delprofile","/promote","/demote","/user"].includes(cmd)){const n=Number(t.split(/\s+/)[1]);if(!Number.isSafeInteger(n)||n<=0)return say(c,"Укажи ID: "+cmd+" 123456789");if(cmd==="/ban")return ban(id,c,n,true);if(cmd==="/unban")return ban(id,c,n,false);if(cmd==="/delprofile")return delProfile(id,c,n);if(cmd==="/promote")return promote(id,c,n);if(cmd==="/demote")return demote(id,c,n);if(cmd==="/user")return userCard(c,n)}if(a){const s=await get("bot_admin_sessions",{select:"*",telegram_user_id:"eq."+id,limit:"1"});if(s[0]?.action==="await_edit"&&id===8265904323&&a.role==="owner"&&t&&!t.startsWith("/")){const p=s[0].payload||{};if(p.content_key!=="welcome")return say(c,"Неизвестный шаблон. Запусти /edit start заново.");const old=await get("bot_content",{select:"version",content_key:"eq.welcome",limit:"1"});await post("bot_content",{content_key:"welcome",content_type:"text",text_content:t,entities:m.entities||[],version:(old[0]?.version||0)+1,updated_by:id,updated_at:new Date().toISOString()},{on_conflict:"content_key"});await del("bot_admin_sessions",{telegram_user_id:"eq."+id});await audit(id,"bot_template_updated",null,{content_key:"welcome"});return say(c,"✅ Приветствие /start обновлено. Новый текст будет показываться всем пользователям при следующем запуске бота.")}if(s[0]?.action==="await_broadcast"&&t&&!t.startsWith("/")){await del("bot_admin_sessions",{telegram_user_id:"eq."+id});return broadcastDraft(id,c,t,m.entities||[])}}}
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok");if(req.method!=="POST")return reply({ok:true,message:"SYNQR bot online"});try{const s=env("TELEGRAM_WEBHOOK_SECRET"),g=req.headers.get("x-telegram-bot-api-secret-token")||"";if(s.length!==g.length||![...s].every((x,i)=>x===g[i]))return reply({ok:false},401);const u=await req.json();if(!commandsReady){commandsReady=true;EdgeRuntime.waitUntil(tg("setMyCommands",{commands:[
 {command:"start",description:"Запустить SYNQR"},
 {command:"help",description:"Список команд и помощь"},
 {command:"about",description:"О платформе SYNQR"},
 {command:"auth",description:"Привязка Telegram и безопасность аккаунта"},
 {command:"profile",description:"Мой профиль SYNQR"},
 {command:"setposter",description:"Загрузить общий постер (владелец)"},
 {command:"myid",description:"Показать мой Telegram ID"},
 {command:"emojiid",description:"Получить ID Premium Emoji"},
 {command:"admin",description:"Админ-панель (только администраторам)"},
 {command:"user",description:"Карточка пользователя (админ)"},
 {command:"ban",description:"Блокировка пользователя (админ)"},
 {command:"unban",description:"Снять блокировку (админ)"},
 {command:"delprofile",description:"Удалить профиль бота (админ)"},
 {command:"promote",description:"Назначить администратора (владелец)"},
 {command:"demote",description:"Снять права администратора (владелец)"},
 {command:"edit",description:"Редактировать приветствие (владелец)"},
 {command:"cancel",description:"Отменить действие (админ)"}
 ]}).catch(e=>{commandsReady=false;console.error("setMyCommands",e)}))}if(u.message)await message(u.message);else if(u.callback_query)await callback(u.callback_query);return reply({ok:true})}catch(e){console.error("SYNQR bot",e);return reply({ok:false,error:"internal"},500)}});
