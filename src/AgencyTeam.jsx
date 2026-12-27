import React,{useEffect,useState} from 'react';
import {Users,UserPlus} from 'lucide-react';
import {supabase} from './supabase';
const read=async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data||[]};
export default function AgencyTeam({profile,notify,fail}){
 const [temporaryPassword,setTemporaryPassword]=useState(''),[members,setMembers]=useState([]),[email,setEmail]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const manager=profile.agency_member_role_v11==='manager';
 async function load(){try{setMembers(await read(supabase.rpc('agency_members_v11')))}catch(ex){fail(ex)}}
 useEffect(()=>{load()},[profile.agency_id]);
 async function invite(e){e.preventDefault();setBusy(true);setMessage('');setTemporaryPassword('');try{
  const {data,error}=await supabase.functions.invoke('create-agency-collaborator-v12-2',{body:{email:email.trim().toLowerCase()}});
  if(error)throw Error(error.message||'Invitation impossible');if(!data?.ok)throw Error(data?.error||'Création impossible');
  setMessage('Collaborateur créé. Copiez le mot de passe provisoire et communiquez-le personnellement à votre collaborateur.');setTemporaryPassword(data.temporary_password||'');setEmail('');await load();notify('Collaborateur ajouté sans email de confirmation');
 }catch(ex){fail(ex)}finally{setBusy(false)}}
 return <div className="page-stack"><div className="page-heading"><span className="eyebrow">MON AGENCE</span><h2><Users size={21}/> Utilisateurs de l'agence</h2><p>Jusqu'à cinq accès partageant les réservations et le crédit de l'agence.</p></div><div className="card form-card"><h3>Équipe</h3>{members.map(u=><div className="detail-line" key={u.id}><span>{u.display_name||u.email}</span><b>{u.member_role==='manager'?'Responsable':'Collaborateur'}</b></div>)}{!members.length&&<p>Aucun utilisateur disponible.</p>}</div>{manager&&<form className="card form-card" onSubmit={invite}><h3><UserPlus size={19}/> Ajouter un collaborateur</h3><p>Le collaborateur est créé immédiatement. Aucun email de validation n’est envoyé ; transmettez-lui personnellement son identifiant et son mot de passe temporaire.</p><label>Email professionnel<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><button className="primary" disabled={busy||members.length>=5}>Créer le collaborateur</button>{message&&<div className="alert good">{message}{temporaryPassword&&<div className="nat-temp-password"><strong>Mot de passe provisoire : <code>{temporaryPassword}</code></strong><button type="button" className="outline-btn" onClick={()=>navigator.clipboard?.writeText(temporaryPassword)}>Copier</button><small>Ce mot de passe ne sera plus affiché après avoir quitté la page. Faites-le modifier dès la première connexion.</small></div>}</div>}</form>}</div>
}
