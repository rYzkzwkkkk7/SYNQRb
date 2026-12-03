import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(x:unknown,s=200)=>new Response(JSON.stringify(x),{status:s,headers:cors});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")!; const secretSet=Deno.env.get("SUPABASE_SECRET_KEYS"); let key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY"); if(!key&&secretSet){const parsed=JSON.parse(secretSet);key=parsed.default||Object.values(parsed)[0] as string;}
  const auth=req.headers.get("Authorization")||"",token=auth.replace(/^Bearer\s+/i,"");
  if(!url||!key||!token)return reply({error:"Authentication required"},401);
  const admin=createClient(url,key,{auth:{persistSession:false}});
  const {data:{user:actor},error:authError}=await admin.auth.getUser(token);
  if(authError||!actor)return reply({error:"Invalid session"},401);
  const {userId}=await req.json(); const target=String(userId||actor.id);
  if(!/^[0-9a-f-]{36}$/i.test(target))return reply({error:"Invalid account id"},400);
  const caller=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false}});
  const {error:deleteError}=await caller.rpc("delete_synqr_account",{p_target_user:target});
  if(deleteError)return reply({error:deleteError.message},403);
  const {error:authDeleteError}=await admin.auth.admin.deleteUser(target);
  if(authDeleteError)return reply({error:"Account data removed; authentication cleanup needs retry: "+authDeleteError.message},500);
  return reply({ok:true,deleted_user_id:target});
 }catch(e){return reply({error:e instanceof Error?e.message:"Unexpected server error"},500)}
});
