import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const env=(k:string)=>Deno.env.get(k)||'';
Deno.serve(async req=>{
 const secret=env('NATBEDS_WEBHOOK_SECRET');
 if(req.method!=='POST'||!secret||req.headers.get('x-natbeds-webhook-token')!==secret)return new Response('Forbidden',{status:403});
 const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'));
 const recent=new Date(Date.now()-23*3600000).toISOString();
 const [{data:n,error:ne},{data:v,error:ve}]=await Promise.all([
 db.from('notification_outbox_v12').select('id').in('status',['pending','failed']).lt('attempts',6).gte('created_at',recent).order('created_at').limit(8),
 db.from('voucher_outbox_v11').select('booking_id').in('status',['pending','failed']).lt('attempts',6).gte('created_at',recent).order('created_at').limit(4)
 ]);
 if(ne||ve)return new Response('Queue error',{status:500});
 const send=async(fn:string,record:unknown)=>{try{return (await fetch(env('SUPABASE_URL')+'/functions/v1/'+fn,{method:'POST',headers:{'Content-Type':'application/json','x-natbeds-webhook-token':secret},body:JSON.stringify({record}),signal:AbortSignal.timeout(20000)})).ok}catch{return false}};
 const result=await Promise.all([...(n||[]).map(r=>send('send-notifications-v12',r)),...(v||[]).map(r=>send('dispatch-voucher',r))]);
 return Response.json({attempted:result.length,ok:result.filter(Boolean).length});
});
