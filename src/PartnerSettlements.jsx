import FinanceReport from './FinanceReport';
import React,{useEffect,useState} from 'react';
import {Wallet,CheckCircle2} from 'lucide-react';
import {supabase,euro} from './supabase';
const read=async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data||[]};
export default function PartnerSettlements({profile,notify,fail}){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(false);
 async function load(){try{setRows(await read(supabase.from('supplier_payables').select('id,beneficiary_name,reference,amount_eur,status,bank_reference,supplier_acknowledged_at_v11,booking_id,created_at').order('created_at',{ascending:false})))}catch(ex){fail(ex)}}
 useEffect(()=>{load()},[profile.dmc_id]);
 async function acknowledge(id){if(!window.confirm('Confirmez-vous avoir réellement reçu ce règlement sur votre compte bancaire ?'))return;setBusy(true);try{await read(supabase.rpc('partner_ack_payable_v11',{p_payable:id}));await load();notify('Réception du règlement confirmée')}catch(ex){fail(ex)}finally{setBusy(false)}}
 return <div className="page-stack"><div className="page-heading"><span className="eyebrow">FINANCES DU PARTENAIRE</span><h2><Wallet size={22}/> Mes règlements</h2><p>NATSTAY n'effectue aucun virement depuis le site. Vérifiez le versement sur votre compte avant d'en confirmer la réception.</p></div><FinanceReport profile={profile} fail={fail}/><div className="card form-card"><div className="table-scroll"><table><thead><tr><th>Référence</th><th>Montant dû</th><th>État NATSTAY</th><th>Réception partenaire</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.reference}</td><td>{euro(r.amount_eur)}</td><td>{r.status==='paid'?'Paiement déclaré effectué':r.status==='approved'?'Autorisé':r.status==='draft'?'En préparation':r.status}</td><td>{r.supplier_acknowledged_at_v11?<span className="pill"><CheckCircle2 size={14}/> Réception validée</span>:r.status==='paid'?<button className="outline-btn" disabled={busy} onClick={()=>acknowledge(r.id)}>Confirmer la réception</button>:'En attente'}</td></tr>)}</tbody></table></div>{!rows.length&&<p>Aucun règlement enregistré.</p>}</div></div>
}
