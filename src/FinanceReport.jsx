import React,{useState} from 'react';
import {FileText,Download} from 'lucide-react';
import {supabase} from './supabase';
import {jsPDF} from 'jspdf';

// Les requêtes utilisent les droits RLS et sont, en plus, restreintes au périmètre du compte.
const amount=v=>Math.round(Number(v||0)*100)/100;
const total=(rows,key='amount_eur')=>rows.reduce((s,r)=>s+amount(r[key]),0);
const eur=v=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(amount(v));
const confirmed=s=>['confirmed','confirmed_auto','confirmed_manual'].includes(String(s||'').toLowerCase());
const statusLabel=s=>({confirmed:'Confirmée',pending:'En attente',rejected:'Refusée',cancelled:'Annulée',approved:'Approuvé',paid:'Déclaré payé',draft:'Brouillon'}[s]||s||'Inconnu');
async function allRows(table,cols,prepare=(q=>q),ordered='created_at'){
 const result=[];
 for(let offset=0;offset<100000;offset+=500){
  let q=supabase.from(table).select(cols).range(offset,offset+499);
  if(ordered)q=q.order(ordered,{ascending:false});
  const {data,error}=await prepare(q);
  if(error)throw new Error(`${table} : ${error.message}`);
  result.push(...(data||[]));
  if(!data||data.length<500)return result;
 }
 throw new Error('Volume trop élevé pour générer un rapport exact. Contactez le support.');
}
async function chunkRows(table,columns,key,ids){
 let out=[];
 for(let i=0;i<ids.length;i+=100){
  const items=ids.slice(i,i+100);
  out.push(...await allRows(table,columns,q=>q.in(key,items)));
 }
 return out;
}
// Lecture contrôlée des montants fournisseurs : les tarifs nets ne sont jamais exposés aux agences.
async function financeRows(functionName){
 const {data,error}=await supabase.rpc(functionName);
 if(error)throw new Error('Données du rapport : '+error.message);
 return data||[];
}
// Fenêtre glissante exacte de 30 jours, à l'instant de la génération du PDF.
function reportWindow(){
 const end=new Date();
 const start=new Date(end.getTime()-30*24*60*60*1000);
 return {start:start.toISOString(),end:end.toISOString()};
}
function inPeriod(row,start,end){
 const created=Date.parse(row.created_at||'');
 return Number.isFinite(created)&&created>=Date.parse(start)&&created<=Date.parse(end);
}
function addHotelCounts(bookings,hotels){
 const names=new Map(hotels.map(h=>[h.id,h.name]));const map=new Map();
 for(const b of bookings){const id=b.hotel_id||'unknown';if(!map.has(id))map.set(id,{name:names.get(id)||`Hôtel ${String(id).slice(0,8)}`,count:0,confirmed:0,sales:0,net:0});
  const row=map.get(id);row.count++;
  if(confirmed(b.status)){row.confirmed++;row.sales+=amount(b.total_eur);row.net+=amount(b.net_total_eur)}
 }
 return [...map.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
}
async function getData(profile){
 const role=profile.role;
 const {start,end}=reportWindow();
 let hotels=[],bookings=[],entries=[],topups=[],payables=[],account='NATSTAY';
 if(role==='admin'){
  [hotels,bookings,entries,topups,payables]=await Promise.all([
   allRows('hotels','id,name,dmc_id',q=>q,'name'),
   financeRows('natstay_report_bookings_v12_9_2'),
   allRows('wallet_entries','id,agency_id,entry_type,amount_eur,created_at'),
   allRows('wallet_topup_requests','id,agency_id,amount_eur,status,created_at'),
   allRows('supplier_payables','id,booking_id,amount_eur,status,created_at')
  ]);
  account='NATSTAY — Administration';
 }else if(role==='agency'){
  if(!profile.agency_id)throw Error('Aucune agence associée à ce compte.');
  [bookings,entries,topups]=await Promise.all([
   allRows('booking_requests','id,hotel_id,status,total_eur,created_at',q=>q.eq('agency_id',profile.agency_id)),
   allRows('wallet_entries','id,entry_type,amount_eur,created_at',q=>q.eq('agency_id',profile.agency_id)),
   allRows('wallet_topup_requests','id,amount_eur,status,created_at',q=>q.eq('agency_id',profile.agency_id))
  ]);
  hotels=await chunkRows('hotels','id,name','id',[...new Set(bookings.map(b=>b.hotel_id).filter(Boolean))]);
  const {data,error}=await supabase.from('agencies').select('name').eq('id',profile.agency_id).single();
  if(error)throw new Error('Nom agence : '+error.message);
  account=data?.name||'Mon agence';
 }else if(role==='dmc'){
  if(!profile.dmc_id)throw Error('Aucun DMC/Partenaire associé à ce compte.');
  hotels=await allRows('hotels','id,name,dmc_id',q=>q.eq('dmc_id',profile.dmc_id),'name');
  bookings=await financeRows('natstay_report_bookings_v12_9_2');
  payables=await financeRows('natstay_report_payables_v12_9_2');
  const {data,error}=await supabase.from('dmcs').select('name').eq('id',profile.dmc_id).single();
  if(error)throw new Error('Nom partenaire : '+error.message);
  account=data?.name||'Mon DMC/Partenaire';
 }else throw new Error('Type de compte non pris en charge.');
 return {role,account,start,end,bookings:bookings.filter(b=>inPeriod(b,start,end)),entries:entries.filter(e=>inPeriod(e,start,end)),topups:topups.filter(t=>inPeriod(t,start,end)),payables:payables.filter(p=>inPeriod(p,start,end)),hotels};
}
function printReport(jsPDF,d){
 const doc=new jsPDF('p','mm','a4');doc.setProperties({title:'NATSTAY - Rapport financier',author:'NATSTAY',creator:'NATSTAY'});const width=210,margin=15,content=180;
 let y=0;
 function header(continuation=false){
  doc.setFillColor(11,45,53);doc.rect(0,0,width,42,'F');doc.setFillColor(212,149,112);doc.rect(0,41,width,1.3,'F');
  doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text('NATSTAY',15,18);
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('B2B HOTEL & TRAVEL PLATFORM',15,26);
  doc.setFontSize(10);doc.text(continuation?'RAPPORT FINANCIER — SUITE':'RAPPORT FINANCIER',195,18,{align:'right'});
  y=52;
 }
 function pageIf(n=12){if(y+n>274){doc.addPage();header(true)}}
 function line(txt,sz=9,bold=false){
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(42,70,76);
  const lines=doc.splitTextToSize(String(txt),content);pageIf(lines.length*5+4);doc.text(lines,margin,y);y+=lines.length*5+3;
 }
 function section(txt){pageIf(19);y+=4;doc.setFillColor(250,248,246);doc.roundedRect(14,y-6,182,11,2,2,'F');doc.setTextColor(17,66,77);doc.setFont('helvetica','bold');doc.setFontSize(11);doc.text(txt,18,y+1);y+=14}
 function metric(label,val){pageIf(8);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(77,100,105);doc.text(label,margin+3,y);doc.setTextColor(26,71,81);doc.setFont('helvetica','bold');doc.text(String(val),195,y,{align:'right'});y+=8}
 function table(titles,rows,widths){
  const xStart=margin, xs=[xStart];for(const w of widths)xs.push(xs[xs.length-1]+w);
  const printHeader=()=>{pageIf(11);doc.setFillColor(26,84,97);doc.rect(margin,y-6,content,10,'F');doc.setFontSize(8);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);titles.forEach((v,i)=>doc.text(String(v),xs[i]+2,y,{maxWidth:widths[i]-4}));y+=9};
  printHeader();
  for(const record of rows){const cells=record.map((c,i)=>doc.splitTextToSize(String(c??'—'),widths[i]-4));const height=Math.max(9,Math.max(...cells.map(a=>a.length))*4.2+3);if(y+height>274){doc.addPage();header(true);printHeader()};doc.setFillColor(251,250,248);doc.rect(margin,y-6,content,height,'F');doc.setFontSize(8);doc.setFont('helvetica','normal');doc.setTextColor(31,59,65);cells.forEach((lines,i)=>doc.text(lines,xs[i]+2,y));y+=height}
  y+=4;
 }
 header();
 line(d.account,12,true);
 line(`Période : 30 derniers jours (${new Date(d.start).toLocaleString('fr-FR')} au ${new Date(d.end).toLocaleString('fr-FR')})`,9);
 line(`Édition : ${new Date().toLocaleString('fr-FR')}`,9);
 line('Périmètre : uniquement les données accessibles au compte connecté.',8);
 const b=d.bookings,valid=b.filter(x=>confirmed(x.status));
 const rows=addHotelCounts(b,d.hotels);
 section('RÉSERVATIONS / ACTIVITÉ');
 metric('Nombre de réservations enregistrées',b.length);
 metric('Réservations confirmées',valid.length);
 metric('Demandes en attente',b.filter(x=>x.status==='pending').length);
 metric('Autres états',b.filter(x=>!confirmed(x.status)&&x.status!=='pending').length);
 if(d.role==='agency'){
  section('AGENCE — PORTEFEUILLE ET TRANSACTIONS');
  metric('Montant des séjours confirmés (tarifs agence)',eur(total(valid,'total_eur')));
  metric('Nombre de transactions du portefeuille',d.entries.length);
  metric('Rechargements crédités sur la période',eur(total(d.entries.filter(e=>e.entry_type==='topup'))));
  metric('Débits de réservation sur la période',eur(Math.abs(total(d.entries.filter(e=>e.entry_type==='booking_debit')))));
  metric('Remboursements comptabilisés',eur(total(d.entries.filter(e=>e.entry_type==='refund'))));
  metric('Demandes de recharge approuvées',d.topups.filter(t=>t.status==='approved').length);
  metric('Demandes de recharge en attente',d.topups.filter(t=>t.status==='pending').length);
  line('Les montants des séjours sont distincts des écritures de portefeuille : ne pas les additionner.',8);
 }else if(d.role==='admin'){
  section('ADMINISTRATION — ACTIVITÉ FINANCIÈRE');
  metric('Nombre de transactions du portefeuille',d.entries.length);
  metric('Ventes confirmées (tarifs agence)',eur(total(valid,'total_eur')));
  metric('Net fournisseur contractuel (confirmées)',eur(total(valid,'net_total_eur')));
  metric('Marge brute indicative',eur(total(valid,'total_eur')-total(valid,'net_total_eur')));
  metric('Rechargements crédités',eur(total(d.entries.filter(e=>e.entry_type==='topup'))));
  metric('Débits agence enregistrés',eur(Math.abs(total(d.entries.filter(e=>e.entry_type==='booking_debit')))));
  metric('Remboursements enregistrés',eur(total(d.entries.filter(e=>e.entry_type==='refund'))));
  metric('Règlements fournisseurs approuvés',eur(total(d.payables.filter(p=>p.status==='approved'))));
  metric('Règlements déclarés payés',eur(total(d.payables.filter(p=>p.status==='paid'))));
  metric('Recharges à étudier',d.topups.filter(t=>t.status==='pending').length);
  line('Marge indicative calculée sur les montants des réservations confirmées. Hors taxes, frais et retraitements éventuels.',8);
 }else{
  section('DMC / PARTENAIRE — RÈGLEMENTS ET HÔTELS');
  metric('Nombre de règlements fournisseur enregistrés',d.payables.length);
  metric('Réservations confirmées pour vos hôtels',valid.length);
  metric('Net fournisseur contractuel (confirmées)',eur(total(valid,'net_total_eur')));
  metric('Règlements en préparation',eur(total(d.payables.filter(p=>p.status==='draft'))));
  metric('Règlements approuvés',eur(total(d.payables.filter(p=>p.status==='approved'))));
  metric('Règlements déclarés payés',eur(total(d.payables.filter(p=>p.status==='paid'))));
  line('Les règlements sont présentés selon leur état dans la période, sans supposer de réception bancaire non confirmée.',8);
 }
 section('RÉSERVATIONS PAR HÔTEL');
 if(rows.length)table(['Établissement','Dossiers','Confirmées','Total confirmé'],rows.map(r=>[r.name,r.count,r.confirmed,eur(d.role==='dmc'?r.net:r.sales)]),[88,25,25,42]);
 else line('Aucune réservation enregistrée sur cette période.');
 if(d.role!=='dmc'&&d.entries.length){
  section('MOUVEMENTS DU PORTEFEUILLE PAR TYPE');
  const types=new Map();for(const e of d.entries){const k=e.entry_type||'autre';if(!types.has(k))types.set(k,{count:0,sum:0});const row=types.get(k);row.count++;row.sum+=amount(e.amount_eur)}
  table(['Type d’opération','Nombre','Montant signé'],[...types].map(([k,v])=>[k,v.count,eur(v.sum)]),[88,32,60]);
 }
 if(d.role==='dmc'&&d.payables.length){
  section('RÈGLEMENTS FOURNISSEUR PAR ÉTAT');
  const types=new Map();for(const p of d.payables){const k=p.status||'autre';if(!types.has(k))types.set(k,{count:0,sum:0});const row=types.get(k);row.count++;row.sum+=amount(p.amount_eur)}
  table(['État','Dossiers','Montant'],[...types].map(([k,v])=>[statusLabel(k),v.count,eur(v.sum)]),[88,32,60]);
 }
 section('RÉPARTITION DES STATUTS');
 const statuses=new Map();for(const x of b)statuses.set(x.status,(statuses.get(x.status)||0)+1);
 if(statuses.size)table(['État','Dossiers'],[...statuses].map(([k,v])=>[statusLabel(k),v]),[130,50]);
 else line('Aucune donnée.');
 section('NOTES MÉTHODOLOGIQUES');
 line('Chaque réservation est comptée une seule fois. Les tableaux par hôtel se basent sur la date de création du dossier.',8);
 line('Les montants des réservations confirmées ne comprennent pas les dossiers en attente ou refusés. Les montants financiers sont regroupés selon la date de leur écriture.',8);
 line('Les chiffres constituent un rapport opérationnel et ne remplacent ni une facture ni la comptabilité officielle.',8);
 const n=doc.internal.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setDrawColor(232,229,226);doc.line(15,283,195,283);doc.setFontSize(8);doc.setTextColor(135,123,111);doc.text('NATSTAY · Rapport confidentiel',15,290);doc.text(`${i} / ${n}`,195,290,{align:'right'})}
 doc.save(`NATSTAY_rapport_${d.role}_${new Date().toISOString().slice(0,10)}.pdf`);
}
export default function FinanceReport({profile,fail}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const generate=async()=>{if(busy)return;setBusy(true);setError('');try{const data=await getData(profile);printReport(jsPDF,data)}catch(ex){setError(ex.message||'La génération du rapport a échoué.');fail?.(ex)}finally{setBusy(false)}};
 return <section className="card natstay-report-card"><div><h3><FileText size={20} style={{verticalAlign:'middle',marginRight:8}}/> Rapport financier PDF</h3><p>{profile.role==='admin'?'Synthèse des transactions, des réservations par hôtel, des marges indicatives et des règlements fournisseurs.':profile.role==='dmc'?'Suivi de vos hôtels, réservations, montants contractuels et règlements.':'Bilan de vos réservations par hôtel, de votre crédit, de vos rechargements et des remboursements.'}</p>{error&&<p role="alert" className="alert bad">{error}</p>}</div><div className="report-actions"><span className="report-period-label">Période : 30 derniers jours</span><button className="primary" disabled={busy} type="button" onClick={generate}><Download size={17}/>{busy?'Génération…':'Télécharger le rapport PDF'}</button></div></section>;
}
