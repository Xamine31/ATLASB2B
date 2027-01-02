import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
const allowed=(u:URL)=>u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&(
 u.hostname==='maps.app.goo.gl'||(u.hostname==='goo.gl'&&u.pathname.startsWith('/maps/'))||
 (u.hostname==='www.google.com'&&/^\/maps(?:\/|$)/.test(u.pathname)&&!u.pathname.startsWith('/maps/embed'))||
 u.hostname==='maps.google.com');
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 if(req.method!=='POST')return reply({error:'Method'},405);
 const auth=req.headers.get('authorization')||'';
 const db=createClient(Deno.env.get('SUPABASE_URL')||'',Deno.env.get('SUPABASE_ANON_KEY')||'',{global:{headers:{Authorization:auth}}});
 const {data:{user}}=await db.auth.getUser();if(!user)return reply({error:'Unauthorized'},401);
 const {data:p}=await db.from('profiles').select('role').eq('id',user.id).maybeSingle();
 if(!['admin','dmc'].includes(p?.role))return reply({error:'Forbidden'},403);
 try{
  const {url}=await req.json();if(typeof url!=='string'||url.length>4096)return reply({error:'Invalid URL'},400);
  let u=new URL(url);if(!allowed(u)||!['maps.app.goo.gl','goo.gl'].includes(u.hostname))return reply({error:'Invalid short link'},400);
  for(let i=0;i<5;i++){
   // Never follow an arbitrary redirect; do not download page content.
   const response=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(6000),headers:{'User-Agent':'NATSTAY map link resolver'}});
   const next=response.headers.get('location');await response.body?.cancel();
   if(!next||response.status<300||response.status>=400)break;
   const dest=new URL(next,u);if(!allowed(dest))return reply({url:u.href,resolved:false});
   u=dest;
   if(['www.google.com','maps.google.com'].includes(u.hostname))return reply({url:u.href,resolved:true});
  }
  return reply({url:u.href,resolved:false});
 }catch{return reply({error:'Unable to resolve'},422)}
});
