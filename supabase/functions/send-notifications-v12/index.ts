import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const env=(k:string)=>Deno.env.get(k)||'';
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const htmlEscape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
const templates:Record<string,{subject:string,body:(p:Record<string,unknown>)=>string}>={
 signup_received:{subject:'NATBEDS · Inscription reçue',body:p=>`Bonjour ${htmlEscape(p.name)}, votre inscription a bien été enregistrée. Votre compte est en attente de validation par un administrateur.`},
 signup_admin:{subject:'NATBEDS · Nouveau compte à valider',body:p=>`Un compte ${htmlEscape(p.role)} est en attente : ${htmlEscape(p.name)} (${htmlEscape(p.email)}). Connectez-vous à NATBEDS pour prendre une décision.`},
 account_approved:{subject:'NATBEDS · Votre compte est activé',body:p=>`Votre compte ${htmlEscape(p.company)} est approuvé. Vous pouvez désormais accéder aux services NATBEDS.`},
 booking_pending:{subject:'NATBEDS · Demande de réservation reçue',body:p=>`La demande ${htmlEscape(p.booking)} a été enregistrée pour le séjour du ${htmlEscape(p.checkin)} au ${htmlEscape(p.checkout)}. Elle attend la confirmation du partenaire concerné.`},
 booking_cancelled:{subject:'NATBEDS · Réservation annulée ou refusée',body:p=>`Le dossier ${htmlEscape(p.booking)} est au statut ${htmlEscape(p.status)}. Consultez NATBEDS pour les informations et mouvements financiers associés.`},
};
const localized:Record<string,Record<string,{subject:string,body:(p:Record<string,unknown>)=>string}>>={
 en:{
  signup_received:{subject:'NATBEDS · Registration received',body:p=>`Hello ${htmlEscape(p.name)}, your registration has been received and is awaiting administrator approval.`},
  signup_admin:{subject:'NATBEDS · Account awaiting approval',body:p=>`New ${htmlEscape(p.role)} account: ${htmlEscape(p.name)} (${htmlEscape(p.email)}). Sign in to review.`},
  account_approved:{subject:'NATBEDS · Account approved',body:p=>`Your ${htmlEscape(p.company)} account is active. You may now access NATBEDS.`},
  booking_pending:{subject:'NATBEDS · Booking request pending',body:p=>`Booking request ${htmlEscape(p.booking)} for ${htmlEscape(p.checkin)} – ${htmlEscape(p.checkout)} is pending confirmation.`},
  booking_cancelled:{subject:'NATBEDS · Booking cancelled / rejected',body:p=>`Booking ${htmlEscape(p.booking)} has status ${htmlEscape(p.status)}. Review NATBEDS for details.`},
 },
 ar:{
  signup_received:{subject:'NATBEDS · تم استلام طلب التسجيل',body:p=>`مرحباً ${htmlEscape(p.name)}، استلمنا طلب التسجيل وهو بانتظار موافقة المسؤول.`},
  signup_admin:{subject:'NATBEDS · حساب ينتظر الموافقة',body:p=>`حساب جديد ${htmlEscape(p.role)}: ${htmlEscape(p.name)} (${htmlEscape(p.email)}). يرجى مراجعة الطلب.`},
  account_approved:{subject:'NATBEDS · تم تفعيل الحساب',body:p=>`تمت الموافقة على حساب ${htmlEscape(p.company)} ويمكنك الدخول إلى NATBEDS.`},
  booking_pending:{subject:'NATBEDS · طلب حجز قيد الانتظار',body:p=>`طلب الحجز ${htmlEscape(p.booking)} للفترة من ${htmlEscape(p.checkin)} إلى ${htmlEscape(p.checkout)} ينتظر التأكيد.`},
  booking_cancelled:{subject:'NATBEDS · إلغاء أو رفض الحجز',body:p=>`الحجز ${htmlEscape(p.booking)} أصبح في الحالة ${htmlEscape(p.status)}. راجع NATBEDS للمزيد.`},
 }
};
Deno.serve(async(request)=>{
 if(request.method!=='POST')return json({error:'Méthode non autorisée'},405);
 if(!env('NATBEDS_WEBHOOK_SECRET')||request.headers.get('x-natbeds-webhook-token')!==env('NATBEDS_WEBHOOK_SECRET'))return json({error:'Interdit'},403);
 if(!env('RESEND_API_KEY')||!env('NATBEDS_EMAIL_FROM'))return json({error:'Resend non configuré'},503);
 let rowId:string|undefined;
 try{
  const payload=await request.json();rowId=payload.record?.id||payload.id;if(!rowId)return json({error:'Identifiant manquant'},400);
  const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'));
  const {data:claimed,error:claimError}=await db.rpc('claim_notification_v12',{p_id:rowId});if(claimError)throw claimError;
  if(!claimed)return json({ok:true,already_processed:true});
  const {data:row,error}=await db.from('notification_outbox_v12').select('event_type,recipient_email,payload').eq('id',rowId).single();if(error)throw error;
  // Une demande devenue instantanément confirmée ne doit jamais provoquer un email « en attente ».
  if(row.event_type==='booking_pending'&&row.payload?.booking){
   const {data:booking}=await db.from('booking_requests').select('status').eq('id',row.payload.booking).maybeSingle();
   if(booking?.status!=='pending'){
    await db.from('notification_outbox_v12').update({status:'sent',sent_at:new Date().toISOString(),last_error:'Statut modifié avant envoi ; email en attente ignoré'}).eq('id',rowId);
    return json({ok:true,skipped:true});
   }
  }
  const {data:recipient}=await db.from('profiles').select('preferred_language').eq('email',row.recipient_email).maybeSingle();
  const locale=['fr','en','ar'].includes(recipient?.preferred_language)?recipient.preferred_language:'fr';
  const t=localized[locale]?.[row.event_type]||templates[row.event_type];if(!t)throw Error('Modèle email inconnu');
  const text=t.body(row.payload||{});
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env('RESEND_API_KEY')}`,'Content-Type':'application/json'},body:JSON.stringify({from:env('NATBEDS_EMAIL_FROM'),to:[row.recipient_email],subject:t.subject,html:`<div lang="${locale}" dir="${locale==='ar'?'rtl':'ltr'}" style="font-family:Arial,sans-serif;max-width:620px;margin:auto"><h2 style="color:#173F68">NATBEDS</h2><p>${text}</p><p style="color:#667085">NATBEDS · B2B Hotel Booking</p></div>`})});
  if(!response.ok)throw Error(`Resend HTTP ${response.status}`);
  await db.from('notification_outbox_v12').update({status:'sent',sent_at:new Date().toISOString(),last_error:null}).eq('id',rowId);
  return json({ok:true});
 }catch(error){if(rowId){const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'));await db.from('notification_outbox_v12').update({status:'failed',last_error:String(error).slice(0,400)}).eq('id',rowId)}return json({error:String(error)},500)}
});
