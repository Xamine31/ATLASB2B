import AvailabilityPanel from './AvailabilityPanel';
import RateVariantsPanel from './RateVariantsPanel';
import React,{useEffect,useState} from 'react';
import ImageCarousel from './ImageCarousel';
import {supabase,euro} from './supabase';
import {parseNatbeds,exportRates,DEFAULT_ROOMS,DEFAULT_PROMOS} from './excel';
import {ArrowLeft,Plus,Hotel,Upload,FileSpreadsheet,Save,Eye,EyeOff,ImagePlus,Search,CheckCircle2,AlertTriangle} from 'lucide-react';
const q=async req=>{const {data,error}=await req;if(error)throw Error(error.message);return data};
const names=Object.fromEntries(DEFAULT_ROOMS.map(x=>[x.name,x.label]));
const todayYear=new Date().getFullYear();
async function allHotelRates(hotelId){
 const result=[];
 for(let offset=0;offset<25000;offset+=500){
  const rows=await q(supabase.from('rates').select('*').eq('hotel_id',hotelId).order('date_start').order('id').range(offset,offset+499));
  result.push(...rows);
  if(rows.length<500)return result;
 }
 throw Error('Trop de tarifs pour garantir un export complet.');
}

export default function HotelWorkspace({profile,route,navigate,notify,fail}){
 const admin=profile.role==='admin';
 const [hotels,setHotels]=useState([]),[selected,setSelected]=useState(null),[newHotel,setNewHotel]=useState(false),[filter,setFilter]=useState('');
 const [form,setForm]=useState({name:'',city:'',country:'Maroc',stars:4,property_type:'hotel',address:'',highlights:[],description:''});
 const [rooms,setRooms]=useState([]),[promos,setPromos]=useState([]),[rates,setRates]=useState([]),[draft,setDraft]=useState(null),[year,setYear]=useState(todayYear),[busy,setBusy]=useState(false);
 const [tab,setTab]=useState('general'),[newRoom,setNewRoom]=useState(''),[test,setTest]=useState('');
 const [gallery,setGallery]=useState([]);
 async function loadList(){const a=await q(supabase.from('hotels').select('*').order('created_at',{ascending:false}));setHotels(a);return a}
 useEffect(()=>{loadList().catch(fail)},[]);
 useEffect(()=>{
   const parts=route.split('/');const id=parts[2];
   if(id==='new') {setSelected(null);setNewHotel(true);setForm({name:'',city:'',country:'Maroc',stars:4,property_type:'hotel',address:'',highlights:[],description:''});return}
   if(id){const h=hotels.find(x=>x.id===id);if(h){setSelected(prev=>prev?.id===h.id?prev:h);setNewHotel(false);setTab(['general','rooms','room','rates','promos','delete'].includes(parts[3])?parts[3]:'general')}return}
   setSelected(null);setNewHotel(false);setDraft(null)
 },[route,hotels]);
 useEffect(()=>{if(!selected){setRooms([]);setRates([]);setPromos([]);setGallery([]);return;}let alive=true;(async()=>{try{const [r,rate,p,images]=await Promise.all([
  q(supabase.from('room_types').select('*').eq('hotel_id',selected.id).order('name')),
  allHotelRates(selected.id),
  q(supabase.from('hotel_promotions').select('*,hotel_promotion_periods(*)').eq('hotel_id',selected.id).order('kind')),
  q(supabase.from('hotel_gallery_v10_4').select('*').eq('hotel_id',selected.id).order('created_at'))]);
  if(alive){setRooms(r);setRates(rate);setPromos(p);setGallery(images);setForm({name:selected.name,city:selected.city,country:selected.country,stars:selected.stars,property_type:selected.property_type||'hotel',address:selected.address||'',highlights:selected.highlights||[],description:selected.description||''})}
 }catch(e){fail(e)}})();return ()=>{alive=false}},[selected?.id]);
 const writable=admin ? !selected?.dmc_id : Boolean(selected?.dmc_id===profile.dmc_id);
 const canCreate=admin||profile.role==='dmc';
 const canPublish=admin&&Boolean(selected);
 const canDelete=selected?.status==='draft'&&writable;
 const run=async(fn,success)=>{setBusy(true);try{await fn();notify(success)}catch(e){fail(e)}finally{setBusy(false)}};
 function open(h){navigate(`/hotels/${h.id}/general`);setSelected(h);setForm({name:h.name,city:h.city,country:h.country,stars:h.stars,property_type:h.property_type||'hotel',address:h.address||'',highlights:h.highlights||[],description:h.description||''});setDraft(null);setNewHotel(false);setTab('general');setTest('')}
 async function saveHotel(e){e.preventDefault();await run(async()=>{if(!form.name.trim()||!form.city.trim())throw Error('Nom et ville obligatoires');if(selected){const h=await q(supabase.from('hotels').update(form).eq('id',selected.id).select().single());setSelected(h);await loadList()}else{const h=await q(supabase.from('hotels').insert({...form,dmc_id:admin?null:profile.dmc_id,status:'draft'}).select().single());open(h);await loadList();await ensureDefaults(h.id)}},selected?'Fiche hôtel enregistrée':'Hôtel créé, complète maintenant sa fiche')}
 async function ensureDefaults(id){for(const room of DEFAULT_ROOMS){await q(supabase.from('room_types').upsert({hotel_id:id,name:room.name,capacity:room.capacity,display_name:room.label,is_public:false},{onConflict:'hotel_id,name',ignoreDuplicates:true}))}
 for(const p of DEFAULT_PROMOS){await q(supabase.from('hotel_promotions').upsert({hotel_id:id,code:p.code,label:p.label,kind:p.kind,discount_percent:0,is_public:false},{onConflict:'hotel_id,code',ignoreDuplicates:true}))}
 const [r,p]=await Promise.all([q(supabase.from('room_types').select('*').eq('hotel_id',id).order('name')),q(supabase.from('hotel_promotions').select('*').eq('hotel_id',id))]);setRooms(r);setPromos(p)}
 async function updateHotel(field,value){await run(async()=>{const h=await q(supabase.from('hotels').update({[field]:value}).eq('id',selected.id).select().single());setSelected(h);await loadList()},field==='status'?'Statut de l’hôtel modifié':'Fiche mise à jour')}
 async function publishHotel(visible){await run(async()=>{await q(supabase.rpc('admin_publish_hotel_v10_5',{p_hotel:selected.id,p_publish:visible}));const updated=await q(supabase.from('hotels').select('*').eq('id',selected.id).single());setSelected(updated);await loadList()},visible?'Hôtel publié':'Hôtel dépublié')}
 async function editRoom(room,field,value){await run(async()=>{const r=await q(supabase.from('room_types').update({[field]:value}).eq('id',room.id).select().single());setRooms(v=>v.map(x=>x.id===r.id?r:x))},'Chambre enregistrée')}
 async function addRoom(e){e.preventDefault();await run(async()=>{const nm=newRoom.trim().toUpperCase();if(!nm)throw Error('Nom de chambre vide');const r=await q(supabase.from('room_types').insert({hotel_id:selected.id,name:nm,display_name:nm,is_public:false}).select().single());setRooms(v=>[...v,r]);setNewRoom('')},'Chambre ajoutée')}
 async function editPromo(p,field,value){await run(async()=>{const updated=await q(supabase.from('hotel_promotions').update({[field]:value}).eq('id',p.id).select().single());setPromos(v=>v.map(x=>x.id===updated.id?updated:x))},'Règle commerciale enregistrée')}
 async function photo(file,room){if(!file)return;await run(async()=>{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Photo JPEG, PNG ou WEBP, 5 Mo maximum');const key=`${profile.id}/${crypto.randomUUID()}.${file.name.split('.').pop().toLowerCase()}`;await q(supabase.storage.from('hotel-photos').upload(key,file,{contentType:file.type}));const {data}=supabase.storage.from('hotel-photos').getPublicUrl(key);if(room){const updated=await q(supabase.from('room_types').update({photo_url:data.publicUrl}).eq('id',room.id).select().single());setRooms(v=>v.map(x=>x.id===room.id?updated:x))}else{const h=await q(supabase.from('hotels').update({cover_url:data.publicUrl}).eq('id',selected.id).select().single());setSelected(h)}},'Photo enregistrée')}
 async function importFile(file){if(!file)return;try{if(file.size>3*1024*1024)throw Error('Excel limité à 3 Mo');const result=await parseNatbeds(file,Number(year));setDraft(result);setTest('');notify(`${result.rates.length} tarifs et ${result.promotions.length} règles lus. Clique sur « Enregistrer les tarifs » pour sauvegarder.`)}catch(e){fail(e)}}

 async function uploadGallery(files,roomId=null){
  const list=Array.from(files||[]);
  if(!list.length)return;
  if(list.length>12) {fail(Error('Ajoute au maximum 12 photos à la fois.'));return;}
  await run(async()=>{
   for(const file of list){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Chaque photo doit être au format JPEG, PNG ou WEBP et peser moins de 5 Mo.');
    const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
    const path=`${profile.id}/${selected.id}/${crypto.randomUUID()}.${ext}`;
    await q(supabase.storage.from('hotel-photos').upload(path,file,{contentType:file.type,upsert:false}));
    const {data}=supabase.storage.from('hotel-photos').getPublicUrl(path);
    try{
     const created=await q(supabase.from('hotel_gallery_v10_4').insert({hotel_id:selected.id,room_id:roomId,photo_url:data.publicUrl,storage_path:path}).select().single());
     setGallery(old=>[...old,created]);
    }catch(err){await supabase.storage.from('hotel-photos').remove([path]);throw err;}
   }
  },'Photos ajoutées');
 }
 async function deleteGalleryImage(image){
  if(image.photo_url===(image.room_id?rooms.find(r=>r.id===image.room_id)?.photo_url:selected?.cover_url)){fail(Error('Sélectionne d’abord une autre photo principale avant de supprimer celle-ci.'));return;}
  await run(async()=>{
   await q(supabase.from('hotel_gallery_v10_4').delete().eq('id',image.id));
   setGallery(old=>old.filter(x=>x.id!==image.id));
   if(image.storage_path){const {error}=await supabase.storage.from('hotel-photos').remove([image.storage_path]);if(error)throw Error('Photo retirée de la galerie, mais fichier non supprimé du stockage : '+error.message);}
  },'Photo supprimée');
 }
 async function makeCover(image,room){
  if(room)await editRoom(room,'photo_url',image.photo_url);
  else await updateHotel('cover_url',image.photo_url);
 }
 async function saveImport(){if(!draft)return;await run(async()=>{const n=await q(supabase.rpc('import_hotel_excel_v12',{p_hotel:selected.id,p_rates:draft.rates,p_promotions:draft.promotions.filter(p=>p.has_value).map(({variation,has_value,...r})=>r)}));const [r,p,rt]=await Promise.all([allHotelRates(selected.id),q(supabase.from('hotel_promotions').select('*,hotel_promotion_periods(*)').eq('hotel_id',selected.id)),q(supabase.from('room_types').select('*').eq('hotel_id',selected.id))]);setRates(r);setPromos(p);setRooms(rt);setDraft(null);setTest(`${n} prix importés ; ${r.length} lignes tarifaires enregistrées au total pour cet hôtel (historique préservé).`)},'Import enregistré')}
 async function editSeason(p,season,value){await run(async()=>{const changed=await q(supabase.from('hotel_promotion_periods').update({discount_percent:Number(value)}).eq('id',season.id).select().single());setPromos(v=>v.map(x=>x.id===p.id?{...x,hotel_promotion_periods:(x.hotel_promotion_periods||[]).map(z=>z.id===season.id?changed:z)}:x))},'Réduction saisonnière enregistrée')}
 async function editRate(rate,price){await run(async()=>{const r=await q(supabase.from('rates').update({net_price:Number(price)}).eq('id',rate.id).select().single());setRates(v=>v.map(x=>x.id===r.id?r:x))},'Tarif net modifié')}
 async function seed(){await run(async()=>await ensureDefaults(selected.id),'10 chambres et 7 promotions initialisées (masquées par défaut)')}
 async function deleteHotel(){if(!selected||selected.status!=='draft'||!writable)return;await run(async()=>{await q(supabase.rpc('delete_draft_hotel_v9',{p_hotel:selected.id}));await loadList();navigate('/hotels')},'Hôtel brouillon supprimé')}
 const filtered=hotels.filter(h=>`${h.name} ${h.city} ${h.country}`.toLowerCase().includes(filter.toLowerCase()));
 const tabs=[['general','Établissement'],['rooms','Chambres'],['rates','Tarifs & disponibilités'],['promos','Promotions']];
 const header=<div className="work-header"><div><span className="eyebrow">GESTION DU CATALOGUE</span><h2>{newHotel?'Créer un établissement':selected?selected.name:'Vos établissements'}</h2><p>{selected?selected.dmc_id&&admin?'Fiche d’un DMC/Partenaire : consultation et publication uniquement. Les données sont modifiées par son propriétaire.':'Informations, chambres, tarifs et disponibilités réunis dans cet espace.':'Sélectionnez un hôtel pour ouvrir son espace de configuration.'}</p></div>{(selected||newHotel)?<button className="outline-btn" onClick={()=>navigate('/hotels')}><ArrowLeft size={16}/> Retour aux hôtels</button>:<button className="primary" onClick={()=>navigate('/hotels/new')} disabled={!canCreate}><Plus size={16}/> Nouvel hôtel</button>}</div>;
 if(!selected&&!newHotel)return <>{header}<div className="card"><label>Rechercher dans vos établissements<input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Hôtel, ville, pays…"/></label></div><div className="hotel-list-v6">{filtered.map(h=><button key={h.id} className="hotel-row-v6" onClick={()=>open(h)}><div className="hotel-thumb-v6">{h.cover_url?<img src={h.cover_url} alt=""/>:<Hotel size={25}/>}</div><div><strong>{h.name}</strong><small>{h.city}, {h.country} · {h.stars} étoiles</small></div><span className={h.status==='published'?'pill active-pill':'pill'}>{h.status==='published'?'Publié':'Brouillon'}</span><span className="open-label">Gérer →</span></button>)}{!filtered.length&&<div className="card">Aucun hôtel trouvé. Créez votre premier établissement.</div>}</div></>;
 if(selected&&tab==='delete')return <>{header}<div className="card danger-zone"><h3>Supprimer cet établissement ?</h3><p>Cette action est définitive. Pour protéger les réservations et l'historique commercial, seuls les hôtels en brouillon sans réservation peuvent être supprimés.</p><div className="actions"><button className="outline-btn" onClick={()=>navigate(`/hotels/${selected.id}/general`)}>Annuler</button><button className="danger-button" disabled={busy||selected.status!=='draft'} onClick={deleteHotel}>Confirmer la suppression</button></div></div></>;
 return <>{header}{selected&&<nav className="workspace-tabs">{tabs.map(([id,label])=><button key={id} onClick={()=>navigate(`/hotels/${selected.id}/${id}`)} className={tab===id?'chosen':''}>{label}</button>)}</nav>}{selected&&tab==='general'&&<div className="entity-aux-actions"><button className="text-danger" onClick={()=>navigate(`/hotels/${selected.id}/delete`)}>Supprimer cet hôtel en brouillon</button></div>}
 {(newHotel||tab==='general')&&<div className="card"><h3>Identité de l’établissement</h3><form className="formgrid" onSubmit={saveHotel}><label>Nom de l’hôtel<input required disabled={busy||(!writable&&!newHotel)} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Ville<input required disabled={busy||(!writable&&!newHotel)} value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label><label>Pays<input required disabled={busy||(!writable&&!newHotel)} value={form.country} onChange={e=>setForm({...form,country:e.target.value})}/></label><label>Type d’établissement<select disabled={busy||(!writable&&!newHotel)} value={form.property_type||'hotel'} onChange={e=>setForm({...form,property_type:e.target.value})}><option value="hotel">Hôtel</option><option value="aparthotel">Appart’hôtel</option><option value="apartment">Appartement</option></select></label><label>Classement<select disabled={busy||(!writable&&!newHotel)} value={form.stars} onChange={e=>setForm({...form,stars:Number(e.target.value)})}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} étoile{n>1?'s':''}</option>)}</select></label><label className="fullfield">Adresse complète de l’établissement<input value={form.address||''} disabled={busy||(!writable&&!newHotel)} onChange={e=>setForm({...form,address:e.target.value})} placeholder="Rue, numéro, code postal, ville et pays"/></label><label className="fullfield">Points forts / équipements (séparer par des virgules)<input value={(form.highlights||[]).join(', ')} disabled={busy||(!writable&&!newHotel)} onChange={e=>setForm({...form,highlights:e.target.value.split(',').map(x=>x.trim()).filter(Boolean)})} placeholder="Wi-Fi, Piscine, Parking, Restaurant"/></label><label className="fullfield">Description publique<textarea rows={4} disabled={busy||(!writable&&!newHotel)} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><button className="primary" disabled={busy||(!writable&&!newHotel)}><Save size={16}/>{selected?'Enregistrer l’hôtel':'Créer l’hôtel'}</button></form>{selected&&<><div className="photo-editor">{selected.cover_url&&<img src={selected.cover_url} alt="Couverture hôtel"/>}<label>Photo principale<input type="file" accept="image/png,image/jpeg,image/webp" disabled={!writable||busy} onChange={e=>photo(e.target.files?.[0])}/></label></div><PhotoGallery title="Galerie de l'hôtel" photos={gallery.filter(p=>!p.room_id)} cover={selected.cover_url} disabled={!writable||busy} onUpload={files=>uploadGallery(files)} onDelete={deleteGalleryImage} onCover={image=>makeCover(image,null)}/>{canPublish&&<div className="publication"><div><strong>Visibilité du catalogue</strong><small>Seul l’administrateur publie un hôtel auprès des agences.</small></div><button className="primary" disabled={busy} onClick={()=>publishHotel(selected.status==='draft')}>{selected.status==='draft'?'Publier l’hôtel':'Dépublier l’hôtel'}</button></div>}</>}</div>}
 {selected&&tab==='rooms'&&<div className="card"><div className="row-between"><div><h3>Catégories de chambres</h3><p>Types NATBEDS prévus par défaut. Chaque catégorie a sa description, sa photo et sa visibilité.</p></div><button disabled={!writable||busy} onClick={seed}>Initialiser les 10 catégories</button></div><div className="nat-room-list">{rooms.map(room=><button type="button" className="nat-room-list-item" key={room.id} onClick={()=>navigate(`/hotels/${selected.id}/room/${room.id}`)}><span className="nat-room-list-image">{room.photo_url?<img src={room.photo_url} alt=""/>:<ImagePlus size={24}/>}</span><span className="nat-room-list-text"><strong>{room.display_name||names[room.name]||room.name}</strong><small>{room.capacity||2} voyageur(s) · Photos et détails de la chambre</small></span><span className="pill">{room.is_public?'Publique':'Masquée'}</span><span>Ouvrir →</span></button>)}</div><form className="formgrid" onSubmit={addRoom}><label>Autre catégorie<input value={newRoom} disabled={!writable||busy} onChange={e=>setNewRoom(e.target.value)} placeholder="Ex. FAMILY SUITE"/></label><button disabled={!writable||busy||!newRoom.trim()}><Plus size={16}/> Ajouter</button></form></div>}
 {selected&&tab==='room'&&(()=>{const room=rooms.find(x=>x.id===route.split('/')[4]);return room?<div className="card nat-room-detail"><button type="button" className="v7-back" onClick={()=>navigate(`/hotels/${selected.id}/rooms`)}><ArrowLeft size={16}/> Retour aux chambres</button><h3>{room.display_name||names[room.name]||room.name}</h3><RoomEditor key={room.id} room={room} disabled={!writable||busy} onSave={(field,value)=>editRoom(room,field,value)} onPhoto={file=>photo(file,room)}/><PhotoGallery title="Photos de la chambre" photos={gallery.filter(p=>p.room_id===room.id)} cover={room.photo_url} disabled={!writable||busy} onUpload={files=>uploadGallery(files,room.id)} onDelete={deleteGalleryImage} onCover={image=>makeCover(image,room)}/></div>:<div className="card">Chambre introuvable. <button onClick={()=>navigate(`/hotels/${selected.id}/rooms`)}>Retour</button></div>})()}
 {selected&&tab==='promos'&&<div className="card"><div className="row-between"><div><h3>Enfants et offres spéciales</h3><p>Importées depuis l’Excel, modifiables et masquées par défaut. Les remises ne changent pas automatiquement les prix de recherche.</p></div><button onClick={seed} disabled={!writable||busy}>Initialiser les 7 règles</button></div><div className="promo-list-v6">{promos.map(p=><PromoEditor key={p.id} promo={p} disabled={!writable||busy} onSave={(field,value)=>editPromo(p,field,value)} onEditSeason={(season,value)=>editSeason(p,season,value)}/>)}</div>{!promos.length&&<p>Aucune promotion. Initialisez les règles ou importez le modèle Excel.</p>}</div>}
 {selected&&tab==='rates'&&<section className="nbx-management-tab">
   <div className="nbx-management-header"><h3>Tarifs & disponibilités</h3><p>Retrouvez les prix par nuitée, les stocks quotidiens et les fermetures de vente du même établissement.</p></div>
   {writable?<div className="nbx-management-panels">
     <div className="nbx-management-embed"><RateVariantsPanel profile={profile} route={`/rates-v11/${selected.id}`} notify={notify} fail={fail}/></div>
     <div className="nbx-management-embed"><AvailabilityPanel profile={profile} route={`/availability/${selected.id}`} navigate={navigate} notify={notify} fail={fail}/></div>
   </div>:<div className="card"><p>Les tarifs et disponibilités de cet établissement sont gérés par son DMC/Partenaire propriétaire.</p></div>}
 </section>}

 </>;
}
function PhotoGallery({photos,cover,disabled,onUpload,onDelete,onCover,title}){
 const images=[...(cover?[{id:'cover',url:cover,primary:true}]:[]),...photos.map(photo=>({...photo,url:photo.photo_url}))];
 return <section className="nat-gallery"><div className="nat-gallery-head"><div><h3>{title}</h3><p>Parcourez les images avec les flèches. Formats JPEG, PNG ou WebP, 5 Mo maximum par image.</p></div><label className="outline-btn nat-upload">+ Ajouter des photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e=>{onUpload(e.target.files);e.target.value=''}}/></label></div>
 <ImageCarousel images={images} alt={title} className="nat-slider-editor" actions={image=><div className="nat-gallery-tools">{cover===image.url?<span className="nat-cover-label">Photo principale</span>:<button type="button" disabled={disabled} onClick={()=>onCover(image)}>Définir en principale</button>}{image.id!=='cover'&&<button type="button" className="text-danger" disabled={disabled} onClick={()=>{if(window.confirm('Supprimer cette photo de la galerie ?'))onDelete(image)}}>Supprimer cette photo</button>}</div>} emptyMessage="Ajoutez des photos pour enrichir cette fiche."/>
 </section>
}

