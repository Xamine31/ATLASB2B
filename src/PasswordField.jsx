import React,{useEffect,useId,useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
import {useLanguage} from './i18n';

// Visibility is local to this field; passwords remain masked by default.
export default function PasswordField({label,value,onChange,autoComplete='new-password',readOnly=false,...props}){
 const id=useId();
 const {t}=useLanguage();
 const [visible,setVisible]=useState(false);
 useEffect(()=>{if(!value)setVisible(false)},[value]);
 const action=t(visible?'Masquer le mot de passe':'Afficher le mot de passe');
 return <div className="nat-password-field">
  <label htmlFor={id} data-no-translate>{t(label)}</label>
  <div className="nat-password-input">
   <input {...props} id={id} type={visible?'text':'password'} value={value}
    onChange={onChange} autoComplete={autoComplete} readOnly={readOnly} spellCheck={false} autoCapitalize="none"/>
   <button type="button" className="nat-password-toggle" aria-label={action}
    aria-pressed={visible} aria-controls={id} onClick={()=>setVisible(v=>!v)}>
    {visible?<EyeOff size={20} aria-hidden="true"/>:<Eye size={20} aria-hidden="true"/>}
   </button>
  </div>
 </div>;
}
