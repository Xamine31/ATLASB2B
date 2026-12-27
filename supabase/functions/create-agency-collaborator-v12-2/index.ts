import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const url=Deno.env.get('SUPABASE_URL')||'';
const anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'86400','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type, x-supabase-api-version','Content-Type':'application/json'};
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(request)=>{
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(request.method!=='POST')return response({error:'Méthode non autorisée'},405);
 try{
  const jwt=request.headers.get('Authorization')?.replace(/^Bearer\s+/i,'');if(!jwt)return response({error:'Authentification requise'},401);
  const userClient=createClient(url,anon,{global:{headers:{Authorization:`Bearer ${jwt}`}}});
  const {data:auth,error:authError}=await userClient.auth.getUser(jwt);
  if(authError||!auth.user)return response({error:'Session non valide'},401);
  const admin=createClient(url,service);
  const {data:profile,error:profileError}=await admin.from('profiles').select('role,agency_id,agency_member_role_v11').eq('id',auth.user.id).single();
  if(profileError||profile?.role!=='agency'||profile.agency_member_role_v11!=='manager')return response({error:'Responsable agence requis'},403);
  const {data:agency}=await admin.from('agencies').select('approved').eq('id',profile.agency_id).single();
  if(!agency?.approved)return response({error:'Agence non approuvée'},403);
  const {data:members,error:membersError}=await admin.from('profiles').select('id').eq('agency_id',profile.agency_id);
  if(membersError)throw membersError;
  if((members||[]).length>=5)return response({error:'Limite de cinq comptes atteinte'},409);
  const input=await request.json();const email=String(input.email||'').trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return response({error:'Adresse email incorrecte'},400);
  const bytes=crypto.getRandomValues(new Uint8Array(32));const token=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  const {data:invite,error:inviteError}=await admin.rpc('register_agency_invite_v11',{p_agency:profile.agency_id,p_email:email,p_token_hash:hash});
  if(inviteError)throw inviteError;
  const redirect=(Deno.env.get('NATBEDS_SITE_URL')||'').replace(/\/$/,'');
  // Generate a one-use temporary secret. Never store or log it; display only in the creator's current session.
  const random=crypto.getRandomValues(new Uint8Array(24));
  const temporaryPassword=Array.from(random,b=>b.toString(16).padStart(2,'0')).join('')+'!aA9';
  const {error:sendError}=await admin.auth.admin.createUser({email,password:temporaryPassword,email_confirm:true,user_metadata:{account_type:'agency',agency_invite_token:token,name:email.split('@')[0]}});
  if(sendError){await admin.from('agency_invites_v11').delete().eq('id',invite);throw sendError;}
  return response({ok:true,temporary_password:temporaryPassword});
 }catch(error){return response({error:error instanceof Error?error.message:'Erreur d’invitation'},500)}
});
