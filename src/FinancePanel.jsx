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
 if(!rows.length)throw Error('Aucun règlement ne correspond aux filtres sélectionnés.');
 const header=['Référence','Bénéficiaire','Type','Montant EUR','Échéance','Statut','Dossier','Référence bancaire'];
 const data=[header,...rows.map(p=>[p.reference,p.beneficiary_name,p.beneficiary_type,Number(p.amount_eur).toFixed(2),p.due_date||'',p.status,p.booking_id||'',p.bank_reference||''])];
 const content='\uFEFF'+data.map(line=>line.map(csvEscape).join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='NATBEDS_reglements_controle.csv';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const defaults={entries:[],holds:[],requests:[],payables:[],agencies:[],dmcs:[],bookings:[],audit:[],benefits:[]};
export default function FinancePanel({profile,navigate,notify,fail}){
 const admin=profile.role==='admin';
 const failRef=useRef(fail);failRef.current=fail;
 const [data,setData]=useState(defaults),[loading,setLoading]=useState(true),[error,setError]=useState(''),[updated,setUpdated]=useState(null);
 const [agency,setAgency]=useState(''),[dmc,setDmc]=useState(''),[status,setStatus]=useState(''),[period,setPeriod]=useState('');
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
   setData({entries,holds,requests,payables,agencies,dmcs,bookings,audit,benefits});setUpdated(new Date());setError('');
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
 const inPeriod=x=>{if(!period)return true;const d=x.created_at?new Date(x.created_at):null;if(!d)return true;const now=new Date();return period==='month'?(d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()):period==='year'?d.getFullYear()===now.getFullYear():true};
 const matchesAgency=x=>!admin||!agency||x.agency_id===agency;
 const bookingsByDmc=useMemo(()=>{
  if(!admin||!dmc)return null;
  // DMC payouts are linked through the supplier beneficiary name. Filtering by partner applies only to partner rows.
  const name=data.dmcs.find(x=>x.id===dmc)?.name;
  return name||null;
 },[admin,dmc,data.dmcs]);
 const entries=data.entries.filter(x=>matchesAgency(x)&&inPeriod(x));
 const holds=data.holds.filter(x=>x.state==='active'&&matchesAgency(x));
 const requests=data.requests.filter(x=>matchesAgency(x)&&inPeriod(x));
 const payables=data.payables.filter(p=>(!bookingsByDmc||(p.beneficiary_type==='dmc'&&p.beneficiary_name===bookingsByDmc))&&(!agency||(p.booking_id&&bookingMap.get(p.booking_id)?.agency_id===agency))&&inPeriod(p)&&(!status||p.status===status));
 const ledger=sum(entries),blocked=sum(holds),spent=sum(entries.filter(e=>e.entry_type==='booking_debit'))*-1;
 const refunds=sum(entries.filter(e=>e.entry_type==='refund'));
 const pending=requests.filter(r=>r.status==='pending');
 const debt=sum(payables.filter(p=>['draft','approved'].includes(p.status)));
 // The balance is a lifetime state; period filters only affect *activity* counters, not account credit.
 const balanceEntries=data.entries.filter(matchesAgency);
 const balanceHolds=data.holds.filter(x=>x.state==='active'&&matchesAgency(x));
 const balance=sum(balanceEntries),reserved=sum(balanceHolds),available=balance-reserved;
 const reset=()=>{setAgency('');setDmc('');setPeriod('');setStatus('')};
 const grossProfit=sum(data.benefits.filter(x=>!agency||x.agency_id===agency),'gross_profit_eur');
 const creditsRelevant=!(admin&&dmc); // DMC selection refers to supplier payables, not agency wallet balances.

 return <div className="finance-space">
  <div className="finance-banner"><div><span className="eyebrow">FINANCES · SUIVI</span><h2>{admin?'Centre financier':'Mon portefeuille'}</h2><p>{admin?'Vue consolidée des agences et règlements, avec contrôles par partenaire.':'Crédit, rechargements et débits de vos réservations.'}</p></div><Wallet size={38}/></div>
  <div className="alert info"><AlertTriangle size={17}/> Environnement de démonstration : aucun virement bancaire réel.</div>
  <div className="card finance-filterbar"><div className="row-between"><h3>Filtres et actualisation</h3><button type="button" className="outline-btn" onClick={load} disabled={loading}><RefreshCw size={16}/> Actualiser</button></div>
   <div className="nat-fin-filters">
    {admin&&<label>Agence<select value={agency} onChange={e=>setAgency(e.target.value)}><option value="">Toutes les agences</option>{data.agencies.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    {admin&&<label>DMC (règlements)<select value={dmc} onChange={e=>setDmc(e.target.value)}><option value="">Tous les DMC</option>{data.dmcs.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
    <label>Période d'activité<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="">Toutes les dates</option><option value="month">Ce mois-ci</option><option value="year">Cette année</option></select></label>
    {admin&&<label>Statut règlement<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tous</option>{['draft','approved','paid','cancelled'].map(v=><option value={v} key={v}>{v}</option>)}</select></label>}
    <button className="outline-btn" onClick={reset}>Effacer</button>
   </div>
   {admin&&dmc&&<p className="muted">Le filtre DMC concerne les règlements du partenaire. Les crédits appartiennent aux agences et ne sont pas agrégés sous un DMC.</p>}
   <small className="muted">Dernière actualisation : {updated?.toLocaleTimeString('fr-FR')||'—'}. Les soldes sont calculés sur l'ensemble de l'historique ; les filtres de période concernent uniquement l'activité.</small>
   {error&&<p role="alert" className="alert info">Impossible de garantir des totaux exacts : {error}</p>}
  </div>
  {loading?<div className="card">Chargement des données financières…</div>:error?<div className="card">Données incomplètes : consultez les droits Supabase et réessayez.</div>:<>
   <div className="fin-stats"><div className="fin-stat"><span>Crédit disponible</span><strong>{creditsRelevant?euro(available):"—"}</strong><small>{creditsRelevant?`Solde ${euro(balance)}`:"Filtre DMC : aucun portefeuille agence attribué"}</small></div><div className="fin-stat"><span>Crédit bloqué</span><strong>{creditsRelevant?euro(reserved):"—"}</strong></div><div className="fin-stat"><span>Crédit dépensé (période)</span><strong>{creditsRelevant?euro(spent):"—"}</strong><small>{creditsRelevant?`Remboursements séparés : ${euro(refunds)}`:"Non applicable au filtre DMC"}</small></div><div className="fin-stat"><span>Rechargements en attente</span><strong>{pending.length}</strong></div>{admin&&<><div className="fin-stat"><span>Fournisseurs à régler</span><strong>{euro(debt)}</strong></div><div className="fin-stat"><span>Bénéfice brut estimé</span><strong>{dmc?'—':euro(grossProfit)}</strong><small>{dmc?'Consulter la vue d’ensemble pour le filtre DMC':'Réservations confirmées · hors frais, taxes et remboursements'}</small></div></>}</div>
   {!admin&&<div className="card"><h3>Recharger mon crédit</h3><p>Déclarez un virement pour validation administrative.</p><button className="primary" onClick={()=>navigate('/finance/topup')}><Plus size={16}/> Demander un rechargement</button></div>}
   {admin&&<div className="card"><h3>Actions administrateur</h3><div className="actions"><button className="outline-btn" onClick={()=>navigate('/finance/adjustment')}>Écriture manuelle</button><button className="primary" onClick={()=>navigate('/finance/payable')}>Préparer un règlement</button></div>{pending.map(r=><div className="fin-line" key={r.id}><span>{data.agencies.find(a=>a.id===r.agency_id)?.name||short(r.agency_id)} · {euro(r.amount_eur)}</span><button className="outline-btn" onClick={()=>navigate(`/finance/topups/${r.id}`)}>Étudier</button></div>)}</div>}
   <div className="card"><h3>Crédits bloqués ({holds.length})</h3><div className="table-scroll"><table><thead><tr><th>Réservation</th><th>Agence</th><th>Date</th><th>Montant</th></tr></thead><tbody>{holds.map(h=><tr key={h.booking_id}><td>{short(h.booking_id)}</td><td>{data.agencies.find(a=>a.id===h.agency_id)?.name||'Mon agence'}</td><td>{date(h.created_at)}</td><td>{euro(h.amount_eur)}</td></tr>)}</tbody></table></div>{!holds.length&&<p className="muted">Aucun blocage actif.</p>}</div>
   <div className="card"><h3>Rechargements ({requests.length})</h3><div className="table-scroll"><table><thead><tr><th>Date</th><th>Agence</th><th>Référence</th><th>Montant</th><th>Statut</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td>{date(r.created_at)}</td><td>{data.agencies.find(a=>a.id===r.agency_id)?.name||'Mon agence'}</td><td>{r.transfer_reference}</td><td>{euro(r.amount_eur)}</td><td>{r.status}</td></tr>)}</tbody></table></div></div>
   <div className="card"><h3>Journal du portefeuille ({entries.length})</h3><div className="table-scroll"><table><thead><tr><th>Date</th><th>Opération</th><th>Note</th><th>Montant</th></tr></thead><tbody>{entries.map(e=><tr key={e.id}><td>{date(e.created_at)}</td><td>{e.entry_type}</td><td>{e.note}</td><td>{euro(e.amount_eur)}</td></tr>)}</tbody></table></div></div>
   {admin&&<><div className="card"><div className="row-between"><h3>Règlements fournisseurs ({payables.length})</h3><button className="outline-btn" disabled={!payables.length} onClick={()=>{try{exportControl(payables)}catch(ex){fail(ex)}}}><FileDown size={16}/> Export CSV des règlements affichés</button></div><div className="table-scroll"><table><thead><tr><th>Bénéficiaire</th><th>Référence</th><th>Montant</th><th>Statut</th><th>Action</th></tr></thead><tbody>{payables.map(p=><tr key={p.id}><td>{p.beneficiary_name}</td><td>{p.reference}</td><td>{euro(p.amount_eur)}</td><td>{p.status}</td><td><button className="outline-btn" onClick={()=>navigate(`/finance/payables/${p.id}`)}>Ouvrir</button></td></tr>)}</tbody></table></div>{!payables.length&&<p className="muted">Aucun règlement pour les filtres sélectionnés.</p>}<p className="muted">CSV de suivi uniquement, jamais un fichier d'ordre bancaire.</p></div></>}
  </>}
 </div>;
}
