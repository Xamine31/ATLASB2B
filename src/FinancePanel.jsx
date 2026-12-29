import FinanceReport from './FinanceReport';
import React,{useEffect,useMemo,useState,useCallback,useRef} from 'react';
import {Wallet,FileDown,AlertTriangle,RefreshCw,Plus} from 'lucide-react';
import {supabase,euro} from './supabase';

const read=async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data||[]};
// PostgREST limits responses to 1,000 rows by default. Page to avoid financial totals silently truncating.
async function readAll(table,columns='*',order='created_at'){
 const result=[];for(let from=0;from<50000;from+=500){
  const query=supabase.from(table).select(columns).order(order,{ascending:false}).range(from,from+499);
  const rows=await read(query);result.push(...rows);if(rows.length<500)return result;
 }throw Error(`Trop de données dans ${table} pour garantir un total fiable.`);
}
const sum=(items,key='amount_eur')=>items.reduce((acc,item)=>acc+Number(item[key]||0),0);
const short=s=>s?.slice(0,8)||'—';
const date=s=>s?new Date(s).toLocaleDateString('fr-FR'):'—';
const csvEscape=value=>{
 let v=String(value??'');
 // Protect spreadsheets from CSV formula injection for untrusted supplier references/names.
 if(!/^-?\d+(?:\.\d+)?$/.test(v)&&/^[\s]*[=+@\-]/.test(v))v="'"+v;
 return '"'+v.replaceAll('"','""')+'"';
};
function exportControl(rows){
 rows=rows.filter(p=>p.status==='approved');
 if(!rows.length)throw Error('Aucun règlement approuvé à exporter.');
 const header=['Référence','Bénéficiaire','Type','Montant EUR','Échéance','Statut','Dossier','Référence bancaire'];
 const data=[header,...rows.map(p=>[p.reference,p.beneficiary_name,p.beneficiary_type,Number(p.amount_eur).toFixed(2),p.due_date||'',p.status,p.booking_id||'',p.bank_reference||''])];
 const content='\uFEFF'+data.map(line=>line.map(csvEscape).join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='NATSTAY_reglements_controle.csv';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const defaults={entries:[],holds:[],requests:[],payables:[],agencies:[],dmcs:[],bookings:[],audit:[],benefits:[]};
export default function FinancePanel({profile,navigate,notify,fail}){
 const admin=profile.role==='admin';
 const failRef=useRef(fail);failRef.current=fail;
 const [limitInfo,setLimitInfo]=useState(null),[data,setData]=useState(defaults),[loading,setLoading]=useState(true),[error,setError]=useState(''),[updated,setUpdated]=useState(null);
 
 const load=useCallback(async()=>{
  try{
   const [entries,holds,requests,payables,agencies,dmcs,bookings,audit,benefits]=await Promise.all([
    readAll('wallet_entries'),readAll('booking_holds_v7'),readAll('wallet_topup_requests'),
    admin?readAll('supplier_payables'):Promise.resolve([]),
    admin?readAll('agencies','id,name','name'):Promise.resolve([]),
    admin?readAll('dmcs','id,name','name'):Promise.resolve([]),
    admin?readAll('booking_requests','id,agency_id,hotel_id,status,total_eur,created_at'):Promise.resolve([]),
    admin?readAll('finance_audit'):Promise.resolve([]),
    admin?read(supabase.rpc('admin_booking_profit_v10_5')):Promise.resolve([])
   ]);
   if(!admin){const {data:limit,error:limError}=await supabase.rpc('agency_credit_status_v12_2');if(!limError)setLimitInfo(Array.isArray(limit)?limit[0]:limit)}setData({entries,holds,requests,payables,agencies,dmcs,bookings,audit,benefits});setUpdated(new Date());setError('');
  }catch(ex){setError(ex.message);failRef.current?.(ex)}finally{setLoading(false)}
 },[admin,profile.id]);
 useEffect(()=>{
  load();
  const onFocus=()=>load();const onVisibility=()=>{if(document.visibilityState==='visible')load()};
  window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisibility);
  const timer=setInterval(()=>{if(document.visibilityState==='visible')load()},30000);
  return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisibility)};
 },[load]);
 const bookingMap=useMemo(()=>new Map(data.bookings.map(b=>[b.id,b])),[data.bookings]);
 const entries=data.entries;
 const holds=data.holds.filter(x=>x.state==='active');
 const requests=data.requests;
 const payables=data.payables;
 const ledger=sum(entries),blocked=sum(holds),spent=sum(entries.filter(e=>e.entry_type==='booking_debit'))*-1;
 const refunds=sum(entries.filter(e=>e.entry_type==='refund'));
 const pending=requests.filter(r=>r.status==='pending');
 const debt=sum(payables.filter(p=>['draft','approved'].includes(p.status)));
 // The balance is a lifetime state; period filters only affect *activity* counters, not account credit.
 const balance=sum(data.entries),reserved=sum(holds),available=balance-reserved;
 const grossProfit=sum(data.benefits,'gross_profit_eur');
 const creditsRelevant=true;

 return <div className="finance-space">
  <div className="finance-banner"><div><span className="eyebrow">FINANCES · SUIVI</span><h2>{admin?'Centre financier':'Mon portefeuille'}</h2><p>{admin?'Vue consolidée des agences et règlements, avec contrôles par partenaire.':'Crédit, rechargements et débits de vos réservations.'}</p></div><Wallet size={38}/></div>
  
  <FinanceReport profile={profile} fail={fail}/><div className="nat-fin-refresh"><button type="button" className="outline-btn" onClick={load} disabled={loading}><RefreshCw size={16}/> Actualiser les données</button>{error&&<p role="alert" className="alert info">Impossible de charger toutes les opérations : {error}</p>}</div>
  {loading?<div className="card">Chargement des données financières…</div>:error?<div className="card">Impossible de charger toutes les données financières. Réessayez ou contactez le support.</div>:<>
   <div className="fin-stats"><div className="fin-stat"><span>Crédit disponible</span><strong>{creditsRelevant?euro(available):"—"}</strong><small>{creditsRelevant?`Solde ${euro(balance)}`:"Filtre DMC : aucun portefeuille agence attribué"}</small></div><div className="fin-stat"><span>Crédit bloqué</span><strong>{creditsRelevant?euro(reserved):"—"}</strong></div><div className="fin-stat"><span>Crédit dépensé</span><strong>{creditsRelevant?euro(spent):"—"}</strong><small>{creditsRelevant?`Remboursements séparés : ${euro(refunds)}`:"Non applicable au filtre DMC"}</small></div><div className="fin-stat"><span>Rechargements en attente</span><strong>{pending.length}</strong></div>{admin&&<><div className="fin-stat"><span>Fournisseurs à régler</span><strong>{euro(debt)}</strong></div><div className="fin-stat"><span>Bénéfice brut estimé</span><strong>{euro(grossProfit)}</strong><small>Réservations confirmées · hors frais, taxes et remboursements</small></div></>}</div>
   {!admin&&<div className="card"><h3>Recharger mon crédit</h3>{limitInfo&&<p><strong>Limite de crédit autorisée : {euro(limitInfo.credit_limit_eur)}</strong><br/>Capacité de réservation restante : <strong>{euro(limitInfo.remaining_capacity_eur)}</strong></p>}<p>Lorsque la limite de crédit est atteinte, les nouvelles réservations sont bloquées. Pour rétablir votre capacité, effectuez le virement auprès de NATSTAY, puis créez une demande ci-dessous en indiquant le montant et la référence bancaire. Votre crédit sera augmenté après validation par l’administrateur.</p><button className="primary" onClick={()=>navigate('/finance/topup')}><Plus size={16}/> Demander un rechargement</button></div>}
   {admin&&<><div className="card"><div className="row-between"><h3>Rechargements de crédit agence</h3><button className="outline-btn" onClick={()=>navigate('/finance/adjustment')}><Plus size={16}/> Enregistrer un rechargement</button></div><p>Les demandes sont contrôlées et validées ici, après vérification des virements reçus.</p>{pending.map(r=><div className="fin-line" key={r.id}><span>{data.agencies.find(a=>a.id===r.agency_id)?.name||short(r.agency_id)} · {euro(r.amount_eur)} · {r.transfer_reference||'Référence non renseignée'}</span><button className="outline-btn" onClick={()=>navigate(`/finance/topups/${r.id}`)}>Étudier la demande</button></div>)}{!pending.length&&<p className="muted">Aucun rechargement en attente.</p>}</div><div className="card"><h3>Règlements fournisseurs</h3><button className="primary" onClick={()=>navigate('/finance/payable')}>Préparer un règlement</button></div></>}
   <div className="card"><h3>Crédits bloqués</h3><div className="table-scroll"><table><thead><tr><th>Réservation</th><th>Agence</th><th>Date</th><th>Montant</th></tr></thead><tbody>{holds.map(h=><tr key={h.booking_id}><td>{short(h.booking_id)}</td><td>{data.agencies.find(a=>a.id===h.agency_id)?.name||'Mon agence'}</td><td>{date(h.created_at)}</td><td>{euro(h.amount_eur)}</td></tr>)}</tbody></table></div>{!holds.length&&<p className="muted">Aucun blocage actif.</p>}</div>
   <div className="card"><h3>Rechargements</h3><div className="table-scroll"><table><thead><tr><th>Date</th><th>Agence</th><th>Référence</th><th>Montant</th><th>Statut</th></tr></thead><tbody>{(admin?requests.filter(r=>r.status!=='pending'):requests).map(r=><tr key={r.id}><td>{date(r.created_at)}</td><td>{data.agencies.find(a=>a.id===r.agency_id)?.name||'Mon agence'}</td><td>{r.transfer_reference}</td><td>{euro(r.amount_eur)}</td><td>{r.status}</td></tr>)}</tbody></table></div></div>
   <div className="card"><h3>Journal du portefeuille</h3><div className="table-scroll"><table><thead><tr><th>Date</th><th>Opération</th><th>Note</th><th>Montant</th></tr></thead><tbody>{entries.map(e=><tr key={e.id}><td>{date(e.created_at)}</td><td>{e.entry_type}</td><td>{e.note==='Confirmation automatique du stock NATBEDS'?'Confirmation automatique du stock NATSTAY':e.note==='Réservation confirmée par le partenaire NATBEDS'?'Réservation confirmée par le partenaire NATSTAY':e.note}</td><td>{euro(e.amount_eur)}</td></tr>)}</tbody></table></div></div>
   {admin&&<><div className="card"><div className="row-between"><h3>Règlements fournisseurs</h3><button className="outline-btn" disabled={!payables.some(p=>p.status==='approved')} onClick={()=>{try{exportControl(payables)}catch(ex){fail(ex)}}}><FileDown size={16}/> Exporter les règlements approuvés</button></div><div className="table-scroll"><table><thead><tr><th>Bénéficiaire</th><th>Référence</th><th>Montant</th><th>Statut</th><th>Action</th></tr></thead><tbody>{payables.map(p=><tr key={p.id}><td>{p.beneficiary_name}</td><td>{p.reference}</td><td>{euro(p.amount_eur)}</td><td>{p.status}</td><td><button className="outline-btn" onClick={()=>navigate(`/finance/payables/${p.id}`)}>Ouvrir</button></td></tr>)}</tbody></table></div>{!payables.length&&<p className="muted">Aucun règlement enregistré.</p>}<p className="muted">CSV de suivi uniquement, jamais un fichier d'ordre bancaire.</p></div></>}
  </>}
 </div>;
}
