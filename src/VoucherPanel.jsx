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
   const {data:agency}=await supabase.from('agencies').select('name,logo_url_v11').eq('id',booking.agency_id).single();
   const {jsPDF}=await import('jspdf');const doc=new jsPDF('p','mm','a4');
   const imageData=async(src)=>{try{const res=await fetch(src);if(!res.ok)return null;const blob=await res.blob();const img=new Image();img.crossOrigin='anonymous';const obj=URL.createObjectURL(blob);await new Promise((ok,bad)=>{img.onload=ok;img.onerror=bad;img.src=obj});const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0);URL.revokeObjectURL(obj);return canvas.toDataURL('image/png')}catch{return null}};
   const companyLogo=agency?.logo_url_v11?await imageData(agency.logo_url_v11):null;
   const name=booking.hotels?.name||'Établissement';const agencyName=agency?.name||profile.company||profile.display_name||'Agence NATBEDS';
   const heading=(line,y,size=12)=>{doc.setFont('helvetica','bold');doc.setFontSize(size);doc.text(line,20,y)};
   doc.setFillColor(8,43,85);doc.rect(0,0,210,47,'F');doc.setTextColor(255,255,255);
   if(companyLogo){doc.addImage(companyLogo,'PNG',20,9,47,26)}else heading(agencyName,29,18);
   doc.setFont('helvetica','normal');doc.setFontSize(11);doc.text('VOUCHER HOTEL / HOTEL VOUCHER',103,28);
   doc.setTextColor(8,43,85);heading('RESERVATION CONFIRMEE',62,17);
   const fields=[
    ['Agence / Agency',agencyName],['Reference NATBEDS',booking.id],['Code de confirmation',booking.confirmation_code_v11||('NAT-'+booking.id.slice(0,8).toUpperCase())],
    ['Hotel',name],['Destination',booking.hotels?.city||''],['Voyageur principal',booking.guest_name],
    ['Arrivee',booking.checkin],['Depart',booking.checkout],['Chambre',booking.room_name],['Pension',booking.board],
    ['Nombre de chambres',String(booking.room_count||1)],['Tarif',booking.fare_type_v11==='nonrefundable'?'Non remboursable':'Remboursable']
   ];
   let y=76;for(const [label,value] of fields){doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(105,119,135);doc.text(label,20,y);doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(18,42,70);const wrapped=doc.splitTextToSize(String(value||'—'),118);doc.text(wrapped,78,y);y+=Math.max(9,wrapped.length*5+3)}
   doc.setDrawColor(225,230,240);doc.line(20,y+4,190,y+4);y+=15;doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('Ce document atteste la confirmation du dossier NATBEDS.',20,y);
   doc.text('Conditions : presenter une piece d identite valide lors de l arrivee.',20,y+6);
   doc.text('Check-in/out, taxes locales et supplements selon les regles de l hotel.',20,y+12);
   doc.text('Annulation et remboursement selon le tarif reserve et le contrat fournisseur.',20,y+18);
   doc.setFontSize(8);doc.setTextColor(110,120,130);
   doc.text('Reservation effectuee via NATBEDS',20,282);
   const filename=`NATBEDS_voucher_${booking.id.slice(0,8)}.pdf`;
   doc.save(filename);setPdfReady(true);
  }catch(ex){fail(ex)}finally{setLoading(false)}
 };
 return <div className="card form-card"><h3><FileText size={19}/> Voucher de réservation</h3><p>Votre réservation est confirmée. Téléchargez votre bon d'hôtel en PDF avec la référence et les informations du séjour.</p><button className="primary" disabled={loading} onClick={create}><Download size={17}/>{loading?'Préparation…':'Télécharger le voucher PDF'}</button>{pdfReady&&<small>Voucher téléchargé. L'envoi automatique par email nécessite la configuration du service de messagerie Supabase.</small>}</div>;
}
