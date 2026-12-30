import React,{useEffect,useState} from 'react';
import {MapPin,ExternalLink,Map} from 'lucide-react';
import {safeHotelMap,hotelMapSearch} from './mapLocation';
export function HotelMap({address,city,country,embedUrl}){
 const safe=safeHotelMap(embedUrl);
 const {query,primary,city:cityLink}=hotelMapSearch(address,city,country);
 if(!safe&&!primary)return null;
 return <section className="v131-map-card" aria-label="Localisation de l’établissement">
  <h3><MapPin size={19} aria-hidden="true"/> Localisation</h3>
  {safe?<iframe title="Carte Google Maps de l’établissement" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={safe} allowFullScreen/>:
   <div className="v131-map-fallback"><Map size={30} aria-hidden="true"/><p>Consultez la localisation dans Google Maps.</p></div>}
  {query&&<p className="v131-map-address">{query}</p>}
  {primary&&<a className="outline-btn v131-map-link" href={primary} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/> Ouvrir dans Google Maps</a>}
  {cityLink&&<a className="v131-map-city" href={cityLink} target="_blank" rel="noopener noreferrer">Rechercher la ville <ExternalLink size={13}/></a>}
 </section>
}
export function HotelMapEditor({value,onChange,disabled=false}){
 const [preview,setPreview]=useState(false);
 const safe=safeHotelMap(value),invalid=Boolean(value?.trim()&&!safe);
 useEffect(()=>setPreview(false),[value]);
 return <section className="fullfield v131-map-editor">
  <div className="v131-editor-heading"><MapPin size={20}/><h3>Localisation Google Maps</h3></div>
  <p className="muted">Facultatif : dans Google Maps, choisissez Partager, Intégrer une carte, puis Copier le contenu HTML. Collez le code ci-dessous. Aucune clé API nécessaire.</p>
  <label>Code HTML ou URL d’intégration<textarea rows={3} value={value||''} disabled={disabled} onChange={e=>onChange(e.target.value)} placeholder="&lt;iframe ...&gt;&lt;/iframe&gt; ou https://www.google.com/maps/embed?pb=…" aria-invalid={invalid} aria-describedby="v131-map-help"/></label>
  <p id="v131-map-help" className={invalid?'v131-map-invalid':'muted'} role={invalid?'alert':undefined}>{invalid?'Code non reconnu : utilisez la fonction Intégrer une carte de Google Maps.':safe?'Carte valide. Enregistrez l’établissement pour la publier.':'Sans carte enregistrée, les agences pourront rechercher l’adresse ou la ville dans Google Maps.'}</p>
  <div className="v131-editor-actions">
   <a className="outline-btn" href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Ouvrir Google Maps</a>
   {safe&&<button type="button" className="outline-btn" onClick={()=>setPreview(v=>!v)}>{preview?'Masquer l’aperçu':'Prévisualiser la carte'}</button>}
   {value&&<button type="button" className="outline-btn" disabled={disabled} onClick={()=>onChange('')}>Retirer la carte</button>}
  </div>
  {preview&&safe&&<iframe className="v131-editor-frame" title="Aperçu de la carte Google Maps" loading="lazy" src={safe} referrerPolicy="no-referrer-when-downgrade" allowFullScreen/>}
 </section>
}
