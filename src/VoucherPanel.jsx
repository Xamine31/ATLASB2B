import React,{useEffect,useState} from 'react';
import {FileText,Download,Receipt} from 'lucide-react';
import {supabase} from './supabase';
import {jsPDF} from 'jspdf';

// Les documents sont accessibles au seul périmètre du dossier confirmé.
// La fonction SQL vérifie le rôle (agence émettrice, DMC propriétaire ou admin).
export default function VoucherPanel({booking,profile,fail}){
 const [loading,setLoading]=useState('');
 useEffect(()=>{setLoading('')},[booking?.id]);
 if(!booking||booking.status!=='confirmed')return null;
 const getInfo=async(invoice=false)=>{
  if(invoice){const {error}=await supabase.rpc('natstay_ensure_invoice',{p_booking:booking.id});if(error)throw error}
  const {data,error}=await supabase.rpc('natstay_booking_document_data',{p_booking:booking.id});
  if(error)throw error;return data;
 };
 const imageData=async(src)=>{try{if(!src)return null;const res=await fetch(src);if(!res.ok)return null;const blob=await res.blob();const img=new Image();const obj=URL.createObjectURL(blob);await new Promise((ok,bad)=>{img.onload=ok;img.onerror=bad;img.src=obj});const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0);URL.revokeObjectURL(obj);return canvas.toDataURL('image/png')}catch{return null}};
 const create=async(type)=>{setLoading(type);try{
  const data=await getInfo(type==='invoice');const hotel=data.hotel||{},agency=data.agency||{},details=data.guests||{},inv=data.invoice;
  if(type==='invoice'&&!inv)throw Error('La facture ne peut pas être émise. Contactez l’administrateur.');
  const doc=new jsPDF('p','mm','a4');doc.setProperties({title:type==='invoice'?'NATSTAY - Facture':'NATSTAY - Voucher',author:'NATSTAY',creator:'NATSTAY'});
  const fmt=v=>String(v??'—');
  const block=(heading,y)=>{doc.setFillColor(239,245,251);doc.roundedRect(14,y-5,182,10,2,2,'F');doc.setFont('helvetica','bold');doc.setTextColor(20,61,103);doc.setFontSize(10);doc.text(heading,18,y+1)};
  const item=(label,val,y)=>{doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(85,104,121);doc.text(label,18,y);doc.setFont('helvetica','bold');doc.setTextColor(24,43,65);const lines=doc.splitTextToSize(fmt(val),119);doc.text(lines,76,y);return y+Math.max(7,lines.length*4.5+2)};
  const pages=()=>{const n=doc.internal.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setDrawColor(224,233,240);doc.line(14,282,196,282);doc.setTextColor(95,112,131);doc.setFontSize(8);doc.text('Émis via NATSTAY / Issued through NATSTAY',15,289);doc.text(`${i} / ${n}`,182,289)}};
  doc.setFillColor(8,41,79);doc.rect(0,0,210,48,'F');doc.setFillColor(230,173,54);doc.rect(0,47,210,1.3,'F');
  if(type==='voucher'){
   const logo=await imageData(agency.logo_url_v11);if(logo){doc.setFillColor(255,255,255);doc.roundedRect(13,9,54,30,3,3,'F');doc.addImage(logo,'PNG',16,11,48,26)}
   doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);doc.setFontSize(16);doc.text(doc.splitTextToSize(agency.name||'Agence',115),logo?75:15,20);
   doc.setFontSize(10);doc.text('BON DE RESERVATION / HOTEL VOUCHER',logo?75:15,32);
   let y=63;block('ETABLISSEMENT & SEJOUR / HOTEL & STAY',y);y+=14;
   for(const [a,b] of [['Etablissement / Hotel',hotel.name],['Adresse / Address',[hotel.address,hotel.city,hotel.country].filter(Boolean).join(', ')],['Confirmation',booking.confirmation_code_v11||booking.id],['Référence / Booking ID',booking.id],['Arrivée / Check-in',booking.checkin],['Départ / Check-out',booking.checkout],['Horaires check-in',`${String(hotel.checkin_start_time||'14:00').slice(0,5)}–${String(hotel.checkin_end_time||'23:59').slice(0,5)}`],['Horaires check-out',`${String(hotel.checkout_start_time||'07:00').slice(0,5)}–${String(hotel.checkout_end_time||'12:00').slice(0,5)}`],['Chambre / Room',booking.room_name],['Pension / Board',booking.board],['Nombre de chambres',booking.room_count||1]]){if(y>262){doc.addPage();y=25}y=item(a,b,y)}
   if(y>215){doc.addPage();y=23}block('VOYAGEURS / GUESTS',y);y+=14;
   y=item('Voyageur principal',booking.guest_name,y);
   const guests=Array.isArray(details.guests)?details.guests:[];if(guests.length)y=item('Autres voyageurs',guests.map(g=>`${g.first_name||''} ${g.last_name||''}`).join(' / '),y);
   if(details.nationality)y=item('Nationalité',details.nationality,y);
   if(details.contact_phone)y=item('Téléphone',details.contact_phone,y);
   if(y>221){doc.addPage();y=24}block('CONDITIONS / TERMS',y);y+=14;
   const rules=[booking.fare_type_v11==='nonrefundable'?'Tarif non remboursable / Non-refundable tariff':`Annulation possible selon la politique de l'hôtel / Cancellation according to hotel policy`, 'Présenter ce voucher avec une pièce d’identité valide / Present voucher with valid identification','Les taxes locales et extras éventuels peuvent être réglés sur place / Local taxes and extras may be due','Les conditions du fournisseur confirmées au moment de la réservation prévalent / Confirmed supplier conditions apply'];
   doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(46,66,85);
   for(const rule of rules){const lines=doc.splitTextToSize('• '+rule,176);if(y+lines.length*5>274){doc.addPage();y=25}doc.text(lines,18,y);y+=lines.length*5+4}
  }else{
   doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(17);doc.text('FACTURE / INVOICE',15,20);doc.setFontSize(10);doc.text(fmt(inv.invoice_number),15,32);
   let y=62;block('EMETTEUR / ISSUER',y);y+=14;
   for(const [a,b] of [['Raison sociale',inv.issuer_name],['Adresse légale',inv.issuer_address],['Immatriculation',inv.issuer_registration],['Identifiant fiscal',inv.issuer_tax_id],['N° TVA',inv.issuer_vat_number],['Email',inv.issuer_email]])y=item(a,b,y);
   if(y>212){doc.addPage();y=23}block('FACTURE A / BILL TO',y);y+=14;
   y=item('Agence',inv.agency_name,y);if(inv.agency_address)y=item('Adresse de facturation',inv.agency_address,y);y=item('Émise le / Issue date',String(inv.issued_at||'').slice(0,10),y);y=item('Réservation',booking.id,y);y=item('Etablissement',hotel.name,y);y=item('Adresse hôtel',[hotel.address,hotel.city,hotel.country].filter(Boolean).join(', '),y);y=item('Séjour',`${booking.checkin} – ${booking.checkout}`,y);y=item('Chambre / Pension',`${booking.room_name} / ${booking.board}`,y);y=item('Chambres',booking.room_count||1,y);y=item('Voyageur',booking.guest_name,y);
   if(y>225){doc.addPage();y=23}block('MONTANTS / AMOUNTS',y);y+=14;
   const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:inv.currency||'EUR'}).format(Number(n||0));
   y=item('Montant HT / Net',money(inv.subtotal_eur),y);y=item(`TVA / VAT (${inv.vat_rate} %)`,money(inv.vat_amount_eur),y);y=item('TOTAL TTC / TOTAL',money(inv.total_eur),y);
   doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(80,100,117);doc.text(doc.splitTextToSize('Facture établie sur les données enregistrées au moment de son émission. Toute rectification doit être traitée par un document comptable approprié.',176),18,Math.min(y+13,268));
  }
  pages();doc.save(`${type==='invoice'?'NATSTAY_facture':'NATSTAY_voucher'}_${booking.id.slice(0,8)}.pdf`);
 }catch(ex){fail(ex)}finally{setLoading('')}};
 return <section className="natstay-documents">
 <div className="card form-card"><h3><FileText size={19}/> Voucher de réservation</h3><p>Bon d'hôtel bilingue, logo de l'agence, adresse, voyageurs et conditions du séjour.</p><button className="primary" type="button" disabled={!!loading} onClick={()=>create('voucher')}><Download size={17}/>{loading==='voucher'?'Préparation…':'Télécharger le voucher'}</button></div>
 <div className="card form-card"><h3><Receipt size={19}/> Facture de réservation</h3><p>Facture numérotée avec coordonnées de l’émetteur et montant du dossier. Disponible après configuration de la facturation.</p><button className="primary" type="button" disabled={!!loading} onClick={()=>create('invoice')}><Download size={17}/>{loading==='invoice'?'Préparation…':'Télécharger la facture'}</button></div>
 </section>;
}
