import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {PDFDocument,StandardFonts,rgb} from 'https://esm.sh/pdf-lib@1.17.1';
const url=Deno.env.get('SUPABASE_URL')||'';
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const expected=Deno.env.get('NATBEDS_WEBHOOK_SECRET')||'';
const sender=Deno.env.get('NATBEDS_EMAIL_FROM')||'';
const resend=Deno.env.get('RESEND_API_KEY')||'';
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const clean=(input:unknown)=>String(input||'').normalize('NFKD').replace(/[^\x20-\x7E]/g,'').slice(0,160);
Deno.serve(async(request)=>{
 if(request.method!=='POST')return response({error:'Méthode non autorisée'},405);
 // La fonction ne peut être appelée que par un webhook Supabase avec son secret propre.
 if(!expected||request.headers.get('x-natbeds-webhook-token')!==expected)return response({error:'Accès interdit'},403);
 if(!resend||!sender||!url||!key)return response({error:'Service email non configuré'},503);
 let payload: any={};
 try{
  payload=await request.json();const bookingId=payload.record?.booking_id||payload.booking_id;
  if(!bookingId)return response({error:'Réservation manquante'},400);
  const sb=createClient(url,key);
  const {data:claimed,error:claimError}=await sb.rpc('claim_voucher_v11',{p_booking:bookingId});
  if(claimError)throw claimError;
  if(!claimed)return response({ok:true,already_processed:true});
  const {data:b,error:bookingError}=await sb.from('booking_requests').select('id,status,agency_id,hotel_id,guest_name,checkin,checkout,room_name,board,room_count,confirmation_code_v11,fare_type_v11,price_snapshot').eq('id',bookingId).single();
  if(bookingError||b?.status!=='confirmed')return response({error:'Réservation non confirmée'},409);
  const [{data:agency},{data:hotel},{data:owners}]=await Promise.all([
   sb.from('agencies').select('name,logo_url_v11').eq('id',b.agency_id).single(),
   sb.from('hotels').select('name,address,city,country,checkin_start_time,checkin_end_time,checkout_start_time,checkout_end_time,time_zone,refundable_cancel_hours_v12_3').eq('id',b.hotel_id).single(),
   sb.from('profiles').select('email,avatar_url,display_name').eq('agency_id',b.agency_id).eq('agency_member_role_v11','manager').limit(1)
  ]);
  const {data:details}=await sb.from('booking_guest_details_v8').select('guests,nationality,contact_email,contact_phone').eq('booking_id',b.id).maybeSingle();
  const email=owners?.[0]?.email;
  if(!email)throw Error('Adresse email du responsable agence absente');
  const {data:hotelOwner}=await sb.from('hotels').select('dmc_id').eq('id',b.hotel_id).single();
  let otherRecipients:string[]=[];
  if(hotelOwner?.dmc_id){const {data:partners}=await sb.from('profiles').select('email').eq('dmc_id',hotelOwner.dmc_id).eq('role','dmc');otherRecipients=(partners||[]).map((x:any)=>x.email).filter(Boolean)}
  else{const {data:admins}=await sb.from('profiles').select('email').eq('role','admin');otherRecipients=(admins||[]).map((x:any)=>x.email).filter(Boolean)}
  const recipients=[...new Set([email,...otherRecipients])];
  const pdf=await PDFDocument.create();const page=pdf.addPage([595,842]);const font=await pdf.embedFont(StandardFonts.Helvetica);const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawRectangle({x:0,y:744,width:595,height:98,color:rgb(0.03,0.17,0.33)});
  const embedLogo=async(address:string)=>{try{const r=await fetch(address);if(!r.ok)return null;const data=await r.arrayBuffer();const type=r.headers.get('content-type')||'';return type.includes('png')||address.endsWith('.png')?await pdf.embedPng(data):type.includes('jpeg')||address.endsWith('.jpg')?await pdf.embedJpg(data):null}catch{return null}};
  const company=agency?.logo_url_v11?await embedLogo(agency.logo_url_v11):null;
  if(company)page.drawImage(company,{x:40,y:764,width:135,height:54});
  else page.drawText(clean(agency?.name||'AGENCE'),{x:40,y:784,font:bold,size:20,color:rgb(1,1,1)});
  page.drawText('HOTEL BOOKING VOUCHER / BON DE RESERVATION',{x:41,y:762,font,size:11,color:rgb(.92,.8,.42)});
  let y=699;const line=(label:string,value:unknown)=>{
   const safe=clean(value);page.drawText(clean(label),{x:42,y,font,size:10,color:rgb(.37,.45,.52)});
   const chunks=safe.match(/.{1,55}(?:\s|$)/g)||[safe];
   for(const chunk of chunks.slice(0,2)){page.drawText(chunk.trim(),{x:205,y,font:bold,size:10,color:rgb(.06,.17,.29)});y-=15;}
   y-=10;
  };
  line('Agency / Agence',agency?.name);line('Confirmation',b.confirmation_code_v11||('NAT-'+b.id.slice(0,8).toUpperCase()));
  line('Booking reference / Reference',b.id);line('Hotel / Etablissement',hotel?.name);line('Hotel address / Adresse',[hotel?.address,hotel?.city,hotel?.country].filter(Boolean).join(', '));
  line('Guest / Voyageur',b.guest_name);line('Check-in / Arrivee',b.checkin);line('Check-out / Depart',b.checkout);line('Check-in hours / Horaires',`${String(hotel?.checkin_start_time||'14:00').slice(0,5)}-${String(hotel?.checkin_end_time||'23:59').slice(0,5)} (${hotel?.time_zone||'UTC'})`);line('Check-out hours / Horaires',`${String(hotel?.checkout_start_time||'07:00').slice(0,5)}-${String(hotel?.checkout_end_time||'12:00').slice(0,5)}`);line('Room / Chambre',b.room_name);line('Board / Pension',b.board);line('Rooms / Chambres',b.room_count);
  const guestList=Array.isArray(details?.guests)?details.guests:[];
  if(guestList.length)line('Occupants',guestList.map((g:any)=>[g.first_name,g.last_name].filter(Boolean).join(' ')).join(' / '));
  if(details?.nationality)line('Nationality',details.nationality);
  if(details?.contact_phone)line('Contact phone',details.contact_phone);
  // Bilingual contractual overview: never invent unverified extra charges.
  const termsPage=pdf.addPage([595,842]);
  termsPage.drawRectangle({x:0,y:764,width:595,height:78,color:rgb(.03,.17,.33)});
  termsPage.drawText('TERMS AND CONDITIONS / CONDITIONS DU SEJOUR',{x:42,y:795,font:bold,size:15,color:rgb(1,1,1)});
  const cancellation=b.fare_type_v11==='nonrefundable'
   ?'Non-refundable rate / Tarif non remboursable. Supplier and statutory exceptions remain applicable.'
   :`Free cancellation up to ${b.price_snapshot?.refundable_cancel_hours??hotel?.refundable_cancel_hours_v12_3??48}h before check-in / Annulation sans frais jusqu a ${b.price_snapshot?.refundable_cancel_hours??hotel?.refundable_cancel_hours_v12_3??48}h avant arrivee.`;
  const deadline=b.price_snapshot?.cancel_deadline_utc;
  const terms=[cancellation,...(deadline?[`Cancellation cut-off (UTC) / Limite (UTC): ${clean(deadline)}`]:[]),
   'Present this voucher and valid ID / Presenter ce voucher et une piece d identite.',
   'Only listed room, dates and board are included / Seules les prestations indiquees sont incluses.',
   'Local taxes, deposits, incidentals may be due / Taxes, cautions et extras peuvent etre dus sur place.',
   'Early check-in and special requests are not guaranteed / Demandes speciales sous reserve.',
   'Changes and cancellations via the issuing agency / Modifications et annulations via l agence.',
   'Contractual supplier conditions take precedence / Les conditions confirmees du fournisseur prevalent.'];
  let ty=720;for(const term of terms){const words=clean(term).split(/\s+/);let part='';for(const word of words){if((part+' '+word).length>90){termsPage.drawText(part,{x:42,y:ty,font,size:9,color:rgb(.15,.26,.38)});ty-=16;part=word}else part=part?part+' '+word:word}if(part){termsPage.drawText(part,{x:42,y:ty,font,size:9,color:rgb(.15,.26,.38)});ty-=25}}
  termsPage.drawText('Booking processed via NATBEDS / Reservation effectuee via NATBEDS',{x:42,y:40,font,size:9,color:rgb(.39,.43,.48)});
  page.drawText('Booking processed via NATBEDS / Reservation effectuee via NATBEDS',{x:42,y:40,font,size:9,color:rgb(.39,.43,.48)});
  const bytes=await pdf.save();const path=`${b.agency_id}/${b.id}.pdf`;
  const {error:storageError}=await sb.storage.from('natbeds-vouchers').upload(path,bytes,{contentType:'application/pdf',upsert:true});
  if(storageError)throw storageError;
  const base64=btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
  // Envoyer séparément pour ne pas révéler les adresses des autres destinataires.
  for(const recipient of recipients){
   const idempotency=`natbeds-${b.id}-${recipient.replace(/[^a-z0-9]/gi,'_')}`.slice(0,200);
   const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resend}`,'Content-Type':'application/json','Idempotency-Key':idempotency},body:JSON.stringify({from:sender,to:[recipient],subject:`NATBEDS - Voucher confirmé ${b.confirmation_code_v11||b.id.slice(0,8)}`,html:`<p>La réservation à ${clean(hotel?.name)} est confirmée. Votre voucher est en pièce jointe.</p><p>Booking confirmed at ${clean(hotel?.name)}. Your voucher is attached.</p>`,attachments:[{filename:`NATBEDS_${b.id.slice(0,8)}.pdf`,content:base64}]})});
   if(!mail.ok)throw Error(`Service mail : ${mail.status}`);
  }
  await sb.from('voucher_outbox_v11').update({status:'sent',delivered_at:new Date().toISOString(),last_error:null}).eq('booking_id',b.id);
  return response({ok:true});
 }catch(error){
  const id=payload.record?.booking_id||payload.booking_id;
  if(id){const sb=createClient(url,key);await sb.from('voucher_outbox_v11').update({status:'failed',last_error:String(error).slice(0,400)}).eq('booking_id',id)}
  return response({error:error instanceof Error?error.message:'Échec du voucher'},500);
 }
});
