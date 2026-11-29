import React,{useEffect,useState} from 'react';
import {Activity,RefreshCw,ShieldCheck,AlertTriangle,Plug,ArrowLeft} from 'lucide-react';
import {supabase} from './supabase';
export default function ApiStatus({route,navigate}) {
 const [state,setState]=useState({phase:'idle',message:'Statut non vérifié',checked:null,details:null});
 const check=async()=>{
  setState({phase:'loading',message:'Vérification en cours…',checked:null,details:null});
  try {const {data,error}=await supabase.functions.invoke('ratehawk-status',{body:{action:'health'}});
   if(error)throw error;
   if(!data||typeof data.connected!=='boolean')throw Error('Réponse de diagnostic non reconnue.');
   setState({phase:data.connected?'connected':'disconnected',message:data.message||(data.connected?'Connexion opérationnelle':'API non configurée'),checked:new Date(),details:{environment:data.environment||'Non communiqué',response_ms:data.response_ms??null,errors:data.recent_errors||[]}})
  }catch(e){setState({phase:'disconnected',message:'La fonction Supabase « ratehawk-status » n’est pas installée ou ne répond pas. Aucune connexion réelle vérifiée.',checked:new Date(),details:{error:String(e?.message||e)}})}
 };
 return <section className="page-stack"><div className="page-heading"><span className="eyebrow">ADMINISTRATION / INTÉGRATIONS</span><h2>État de connexion RateHawk</h2><p>Diagnostic en lecture seule. La configuration des identifiants se fait exclusivement dans Supabase.</p></div>
 <div className="card form-card"><div className="row-between"><h3><Plug size={20}/> RateHawk B2B API</h3><span className={'pill '+(state.phase==='connected'?'active-pill':'')}>{state.phase==='connected'?'Connectée':state.phase==='loading'?'Vérification':'Non vérifiée / indisponible'}</span></div><p>{state.message}</p><div className="detail-line"><span>Dernière vérification</span><b>{state.checked?.toLocaleString()||'Jamais'}</b></div><div className="detail-line"><span>Environnement déclaré</span><b>{state.details?.environment||'Non confirmé'}</b></div><div className="detail-line"><span>Latence</span><b>{state.details?.response_ms==null?'—':state.details.response_ms+' ms'}</b></div><button className="primary" disabled={state.phase==='loading'} onClick={check}><RefreshCw size={17}/> Tester la connexion</button></div>
 {state.details?.error&&<div className="alert info"><AlertTriangle size={17}/>{state.details.error}</div>}
 {Array.isArray(state.details?.errors)&&state.details.errors.length>0&&<div className="card form-card"><h3>Erreurs récentes</h3>{state.details.errors.map((e,i)=><div className="detail-line" key={i}><span>{e.code||'Erreur'}</span><b>{e.message||'Non renseignée'}</b></div>)}</div>}
 <div className="card form-card"><h3><ShieldCheck size={18}/> Sécurité</h3><p>Ce contrôle ne lance aucune réservation et n'affiche aucun secret. Sans accès API autorisé, la connexion ne peut pas être déclarée opérationnelle.</p></div></section>
}
