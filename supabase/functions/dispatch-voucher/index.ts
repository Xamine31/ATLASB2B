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
  const {data:b,error:bookingError}=await sb.from('booking_requests').select('id,status,agency_id,hotel_id,guest_name,checkin,checkout,room_name,board,room_count,confirmation_code_v11').eq('id',bookingId).single();
  if(bookingError||b?.status!=='confirmed')return response({error:'Réservation non confirmée'},409);
  const [{data:agency},{data:hotel},{data:owners}]=await Promise.all([
   sb.from('agencies').select('name,logo_url_v11').eq('id',b.agency_id).single(),
   sb.from('hotels').select('name,address,city,country').eq('id',b.hotel_id).single(),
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
  page.drawText('HOTEL BOOKING VOUCHER',{x:41,y:762,font,size:11,color:rgb(.92,.8,.42)});
  let y=699;const line=(label:string,value:unknown)=>{
   const safe=clean(value);page.drawText(clean(label),{x:42,y,font,size:10,color:rgb(.37,.45,.52)});
   const chunks=safe.match(/.{1,55}(?:\s|$)/g)||[safe];
   for(const chunk of chunks.slice(0,2)){page.drawText(chunk.trim(),{x:205,y,font:bold,size:10,color:rgb(.06,.17,.29)});y-=15;}
   y-=10;
  };
  line('Agency',agency?.name);line('Confirmation',b.confirmation_code_v11||('NAT-'+b.id.slice(0,8).toUpperCase()));
  line('Booking reference',b.id);line('Hotel',hotel?.name);line('Hotel address',[hotel?.address,hotel?.city,hotel?.country].filter(Boolean).join(', '));
  line('Main guest',b.guest_name);line('Check-in',b.checkin);line('Check-out',b.checkout);line('Room',b.room_name);line('Board',b.board);line('Rooms',b.room_count);
  const guestList=Array.isArray(details?.guests)?details.guests:[];
  if(guestList.length)line('Occupants',guestList.map((g:any)=>[g.first_name,g.last_name].filter(Boolean).join(' ')).join(' / '));
  if(details?.nationality)line('Nationality',details.nationality);
  if(details?.contact_phone)line('Contact phone',details.contact_phone);
  // The supplier's specific cancellation conditions take precedence; do not promise unverified refund terms.
  const terms=['Present this voucher and valid travel identification on arrival.',
   'Check-in/out times, local taxes, deposits and supplements follow hotel policies.',
   'Special requests are subject to hotel confirmation.',
   'Cancellation / refunds follow the confirmed rate and supplier conditions.',
   'Contact the booking agency before changing the stay or making new payments.'];
  y=Math.max(y-2,127);if(y<200)y=200;
  page.drawRectangle({x:35,y:y+8,width:525,height:15,color:rgb(.93,.96,.99)});
  page.drawText('IMPORTANT INFORMATION',{x:42,y:y+12,font:bold,size:10,color:rgb(.06,.2,.35)});
  terms.forEach((text,i)=>page.drawText(text,{x:42,y:y-10-i*17,font,size:9,color:rgb(.39,.43,.48)}));
  page.drawText('Reservation made via NATBEDS',{x:42,y:40,font,size:9,color:rgb(.39,.43,.48)});
  const bytes=await pdf.save();const path=`${b.agency_id}/${b.id}.pdf`;
  const {error:storageError}=await sb.storage.from('natbeds-vouchers').upload(path,bytes,{contentType:'application/pdf',upsert:true});
  if(storageError)throw storageError;
  const base64=btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(''));
  // Envoyer séparément pour ne pas révéler les adresses des autres destinataires.
  for(const recipient of recipients){
   const idempotency=`natbeds-${b.id}-${recipient.replace(/[^a-z0-9]/gi,'_')}`.slice(0,200);
   const mail=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resend}`,'Content-Type':'application/json','Idempotency-Key':idempotency},body:JSON.stringify({from:sender,to:[recipient],subject:`NATBEDS - Voucher confirmé ${b.confirmation_code_v11||b.id.slice(0,8)}`,html:`<p>La réservation à ${clean(hotel?.name)} est confirmée.</p><p>Vous trouverez le bon de réservation PDF en pièce jointe.</p>`,attachments:[{filename:`NATBEDS_${b.id.slice(0,8)}.pdf`,content:base64}]})});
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
