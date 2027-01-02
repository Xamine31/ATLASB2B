import React,{useEffect,useState} from 'react';
import {MapPin,ExternalLink,Map} from 'lucide-react';
import {safeHotelMap,hotelMapSearch,safeHotelMapLink,locationEmbed} from './mapLocation';
export function HotelMap({address,city,country,embedUrl}){
 const link=safeHotelMap(embedUrl)?null:safeHotelMapLink(embedUrl);const safe=safeHotelMap(embedUrl)||locationEmbed(address,city,country,link);
 const {query,primary,city:cityLink}=hotelMapSearch(address,city,country);
 if(!safe&&!primary)return null;
 return <section className="v131-map-card" aria-label="Localisation de l’établissement">
  <h3><MapPin size={19} aria-hidden="true"/> Localisation</h3>
  {safe?<iframe title="Carte Google Maps de l’établissement" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={safe} allowFullScreen/>:
   <div className="v131-map-fallback"><Map size={30} aria-hidden="true"/><p>Consultez la localisation dans Google Maps.</p></div>}
  {query&&<p className="v131-map-address">{query}</p>}
  {(link||primary)&&<a className="outline-btn v131-map-link" href={link||primary} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/> Ouvrir dans Google Maps</a>}
  {cityLink&&<a className="v131-map-city" href={cityLink} target="_blank" rel="noopener noreferrer">Rechercher la ville <ExternalLink size={13}/></a>}
 </section>
}
export function HotelMapEditor({value,onChange,disabled=false,address,city,country}){
 const [preview,setPreview]=useState(false),[resolving,setResolving]=useState(false),[resolveMessage,setResolveMessage]=useState('');
 const safe=safeHotelMap(value),link=safeHotelMapLink(value),invalid=Boolean(value?.trim()&&!link);
 const frame=safe||locationEmbed(address,city,country,link);
 const short=link&&/^https:\/\/(maps\.app\.goo\.gl|goo\.gl)\//.test(link);
 async function resolve(){setResolving(true);setResolveMessage('');try{const {supabase}=await import('./supabase');const {data,error}=await supabase.functions.invoke('resolve-map-v13-2',{body:{url:link}});if(error||!data?.resolved)throw Error('link');onChange(data.url);setResolveMessage('Lien développé. Vérifiez la carte avant de sauvegarder.')}catch{setResolveMessage('Lien court non résolu. La carte utilise l’adresse ou la ville.')}finally{setResolving(false)}}
 useEffect(()=>setPreview(false),[value]);
 return <section className="fullfield v131-map-editor">
  <div className="v131-editor-heading"><MapPin size={20}/><h3>Localisation Google Maps</h3></div>
  <p className="muted">Facultatif : dans Google Maps, choisissez Partager, Intégrer une carte, puis Copier le contenu HTML. Collez le code ci-dessous. Aucune clé API nécessaire.</p>
  <label>Code HTML ou lien Google Maps<textarea rows={3} value={value||''} disabled={disabled} onChange={e=>onChange(e.target.value)} placeholder="&lt;iframe ...&gt;&lt;/iframe&gt; ou https://www.google.com/maps/embed?pb=…" aria-invalid={invalid} aria-describedby="v131-map-help"/></label>
  <p id="v131-map-help" className={invalid?'v131-map-invalid':'muted'} role={invalid?'alert':undefined}>{invalid?'Lien non reconnu : utilisez un lien officiel Google Maps.':safe?'Carte valide. Enregistrez l’établissement pour la publier.':link?'Lien accepté. La carte utilise l’adresse ou la ville ; pour épingler précisément le lieu, utilisez le code Intégrer une carte.':'Sans carte enregistrée, les agences pourront rechercher l’adresse ou la ville dans Google Maps.'}</p>
  <div className="v131-editor-actions">
   <a className="outline-btn" href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Ouvrir Google Maps</a>
   {short&&<button type="button" className="outline-btn" disabled={disabled||resolving} onClick={resolve}>Localiser le lien</button>}{frame&&<button type="button" className="outline-btn" onClick={()=>setPreview(v=>!v)}>{preview?'Masquer l’aperçu':'Prévisualiser la carte'}</button>}
   {value&&<button type="button" className="outline-btn" disabled={disabled} onClick={()=>onChange('')}>Retirer la carte</button>}
  </div>
  {resolveMessage&&<p role="status">{resolveMessage}</p>}{preview&&frame&&<iframe className="v131-editor-frame" title="Aperçu de la carte Google Maps" loading="lazy" src={frame} referrerPolicy="no-referrer-when-downgrade" allowFullScreen/>}
 </section>
}
