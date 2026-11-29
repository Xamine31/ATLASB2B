// NATBEDS · restricted, read-only RateHawk health probe.
// This function NEVER initiates prebook, booking, cancellation or payment.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: {...cors,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'},
});
const safeMessage = (s: unknown) => String(s ?? 'Unknown error').slice(0,240);
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers:cors});
  if (req.method !== 'POST') return json({error:'Method not allowed'},405);
  const auth = req.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return json({error:'Unauthorized'},401);
  const url = Deno.env.get('SUPABASE_URL') || '';
  const anon = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const adminKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!url || !anon || !adminKey) return json({error:'Supabase environment incomplete'},500);
  const userClient = createClient(url, anon, {global:{headers:{Authorization:auth}}});
  const {data:session,error:sessionError} = await userClient.auth.getUser(auth.slice(7));
  if (sessionError || !session.user) return json({error:'Unauthorized'},401);
  const {data:profile,error:roleError} = await userClient.from('profiles').select('role').eq('id',session.user.id).single();
  if (roleError || profile?.role !== 'admin') return json({error:'Forbidden'},403);

  const db = createClient(url,adminKey);
  const keyId = Deno.env.get('RATEHAWK_KEY_ID') || '';
  const keySecret = Deno.env.get('RATEHAWK_KEY_SECRET') || '';
  const endpoint = Deno.env.get('RATEHAWK_HEALTH_URL') || '';
  const environment = (Deno.env.get('RATEHAWK_ENV') || 'non défini').slice(0,32);
  let connected = false;
  let message = 'Identifiants RateHawk non configurés dans les secrets Supabase.';
  let response_ms: number | null = null;
  let errorCode = '';

  if (keyId && keySecret && !endpoint) {
    message = 'Identifiants présents, mais aucune URL de contrôle RateHawk non destructif n’est configurée.';
  } else if (keyId && keySecret && endpoint) {
    try {
      const target = new URL(endpoint);
      if(target.protocol !== 'https:' || !['api.ratehawk.com','api-sandbox.ratehawk.com'].includes(target.hostname) || /(?:book|prebook|order|cancel|payment)/i.test(target.pathname)) {
        throw new Error('URL de diagnostic refusée : endpoint HTTPS GET sûr requis sur le domaine officiel RateHawk.');
      }
      const started = Date.now();
      const response = await fetch(target,{method:'GET',headers:{Authorization:'Basic '+btoa(keyId+':'+keySecret),Accept:'application/json'},signal:AbortSignal.timeout(7000),redirect:'error'});
      response_ms = Date.now()-started;
      connected = response.ok;
      message = connected?'Sonde de connexion RateHawk réussie.':'La sonde RateHawk a répondu avec le code HTTP '+response.status+'.';
      if(!connected)errorCode='HTTP_'+response.status;
    } catch (e) {message='Contrôle RateHawk impossible : '+safeMessage(e instanceof Error?e.message:e);errorCode='PROBE_ERROR';}
  }
  // Administrative log: status only, never passwords, raw provider responses or PII.
  await db.from('api_health_events_v10').insert({provider:'ratehawk',connected,environment,response_ms,error_code:errorCode||null,message,checked_by:session.user.id});
  const {data:history} = await db.from('api_health_events_v10').select('created_at,error_code,message').eq('provider','ratehawk').eq('connected',false).order('created_at',{ascending:false}).limit(8);
  return json({connected,environment,response_ms,message,recent_errors:(history||[]).map(x=>({code:x.error_code||'NOT_CONFIGURED',message:x.message,date:x.created_at}))});
});
