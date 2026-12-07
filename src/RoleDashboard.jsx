import React,{useEffect,useState} from 'react';
import {Hotel,Wallet,LockKeyhole,Receipt,Users,Building2,CheckCircle2,ArrowRight,Landmark,TrendingUp,AlertCircle} from 'lucide-react';
import {supabase,euro} from './supabase';
const total=(list,field='amount_eur')=>(list||[]).reduce((s,x)=>s+Number(x[field]||0),0);
const Card=({label,value,Icon,hint})=><div className="nat-kpi card"><div className="nat-kpi-title"><span>{label}</span><Icon size={20}/></div><strong>{value}</strong>{hint&&<small>{hint}</small>}</div>;
const val=(r)=>{if(r.error)throw Error(r.error.message);return r.data||[]};
export default function RoleDashboard({profile,navigate,refresh,financeOnly=false}){
 const role=profile.role;
 const [state,setState]=useState({loading:true,error:'',agencies:[],dmcs:[],hotels:[],bookings:[],entries:[],holds:[],payables:[],dmcFinance:null,benefits:[]});
 const [agency,setAgency]=useState(''),[dmc,setDmc]=useState('');
 const [liveRefresh,setLiveRefresh]=useState(0);
 useEffect(()=>{const update=()=>setLiveRefresh(n=>n+1);const visible=()=>{if(document.visibilityState==='visible')update()};window.addEventListener('focus',update);document.addEventListener('visibilitychange',visible);const timer=setInterval(()=>{if(document.visibilityState==='visible')update()},30000);return()=>{window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',visible);clearInterval(timer)}},[]);
 useEffect(()=>{let active=true;(async()=>{try{
  const admin=role==='admin',isDmc=role==='dmc';
  const [h,b,a,d,e,holds,p,df,benefits]=await Promise.all([
   supabase.from('hotels').select('id,dmc_id,status,name'),
   supabase.from('booking_requests').select('id,agency_id,hotel_id,status,total_eur,created_at'),
   admin?supabase.from('agencies').select('id,name,approved'):Promise.resolve({data:[]}),
   admin?supabase.from('dmcs').select('id,name,approved'):Promise.resolve({data:[]}),
   !isDmc?supabase.from('wallet_entries').select('agency_id,entry_type,amount_eur,created_at'):Promise.resolve({data:[]}),
   !isDmc?supabase.from('booking_holds_v7').select('agency_id,state,amount_eur,booking_id'):Promise.resolve({data:[]}),
   admin?supabase.from('supplier_payables').select('beneficiary_name,beneficiary_type,amount_eur,status,booking_id'):Promise.resolve({data:[]}),
   isDmc?supabase.rpc('dmc_finance_summary_v10'):Promise.resolve({data:null}),
   admin?supabase.rpc('admin_booking_profit_v10_5'):Promise.resolve({data:[]})
  ]);
  const data={hotels:val(h),bookings:val(b),agencies:val(a),dmcs:val(d),entries:val(e),holds:val(holds),payables:val(p),dmcFinance:df.error?null:df.data,benefits:val(benefits)};
  if(active)setState({...data,loading:false,error:df.error&&isDmc?'Règlements DMC : migration V10 requise.':''});
 }catch(ex){if(active)setState(s=>({...s,loading:false,error:ex.message}))}})();return()=>{active=false}},[role,profile.dmc_id,profile.agency_id,refresh,liveRefresh]);
 if(state.loading)return <div className="card form-card">Chargement des indicateurs…</div>;
 const {hotels,bookings,agencies,dmcs,entries,holds,payables}=state;
 const filtHotels=role==='admin'&&dmc?hotels.filter(h=>h.dmc_id===dmc):hotels;
 const hotelIds=new Set(filtHotels.map(h=>h.id));
 const filtBookings=bookings.filter(b=>(role!=='admin'||!agency||b.agency_id===agency)&&(role!=='admin'||!dmc||hotelIds.has(b.hotel_id)));
 const filtEntries=entries.filter(e=>role!=='admin'||!agency||e.agency_id===agency);
 const filtHolds=holds.filter(h=>h.state==='active'&&(role!=='admin'||!agency||h.agency_id===agency));
 const ledger=total(filtEntries),blocked=total(filtHolds),spent=filtEntries.filter(e=>e.entry_type==='booking_debit').reduce((s,e)=>s+Math.abs(Number(e.amount_eur)),0);
 const refunds=total(filtEntries.filter(e=>e.entry_type==='refund'));
 const partnerName=dmcs.find(x=>x.id===dmc)?.name;
 const filtPayables=payables.filter(p=>(!partnerName||p.beneficiary_name===partnerName)&&(!agency||filtBookings.some(b=>b.id===p.booking_id)));
 const due=total(filtPayables.filter(x=>['draft','approved'].includes(x.status)));
 const benefits=state.benefits.filter(x=>(!agency||x.agency_id===agency)&&(!dmc||hotelIds.has(x.hotel_id)));
 const grossProfit=total(benefits,'gross_profit_eur');
 const headline=role==='admin'?'Pilotage de la plateforme':role==='dmc'?'Votre activité partenaire':'Votre espace agence';
 const dmcFinance=Array.isArray(state.dmcFinance)?state.dmcFinance[0]:state.dmcFinance;
 return <div className="nat-dashboard page-stack">
  {!financeOnly&&<div className="nat-welcome"><span className="eyebrow">NATBEDS · B2B TRAVEL SOLUTIONS</span><h2>{headline}</h2><p>{role==='admin'?'Vos opérations et finances consolidées, avec filtres par partenaire.':role==='dmc'?'Uniquement les hôtels, demandes et règlements de votre DMC.':'Retrouvez votre crédit professionnel et vos prochaines réservations.'}</p><button className="primary" onClick={()=>navigate(role==='agency'?'/search':role==='dmc'?'/hotels':'/finance')}>{role==='agency'?'Rechercher un hôtel':role==='dmc'?'Gérer mes hôtels':'Ouvrir les finances'} <ArrowRight size={17}/></button></div>}
  {state.error&&<div className="alert info"><AlertCircle size={18}/>{state.error}</div>}
  {role==='admin'&&<div className="card nat-dashboard-filters"><label>Agence<select value={agency} onChange={e=>setAgency(e.target.value)}><option value="">Toutes les agences</option>{agencies.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>DMC<select value={dmc} onChange={e=>setDmc(e.target.value)}><option value="">Tous les DMC</option>{dmcs.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><button className="outline-btn" onClick={()=>{setAgency('');setDmc('')}}>Réinitialiser</button></div>}
  <h3>{role==='admin'?'Vue financière':role==='dmc'?'Finances de mon DMC/Partenaire':'Mon portefeuille'}</h3>
  {role!=='dmc'?<div className="nat-kpis"><Card label="Crédit disponible" value={euro(ledger-blocked)} Icon={Wallet} hint="Crédits comptabilisés moins blocages"/><Card label="Crédit bloqué" value={euro(blocked)} Icon={LockKeyhole} hint="Demandes en attente"/><Card label="Crédit dépensé" value={euro(spent)} Icon={Receipt} hint="Débits confirmés, avant remboursements"/><Card label="Remboursements" value={euro(refunds)} Icon={CheckCircle2} hint="Écritures de remboursement"/>{role==='admin'&&<><Card label="Dettes partenaires" value={euro(due)} Icon={Landmark}/><Card label="Bénéfice brut estimé" value={euro(grossProfit)} Icon={TrendingUp} hint="Réservations confirmées · prix agence moins net fournisseur · hors coûts et corrections"/></>}</div>
  :<div className="nat-kpis"><Card label="À recevoir" value={dmcFinance?euro(dmcFinance.due_eur):'—'} Icon={Landmark}/><Card label="Règlements effectués" value={dmcFinance?euro(dmcFinance.paid_eur):'—'} Icon={CheckCircle2}/></div>}
  {role!=='agency'&&!financeOnly&&<><h3>Activité</h3><div className="nat-kpis"><Card label={role==='dmc'?'Mes établissements':'Établissements'} value={filtHotels.length} Icon={Hotel}/><Card label={role==='dmc'?'Demandes sur mes hôtels':'Réservations'} value={filtBookings.length} Icon={Receipt}/>{role==='admin'&&<><Card label="Agences" value={agency?1:agencies.length} Icon={Users}/><Card label="Partenaires DMC" value={dmc?1:dmcs.length} Icon={Building2}/></>}</div></>}
  <div className="card form-card"><div className="row-between"><h3>{role==='agency'?'Mes dernières réservations':role==='dmc'?'Demandes de mes établissements':'Dernières réservations'}</h3><button className="outline-btn" onClick={()=>navigate('/bookings')}>Voir les réservations</button></div>{filtBookings.slice(0,5).map(b=><div className="detail-line" key={b.id}><span>{b.id.slice(0,8).toUpperCase()} · {b.status}</span><b>{euro(b.total_eur)}</b></div>)}{!filtBookings.length&&<p>Aucune réservation pour cette sélection.</p>}</div>
 </div>
}
