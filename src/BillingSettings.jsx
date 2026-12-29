import React,{useEffect,useState} from 'react';
import {FileText,Save} from 'lucide-react';
import {supabase} from './supabase';
const empty={legal_name:'',address:'',registration_number:'',tax_identifier:'',vat_number:'',billing_email:'',vat_rate:'',currency:'EUR'};
export default function BillingSettings({notify,fail}){
 const [form,setForm]=useState(empty),[saving,setSaving]=useState(false),[expanded,setExpanded]=useState(false);
 useEffect(()=>{let on=true;supabase.from('natstay_billing_settings').select('*').eq('id','main').maybeSingle().then(({data,error})=>{if(on&&data)setForm({...empty,...data,vat_rate:data.vat_rate??''});if(on&&error)console.warn('Paramètres de facturation non chargés',error.message)});return()=>{on=false}},[]);
 const save=async(e)=>{e.preventDefault();if(!form.legal_name.trim()||!form.address.trim()||form.vat_rate===''||!Number.isFinite(Number(form.vat_rate))||Number(form.vat_rate)<0||Number(form.vat_rate)>100){fail(Error('Complétez la raison sociale, l’adresse légale et le taux de TVA applicable.'));return}
 setSaving(true);const {error}=await supabase.from('natstay_billing_settings').update({legal_name:form.legal_name.trim(),address:form.address.trim(),registration_number:form.registration_number.trim(),tax_identifier:form.tax_identifier.trim(),vat_number:form.vat_number.trim(),billing_email:form.billing_email.trim(),vat_rate:Number(form.vat_rate),currency:'EUR',updated_at:new Date().toISOString()}).eq('id','main');setSaving(false);if(error)fail(error);else{notify('Coordonnées de facturation enregistrées.');setExpanded(false)}};
 return <section className="card form-card"><div className="row-between"><div><h3><FileText size={19}/> Paramètres de facturation NATSTAY</h3><p>Réservé à l’administrateur. Ces données apparaissent sur toutes les nouvelles factures.</p></div><button type="button" className="outline-btn" onClick={()=>setExpanded(v=>!v)}>{expanded?'Fermer':'Configurer'}</button></div>{expanded&&<form className="formgrid" onSubmit={save}>
 <label>Raison sociale de l’émetteur<input required value={form.legal_name} onChange={e=>setForm({...form,legal_name:e.target.value})}/></label>
 <label>Adresse légale complète<input required value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
 <label>Immatriculation / SIREN<input value={form.registration_number} onChange={e=>setForm({...form,registration_number:e.target.value})}/></label>
 <label>Identifiant fiscal<input value={form.tax_identifier} onChange={e=>setForm({...form,tax_identifier:e.target.value})}/></label>
 <label>Numéro de TVA<input value={form.vat_number} onChange={e=>setForm({...form,vat_number:e.target.value})}/></label>
 <label>Adresse email de facturation<input type="email" value={form.billing_email} onChange={e=>setForm({...form,billing_email:e.target.value})}/></label>
 <label>Taux de TVA applicable (%)<input type="number" min="0" max="100" step="0.01" required value={form.vat_rate} onChange={e=>setForm({...form,vat_rate:e.target.value})}/></label>
 <p className="fullfield">Le montant de réservation est traité comme TTC dans ce modèle. Faites valider le régime de TVA, les obligations de facturation et l'identité de l'émetteur avant toute émission commerciale. Les factures existantes conservent leurs données initiales.</p>
 <button className="primary" disabled={saving}><Save size={16}/> {saving?'Enregistrement…':'Enregistrer'}</button>
 </form>}</section>
}
