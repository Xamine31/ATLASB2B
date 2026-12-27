import React,{useEffect,useState} from 'react';
import {FileText,Download,AlertCircle} from 'lucide-react';
import {supabase,euro} from './supabase';
const read=async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data||[]};
// Le voucher est proposé uniquement pour une réservation confirmée.
export default function VoucherPanel({booking,profile,fail}){
 const [loading,setLoading]=useState(false),[pdfReady,setPdfReady]=useState(false);
 useEffect(()=>{setPdfReady(false)},[booking?.id]);
 if(!booking||booking.status!=='confirmed')return null;
 const create=async()=>{
  setLoading(true);
  try{
   const [{data:agency,error:agencyError},{data:hotel},{data:details}]=await Promise.all([
    supabase.from('agencies').select('name,logo_url_v11').eq('id',booking.agency_id).single(),
    supabase.from('hotels').select('name,address,city,country').eq('id',booking.hotel_id).single(),
    supabase.from('booking_guest_details_v8').select('guests,nationality,contact_email,contact_phone').eq('booking_id',booking.id).maybeSingle()
   ]);
   if(agencyError)throw agencyError;
   const {jsPDF}=await import('jspdf');const doc=new jsPDF('p','mm','a4');
   const imageData=async(src)=>{try{const res=await fetch(src);if(!res.ok)return null;const blob=await res.blob();const img=new Image();img.crossOrigin='anonymous';const obj=URL.createObjectURL(blob);await new Promise((ok,bad)=>{img.onload=ok;img.onerror=bad;img.src=obj});const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0);URL.revokeObjectURL(obj);return canvas.toDataURL('image/png')}catch{return null}};
   const logo=agency?.logo_url_v11?await imageData(agency.logo_url_v11):null;
   const agencyName=agency.name;
   doc.setFillColor(7,38,77);doc.rect(0,0,210,48,'F');doc.setFillColor(229,173,60);doc.rect(0,47,210,1.5,'F');
   if(logo){doc.setFillColor(255,255,255);doc.roundedRect(12,9,55,30,3,3,'F');doc.addImage(logo,'PNG',15,11,49,26)}
   doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(15);
   doc.text(doc.splitTextToSize(agencyName,107),logo?75:15,21);
   doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('BON DE RESERVATION HOTEL',logo?75:15,33);
   doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(9,53,91);doc.text('RESERVATION CONFIRMEE',15,61);
   doc.setTextColor(39,81,104);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('Reference : '+booking.id,15,68);
   doc.setDrawColor(217,229,240);doc.line(15,73,195,73);
   const title=(text,y)=>{doc.setFillColor(239,246,252);doc.roundedRect(15,y-5,180,9,2,2,'F');doc.setFont('helvetica','bold');doc.setTextColor(9,55,92);doc.setFontSize(10);doc.text(text,19,y+1)};
   const item=(label,value,y)=>{doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(91,113,134);doc.text(label,19,y);doc.setFont('helvetica','bold');doc.setTextColor(30,55,77);const lines=doc.splitTextToSize(String(value||'—'),111);doc.text(lines,76,y);return y+Math.max(7,lines.length*4.5+2)};
   title('ETABLISSEMENT & SEJOUR',81);let y=91;
   for(const [label,value] of [
    ['Etablissement',hotel?.name||booking.hotels?.name],
    ['Adresse', [hotel?.address,hotel?.city,hotel?.country].filter(Boolean).join(', ')],
    ['Code de confirmation',booking.confirmation_code_v11||('NAT-'+booking.id.slice(0,8).toUpperCase())],
    ['Date d’arrivee',booking.checkin],['Date de depart',booking.checkout],
    ['Categorie',booking.room_name],['Pension',booking.board],
    ['Chambres',String(booking.room_count||1)],
    ['Politique tarifaire',booking.fare_type_v11==='nonrefundable'?'Non remboursable':'Remboursable selon conditions']
   ]) y=item(label,value,y);
   title('VOYAGEURS & CONTACT',y+5);y+=17;
   const guests=Array.isArray(details?.guests)?details.guests:[];
   y=item('Voyageur principal',booking.guest_name,y);
   if(guests.length){y=item('Occupants par chambre',guests.map(g=>`Ch. ${g.room_number||'?'} : ${[g.first_name,g.last_name].filter(Boolean).join(' ')}`).join(' / '),y)}
   if(details?.nationality)y=item('Nationalite / residence',details.nationality,y);
   if(details?.contact_phone)y=item('Telephone',details.contact_phone,y);
   if(details?.contact_email)y=item('Contact',details.contact_email,y);
   if(y>219){doc.addPage();y=22}
   title('INFORMATIONS IMPORTANTES',y+4);y+=16;
   const policies=[
    'Ce voucher confirme uniquement les prestations, dates, chambres et pensions indiquees ci-dessus.',
    'Presentez ce document et une piece d’identite valide a la reception. Le nom des voyageurs doit correspondre a la reservation.',
    'Les horaires d’arrivee et de depart, taxes locales, cautions et supplements eventuels sont fixes par l’etablissement.',
    'Les demandes speciales et arrivees anticipees restent soumises a l’acceptation de l’hotel.',
    'Les modifications, annulations, remboursements et frais applicables dependent de la politique du tarif reserve et du contrat de l’etablissement.',
    'En cas de difficulte a l’arrivee, contactez votre agence avant toute nouvelle reservation ou depense.'
   ];
   doc.setFont('helvetica','normal');doc.setTextColor(58,78,99);doc.setFontSize(8.5);
   for(const line of policies){const wrapped=doc.splitTextToSize('• '+line,173);if(y+wrapped.length*4.2>270){doc.addPage();y=22}doc.text(wrapped,19,y);y+=wrapped.length*4.2+3}
   const count=doc.internal.getNumberOfPages();for(let i=1;i<=count;i++){doc.setPage(i);doc.setDrawColor(221,232,239);doc.line(15,283,195,283);doc.setFontSize(8);doc.setTextColor(110,125,140);doc.text('Reservation effectuee via NATBEDS',15,289);doc.text(`Page ${i} / ${count}`,179,289)}
   const filename=`NATBEDS_voucher_${booking.id.slice(0,8)}.pdf`;
   doc.save(filename);setPdfReady(true);
  }catch(ex){fail(ex)}finally{setLoading(false)}
 };
 return <div className="card form-card"><h3><FileText size={19}/> Voucher de réservation</h3><p>Votre réservation est confirmée. Téléchargez votre bon d'hôtel en PDF avec la référence et les informations du séjour.</p><button className="primary" disabled={loading} onClick={create}><Download size={17}/>{loading?'Préparation…':'Télécharger le voucher PDF'}</button>{pdfReady&&<small>Voucher téléchargé. L'envoi automatique par email nécessite la configuration du service de messagerie NATBEDS.</small>}</div>;
}