function RoomEditor({room,disabled,onSave,onPhoto}){const [label,setLabel]=useState(room.display_name||names[room.name]||room.name),[description,setDescription]=useState(room.description||''),[capacity,setCapacity]=useState(room.capacity);return <div className="room-editor"><div className="room-editor-photo">{room.photo_url?<img src={room.photo_url} alt={label}/>:<ImagePlus size={29}/>}</div><div className="room-editor-content"><div className="row-between"><strong>{room.name}</strong><label className="switchline"><input type="checkbox" checked={!!room.is_public} disabled={disabled} onChange={e=>onSave('is_public',e.target.checked)}/>{room.is_public?'Publique':'Masquée'}</label></div><label>Libellé<input value={label} disabled={disabled} onChange={e=>setLabel(e.target.value)} onBlur={()=>{if(label!==(room.display_name||names[room.name]||room.name))onSave('display_name',label)}}/></label><label>Description<textarea rows={2} value={description} disabled={disabled} onChange={e=>setDescription(e.target.value)} onBlur={()=>{if(description!==room.description)onSave('description',description)}}/></label><div className="room-inline"><label>Capacité<input type="number" min="1" max="20" value={capacity} disabled={disabled} onChange={e=>setCapacity(e.target.value)} onBlur={()=>{if(Number(capacity)!==room.capacity)onSave('capacity',Number(capacity))}}/></label><label>Photo<input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled} onChange={e=>onPhoto(e.target.files?.[0])}/></label></div></div></div>}
function PromoEditor({promo,disabled,onSave,onEditSeason}){const [discount,setDiscount]=useState(promo.discount_percent),[description,setDescription]=useState(promo.description||'');return <div className="promo-row"><div><strong>{promo.label}</strong><small>{promo.kind==='child'?'Réduction enfant':'Offre spéciale'} · {promo.imported?'Importée depuis Excel':'Règle configurable'}{promo.hotel_promotion_periods?.length?` · ${promo.hotel_promotion_periods.length} périodes`:''}</small></div><label>Réduction (%)<input type="number" step="0.01" min="0" max="100" value={discount} disabled={disabled} onChange={e=>setDiscount(e.target.value)} onBlur={()=>{if(Number(discount)!==Number(promo.discount_percent))onSave('discount_percent',Number(discount))}}/></label><label>Description<input value={description} disabled={disabled} onChange={e=>setDescription(e.target.value)} onBlur={()=>{if(description!==promo.description)onSave('description',description)}}/></label><label className="switchline"><input type="checkbox" checked={!!promo.is_public} disabled={disabled} onChange={e=>onSave('is_public',e.target.checked)}/>{promo.is_public?'Publique':'Masquée'}</label>
 {(promo.hotel_promotion_periods||[]).length>0&&<div className="promo-seasons">{promo.hotel_promotion_periods.map(season=><SeasonEditor key={season.id} season={season} disabled={disabled} onSave={value=>onEditSeason(season,value)}/>)}</div>}
 </div>}

function SeasonEditor({season,disabled,onSave}){const [val,setVal]=useState(season.discount_percent);return <label className="season-field">{season.date_start} → {season.date_end}<input type="number" min="0" max="100" step="0.01" value={val} disabled={disabled} onChange={e=>setVal(e.target.value)} onBlur={()=>{if(Number(val)!==Number(season.discount_percent))onSave(val)}}/>%</label>}
function RatePrice({rate,disabled,onSave}){const [value,setValue]=useState(rate.net_price);return <input className="rate-price-field" type="number" step="0.01" min="0" max="100000" value={value} disabled={disabled} onChange={e=>setValue(e.target.value)} onBlur={()=>{if(Number(value)!==Number(rate.net_price))onSave(value)}} aria-label={`Tarif net ${rate.room_name} ${rate.board}`}/>}
