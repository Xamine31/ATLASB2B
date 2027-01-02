import React,{useState} from 'react';
import {supabase} from './supabase';
import PasswordField from './PasswordField';
import {useLanguage} from './i18n';
export default function Recovery({user,onDone}){
 const {t}=useLanguage(),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const valid=password.length>=10&&/[a-zA-Z]/.test(password)&&/\d/.test(password)&&password===confirm;
 async function save(e){e.preventDefault();if(!valid||!user)return;setBusy(true);setError('');try{const {error}=await supabase.auth.updateUser({password});if(error)throw error;await supabase.auth.signOut({scope:'global'});onDone(true)}catch(e){setError(t('La réinitialisation a échoué. Demandez un nouveau lien.'))}finally{setBusy(false)}}
 return <main className="setup v132-recovery"><form className="card login" onSubmit={save}><h2>{t('Réinitialiser le mot de passe')}</h2>{user?<><p>{t('10 caractères minimum, une lettre et un chiffre.')}</p><PasswordField label="Nouveau mot de passe" value={password} onChange={e=>setPassword(e.target.value)} required minLength={10}/><PasswordField label="Confirmer le mot de passe" value={confirm} onChange={e=>setConfirm(e.target.value)} required/>{error&&<p role="alert">{error}</p>}<button className="primary" disabled={!valid||busy}>{t('Enregistrer le mot de passe')}</button></>:<p>{t('Lien expiré ou invalide. Demandez un nouveau lien.')}</p>}<button type="button" className="outline-btn" onClick={async()=>{await supabase.auth.signOut({scope:'local'});onDone()}}>{t('Retour à la connexion')}</button></form></main>
}
