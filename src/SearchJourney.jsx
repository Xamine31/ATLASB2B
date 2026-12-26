import React,{useEffect,useMemo,useState} from 'react';
import ImageCarousel from './ImageCarousel';
import {ArrowLeft,ArrowRight,CalendarDays,CheckCircle2,ChevronRight,Hotel,MapPin,Search,ShieldCheck,SlidersHorizontal,Sparkles,Users,Wallet} from 'lucide-react';
import {supabase,euro} from './supabase';
import {normalizedHotelCard} from './catalogModel';
const unpack=async op=>{const {data,error}=await op;if(error)throw Error(error.message);return data||[]};
const nextDate=(days)=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+days);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const dayDiff=(from,to)=>Math.round((new Date(to+'T12:00:00')-new Date(from+'T12:00:00'))/86400000);
const BOARD_NAMES={'RO':'Hébergement seul','BB':'Petit-déjeuner inclus','HB':'Demi-pension','FB':'Pension complète','ALL IN':'Tout compris'};
const money=n=>euro(Number(n||0));

export default function SearchJourney({route,navigate,notify,fail}){
 const [query,setQuery]=useState(''),[checkin,setCheckin]=useState(nextDate(4)),[checkout,setCheckout]=useState(nextDate(7)),[adults,setAdults]=useState(2),[children,setChildren]=useState(0),[rooms,setRooms]=useState(1);
 const [results,setResults]=useState([]),[selected,setSelected]=useState(null),[options,setOptions]=useState([]),[promos,setPromos]=useState([]),[chosen,setChosen]=useState(''),[guest,setGuest]=useState('');
 const [starFilter,setStarFilter]=useState(''),[propertyFilter,setPropertyFilter]=useState(''),[propertyMap,setPropertyMap]=useState({}),[fareType,setFareType]=useState('refundable'),[roomFilter,setRoomFilter]=useState(''),[boardFilter,setBoardFilter]=useState(''),[filterOptions,setFilterOptions]=useState({});
 const [roomType,setRoomType]=useState(''),[chosenBoard,setChosenBoard]=useState(''),[selectedPromo,setSelectedPromo]=useState('');
 const [gallery,setGallery]=useState([]),[roomInfo,setRoomInfo]=useState([]),[resultPhotos,setResultPhotos]=useState({});
 const [roomDetail,setRoomDetail]=useState('');
 const [lightbox,setLightbox]=useState('');
 const [guestEntries,setGuestEntries]=useState([{first_name:'',last_name:''}]),[childAges,setChildAges]=useState([]),[guestEmail,setGuestEmail]=useState(''),[guestPhone,setGuestPhone]=useState(''),[nationality,setNationality]=useState(''),[specialRequests,setSpecialRequests]=useState(''),[acceptTerms,setAcceptTerms]=useState(false);
 useEffect(()=>{
  if(!route.startsWith('/search/hotel/'))return;
  const [rawPath,rawQuery='']=route.slice('/search/hotel/'.length).split('?');
  const [rawId,,roomSlug]=rawPath.split('/');
  setRoomDetail(roomSlug?decodeURIComponent(roomSlug):'');
  if(selected?.hotel_id===rawId)return;
  const params=new URLSearchParams(rawQuery);
  const ci=params.get('checkin'),co=params.get('checkout');
  if(!ci||!co)return;
  let active=true;
  (async()=>{try{
   const rs=await unpack(supabase.rpc('hotel_search_v11',{p_checkin:ci,p_checkout:co,p_city:params.get('city')||'',p_rooms:Number(params.get('rooms')||1),p_adults:Number(params.get('adults')||2),p_children:Number(params.get('children')||0)}));
   const hotel=rs.find(x=>x.hotel_id===rawId);
   if(!hotel||!active)return;
   const [opts,pr,images,details]=await Promise.all([unpack(supabase.rpc('hotel_options_v11',{p_hotel:rawId,p_checkin:ci,p_checkout:co})),unpack(supabase.from('hotel_promotions').select('code,label,kind,description,discount_percent,hotel_promotion_periods(date_start,date_end,discount_percent)').eq('hotel_id',rawId).eq('is_public',true)),unpack(supabase.from('hotel_gallery_v10_4').select('id,room_id,photo_url').eq('hotel_id',rawId)),unpack(supabase.from('room_types').select('id,name,display_name,description,capacity,photo_url').eq('hotel_id',rawId).eq('is_public',true))]);
   if(!active)return;
   setCheckin(ci);setCheckout(co);setQuery(params.get('city')||'');setRooms(Number(params.get('rooms')||1));setAdults(Number(params.get('adults')||2));setChildren(Number(params.get('children')||0));setResults(rs.map(h=>normalizedHotelCard(h)));setOptions(opts);setPromos(pr);setGallery(images);setRoomInfo(details);setRoomType('');setChosenBoard('');setSelectedPromo('');setFareType('refundable');setVerifiedDates(`${ci}|${co}`);setSelected(normalizedHotelCard(hotel));setSearched(true);
  }catch(ex){if(active)fail(ex)}})();
  return()=>{active=false};
 },[route]);
 const [busy,setBusy]=useState(false),[searched,setSearched]=useState(false),[verifiedDates,setVerifiedDates]=useState(null),[term,setTerm]=useState('');
 const nights=dayDiff(checkin,checkout);
 const available=options.filter(o=>(o.capacity||2)*rooms>=adults+children);
 const roomTypes=useMemo(()=>[...new Map(available.map(o=>[o.room_name,o])).values()],[available]);
 const activeRoom=roomTypes.some(o=>o.room_name===roomType)?roomType:'';
 const boards=available.filter(o=>o.room_name===activeRoom&&o.fare_type===fareType);
 const choice=boards.find(o=>o.board===chosenBoard)||null;
 const activePromos=promos.filter(p=>{
  if(p.kind==='child'&&children===0)return false;
  const periods=p.hotel_promotion_periods||[];
  return !periods.length||periods.some(period=>period.date_start<=checkin&&period.date_end>=checkout);
 });
 const selectedPromotion=activePromos.find(p=>p.code===selectedPromo);
 
 const total=choice?Number(choice.total_price)*rooms:0;
 const normalizedGuests=Array.from({length:Math.max(1,rooms)},(_,i)=>({first_name:(guestEntries[i]?.first_name||'').trim(),last_name:(guestEntries[i]?.last_name||'').trim()}));
 const setGuestField=(index,field,value)=>setGuestEntries(old=>{const arr=[...old];while(arr.length<=index)arr.push({first_name:'',last_name:''});arr[index]={...arr[index],[field]:value};return arr});
 const searchHotels=async(e)=>{
  e?.preventDefault?.();
  if(nights<1||nights>30){fail(Error('Sélectionne un séjour de 1 à 30 nuits.'));return}
  setBusy(true);setSelected(null);setChosen('');setRoomType('');setChosenBoard('');setSelectedPromo('');setOptions([]);setPromos([]);
  try{const data=await unpack(supabase.rpc('hotel_search_v11',{p_checkin:checkin,p_checkout:checkout,p_city:query,p_rooms:rooms,p_adults:adults,p_children:children}));setResults(data.map(h=>normalizedHotelCard(h)));if(data.length){const ids=data.map(h=>h.hotel_id);const meta=await unpack(supabase.from('hotels').select('id,property_type').in('id',ids));setPropertyMap(Object.fromEntries(meta.map(x=>[x.id,x.property_type])))}setFilterOptions({});setSearched(true);setVerifiedDates(`${checkin}|${checkout}`);setTerm(query)}
  catch(ex){setResults([]);fail(ex)}finally{setBusy(false)}
 };
 const openHotel=async(h)=>{
  setBusy(true);
  try{
   const [opts,pr,images,details]=await Promise.all([
    unpack(supabase.rpc('hotel_options_v11',{p_hotel:h.hotel_id,p_checkin:checkin,p_checkout:checkout})),
    unpack(supabase.from('hotel_promotions').select('code,label,kind,description,discount_percent,hotel_promotion_periods(date_start,date_end,discount_percent)').eq('hotel_id',h.hotel_id).eq('is_public',true)),
    unpack(supabase.from('hotel_gallery_v10_4').select('id,room_id,photo_url').eq('hotel_id',h.hotel_id)),
    unpack(supabase.from('room_types').select('id,name,display_name,description,capacity,photo_url').eq('hotel_id',h.hotel_id).eq('is_public',true))
   ]);
   setOptions(opts);setPromos(pr);setGallery(images);setRoomInfo(details);setRoomDetail('');setChosen('');setRoomType('');setChosenBoard('');setSelectedPromo('');setFareType('refundable');setSelected(h);navigate(`/search/hotel/${h.hotel_id}?${new URLSearchParams({checkin,checkout,city:query,rooms:String(rooms),adults:String(adults),children:String(children)})}`);window.scrollTo({top:0,behavior:'smooth'});
  }catch(ex){fail(ex)}finally{setBusy(false)}
 };
 const hotelQuery=()=>new URLSearchParams({checkin,checkout,city:query,rooms:String(rooms),adults:String(adults),children:String(children)}).toString();
 const showRoom=(roomName)=>{setRoomDetail(roomName);navigate(`/search/hotel/${selected.hotel_id}/room/${encodeURIComponent(roomName)}?${hotelQuery()}`);window.scrollTo({top:0,behavior:'smooth'});};
 const closeRoom=()=>{setRoomDetail('');navigate(`/search/hotel/${selected.hotel_id}?${hotelQuery()}`);};
 const selectedRoomInfo=roomInfo.find(r=>r.name===roomDetail);
 const roomImages=roomDetail?[...(selectedRoomInfo?.photo_url?[selectedRoomInfo.photo_url]:[]),...gallery.filter(g=>g.room_id===selectedRoomInfo?.id).map(g=>g.photo_url)]:[];
 const hotelImages=[...(selected?.cover_url?[selected.cover_url]:[]),...gallery.filter(g=>!g.room_id).map(g=>g.photo_url)];
 const request=async(e)=>{
  e.preventDefault();if(!choice||!selected)return;
  if(adults<rooms||normalizedGuests.some(x=>x.first_name.length<2||x.last_name.length<2)||childAges.length<children||childAges.slice(0,children).some(x=>x===''||x===undefined||Number(x)<0)||!guestEmail.includes('@')||guestPhone.trim().length<5||nationality.trim().length<2||!acceptTerms){fail(Error('Complète les coordonnées voyageurs et accepte les conditions avant de poursuivre.'));return}
  setBusy(true);
  try{
   const bookingId=await unpack(supabase.rpc('submit_booking_v11',{p_hotel:selected.hotel_id,p_room:choice.room_name,p_board:choice.board,p_checkin:checkin,p_checkout:checkout,p_guest:normalizedGuests[0].first_name+' '+normalizedGuests[0].last_name,p_room_count:rooms,p_adults:adults,p_children:children,p_fare_type:fareType,p_email:guestEmail.trim(),p_phone:guestPhone.trim(),p_nationality:nationality.trim(),p_special:[specialRequests.trim(),selectedPromotion?`Promotion demandée : ${selectedPromotion.label} (${selectedPromotion.code}), sous réserve de vérification par le partenaire. Aucun rabais appliqué au prix bloqué.`:''].filter(Boolean).join('\n'),p_guests:normalizedGuests.map((g,i)=>({first_name:g.first_name,last_name:g.last_name,room_number:i+1,children_ages:i===0?childAges.slice(0,children).map(Number):[]}))}));
   notify('Réservation transmise. Consultez Mes réservations pour connaître son statut réel et son éventuel voucher.');
   setSelected(null);setRoomType('');setChosenBoard('');setSelectedPromo('');navigate('/bookings');setResults([]);setSearched(false);setGuest('');setGuestEntries([{first_name:'',last_name:''}]);setChildAges([]);setGuestEmail('');setGuestPhone('');setNationality('');setSpecialRequests('');setAcceptTerms(false);
  }catch(ex){fail(ex)}finally{setBusy(false)}
 };
 const changeDates=async(e)=>{e.preventDefault();await searchHotels()};
 useEffect(()=>{if(!searched||selected||!results.length)return;let active=true;Promise.all(results.map(h=>supabase.rpc('hotel_options_v11',{p_hotel:h.hotel_id,p_checkin:checkin,p_checkout:checkout}).then(({data,error})=>error?[]:(data||[])))).then(groups=>{if(active)setFilterOptions(Object.fromEntries(results.map((h,i)=>[h.hotel_id,groups[i]])))});return()=>{active=false}},[searched,results,checkin,checkout,selected]);
 // Read only public hotel gallery photos, in one query per results page.
 useEffect(()=>{
  if(!results.length||selected)return;
  const ids=[...new Set(results.map(h=>h.hotel_id).filter(Boolean))].slice(0,100);
  let alive=true;
  supabase.from('hotel_gallery_v10_4').select('hotel_id,room_id,photo_url').in('hotel_id',ids).is('room_id',null)
   .then(({data,error})=>{
    if(!alive)return;
    if(error){setResultPhotos({});return;}
    const grouped={};for(const image of data||[]){(grouped[image.hotel_id]??=[]).push({url:image.photo_url});}
    setResultPhotos(grouped);
   });
  return()=>{alive=false};
 },[results,selected]);
 const matchingOffers=h=>(filterOptions[h.hotel_id]||[]).filter(o=>(o.capacity||2)*rooms>=adults+children&&(!roomFilter||o.room_name.toLowerCase().includes(roomFilter.toLowerCase()))&&(!boardFilter||o.board===boardFilter));
 const filteredResults=results.filter(h=>(!roomFilter&&!boardFilter||matchingOffers(h).length>0)&&(!starFilter||Number(h.stars)===Number(starFilter))&&(!propertyFilter||propertyMap[h.hotel_id]===propertyFilter));
 return <div className="v7-journey">{lightbox&&<div className="nat-lightbox" role="dialog" aria-modal="true" aria-label="Photo agrandie" onClick={()=>setLightbox('')}><button type="button" className="nat-lightbox-close" onClick={()=>setLightbox('')}>Fermer ×</button><img src={lightbox} alt="Photo de l’établissement" onClick={e=>e.stopPropagation()}/></div>}
  <div className="v7-intro"><div><span className="eyebrow">SÉLECTION HÔTELIÈRE · ESPACE AGENCE</span><h2>Votre prochaine destination.</h2><p>Découvrez les établissements disponibles, puis composez le séjour idéal pour votre client.</p></div><div className="v7-intro-icon"><Hotel size={34}/></div></div>
  <form className="v7-searchbar" onSubmit={changeDates}>
   <label><span><MapPin size={14}/> Destination ou hôtel</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ville, pays, établissement"/></label>
   <label><span><CalendarDays size={14}/> Arrivée</span><input type="date" min={nextDate(0)} value={checkin} required onChange={e=>{setCheckin(e.target.value);if(e.target.value>=checkout)setCheckout(nextDate(8))}}/></label>
   <label><span><CalendarDays size={14}/> Départ</span><input type="date" min={checkin} value={checkout} required onChange={e=>setCheckout(e.target.value)}/></label>
   <button className="primary" disabled={busy}><Search size={17}/>{busy?'Recherche…':'Rechercher'}</button>
  </form>
  {selected&&verifiedDates!==`${checkin}|${checkout}`&&<div className="alert info">Les dates ont changé. Lancez une nouvelle recherche pour recalculer les tarifs.</div>}
  {!selected? <><div className="nat-search-filters card"><label>Catégorie (étoiles)<select value={starFilter} onChange={e=>setStarFilter(e.target.value)}><option value="">Toutes catégories</option>{[1,2,3,4,5].map(x=><option key={x} value={x}>{x} étoiles</option>)}</select></label><label>Type d’établissement<select value={propertyFilter} onChange={e=>setPropertyFilter(e.target.value)}><option value="">Tous types</option><option value="hotel">Hôtel</option><option value="aparthotel">Appart’hôtel</option><option value="apartment">Appartement</option></select></label><label>Type de chambre<select value={roomFilter} onChange={e=>setRoomFilter(e.target.value)}><option value="">Toutes les chambres</option>{[...new Set(Object.values(filterOptions).flat().map(x=>x.room_name))].filter(Boolean).sort().map(x=><option key={x} value={x}>{x}</option>)}</select></label><label>Formule de pension<select value={boardFilter} onChange={e=>setBoardFilter(e.target.value)}><option value="">Toutes les pensions</option>{Object.entries(BOARD_NAMES).map(([v,n])=><option value={v} key={v}>{n}</option>)}</select></label><button type="button" className="outline-btn" onClick={()=>{setRoomFilter('');setBoardFilter('');setStarFilter('');setPropertyFilter('')}}>Effacer les filtres</button></div>
   <div className="v7-list-head"><div><h3>{!searched?'Une sélection pensée pour les professionnels':'Hôtels correspondant à votre recherche'}</h3><p>{searched?`${term||'Toutes destinations'} · ${nights} nuit${nights>1?'s':''} · Prix total du séjour · hors promotions`:'Recherchez une destination et consultez le prix le plus compétitif par hôtel.'}</p></div><span className="v7-small-pill"><SlidersHorizontal size={14}/> Tarifs professionnels</span></div>
   {searched&&!filteredResults.length&&<div className="card v7-empty"><Search size={34}/><h3>Aucun hôtel disponible pour ces critères</h3><p>Vérifiez les dates et les tarifs publiés, ou recherchez une autre destination.</p></div>}
   <div className="v7-hotel-list">{filteredResults.map(h=><article className="v7-hotel-card" key={h.hotel_id}><div className="v7-hotel-photo">{(h.cover_url||resultPhotos[h.hotel_id]?.length)?<ImageCarousel images={[...(h.cover_url?[{url:h.cover_url}]:[]),...(resultPhotos[h.hotel_id]||[])]} alt={h.hotel_name} className="nat-slider-card" onOpen={setLightbox}/>:<div className="v7-no-photo"><Hotel size={36}/><span>NATBEDS</span></div>}</div><div className="v7-hotel-description"><div className="v7-stars">{'★'.repeat(Math.min(5,h.stars||3))}</div><h3>{h.hotel_name}</h3><p className="v7-location"><MapPin size={14}/>{h.city}, {h.country}</p><p className="v7-desc">{h.description||'Découvrez cet établissement et ses différentes formules de séjour.'}</p></div><div className="v7-hotel-price"><small>À partir de</small><strong>{money(((roomFilter||boardFilter)&&matchingOffers(h).length?Math.min(...matchingOffers(h).map(o=>Number(o.total_price)*rooms)):h.from_price))}</strong><span>Pour {nights} nuit{nights>1?'s':''} · {rooms} chambre{rooms>1?'s':''}</span><span>Hors promotions · sous réserve de confirmation</span><button className="primary" disabled={busy} onClick={()=>openHotel(h)}>Voir les offres <ChevronRight size={17}/></button></div></article>)}</div>
  </>:<>
   <button className="v7-back" onClick={()=>{setSelected(null);setChosen('');setRoomType('');setChosenBoard('');setSelectedPromo('');navigate('/search')}}><ArrowLeft size={16}/> Tous les hôtels</button>
   <div className="v7-detail-hero"><div className="v7-detail-cover"><ImageCarousel images={[...new Set(hotelImages)].map(url=>({url}))} alt={selected.hotel_name} className="nat-slider-hero" onOpen={setLightbox}/></div><div className="v7-detail-title"><div className="v7-stars">{'★'.repeat(Math.min(5,selected.stars||3))}</div><h2>{selected.hotel_name}</h2><p><MapPin size={16}/>{selected.city}, {selected.country}</p><HotelDetailsV12 hotelId={selected.hotel_id}/><p>{selected.description||'Choisissez votre catégorie de chambre et votre formule pour obtenir le tarif exact.'}</p></div></div>

   {roomDetail?<div className="card nat-public-room-detail"><button type="button" className="v7-back" onClick={closeRoom}><ArrowLeft size={16}/> Retour aux types de chambres</button><h3>{selectedRoomInfo?.display_name||roomDetail}</h3>{selectedRoomInfo?<><p>Capacité : {selectedRoomInfo.capacity||2} voyageur(s)</p><p className="nat-room-description">{selectedRoomInfo.description||'Cette catégorie de chambre ne possède pas encore de description détaillée.'}</p><ImageCarousel images={[...new Set(roomImages)].map(url=>({url}))} alt={selectedRoomInfo.display_name||roomDetail} className="nat-slider-room" onOpen={setLightbox}/></>:<p>Informations de chambre indisponibles.</p>}</div>:<>
   <div className="v7-config-head"><div><span className="eyebrow">CONFIGURATION DE SÉJOUR</span><h3>Composez votre séjour</h3></div><span className="v7-small-pill"><ShieldCheck size={15}/> Tarif recalculé avant demande</span></div>
   <div className="v7-config-layout"><div className="v7-config-main">
    <div className="card v7-card"><h3><Users size={19}/> Voyageurs et chambres</h3><div className="v7-field-grid"><label>Chambres<select value={rooms} onChange={e=>setRooms(Number(e.target.value))}>{[1,2,3,4,5].map(x=><option key={x} value={x}>{x}</option>)}</select></label><label>Adultes<select value={adults} onChange={e=>setAdults(Number(e.target.value))}>{Array.from({length:20},(_,i)=>i+1).map(x=><option key={x} value={x}>{x}</option>)}</select></label><label>Enfants<select value={children} onChange={e=>setChildren(Number(e.target.value))}>{Array.from({length:21},(_,i)=>i).map(x=><option key={x} value={x}>{x}</option>)}</select></label></div><p className="v7-help">La capacité totale doit couvrir tous les voyageurs. Les réductions enfants et autres promotions seront calculées uniquement lorsqu'une règle tarifaire validée sera disponible.</p></div>
    <div className="card v7-card nat-steps"><div className="nat-step-header"><span className="nat-step-index">1</span><div><h3>Choisissez votre type de chambre</h3><p>Une chambre par catégorie, sans liste de toutes les combinaisons tarifaires.</p></div></div>
      {roomTypes.length?<div className="nat-room-select"><label>Catégorie de chambre<select value={activeRoom} onChange={e=>{setRoomType(e.target.value);setChosenBoard('');setSelectedPromo('')}}><option value="">Sélectionnez un type de chambre</option>{roomTypes.map(o=><option key={o.room_name} value={o.room_name}>{o.room_label||o.room_name} · {o.capacity||2} voyageurs</option>)}</select></label>{activeRoom&&(()=>{const info=roomTypes.find(x=>x.room_name===activeRoom),detail=roomInfo.find(x=>x.name===activeRoom);const img=info?.room_photo||detail?.photo_url||gallery.find(g=>g.room_id===detail?.id)?.photo_url;return <div className="nat-selected-room">{img&&<img src={img} alt={info?.room_label||activeRoom}/>}<div><strong>{info?.room_label||activeRoom}</strong><p>{detail?.description||'Découvrez les photos et caractéristiques de cette catégorie.'}</p><button type="button" className="outline-btn" onClick={()=>showRoom(activeRoom)}>Voir la fiche et toutes les photos →</button></div></div>})()}</div>:<div className="alert info">Aucune chambre compatible avec le nombre de voyageurs sélectionné.</div>}
    </div>
    {activeRoom&&<div className="card v7-card nat-steps"><label className="nat-booking-dropdown">Conditions tarifaires<select value={fareType} onChange={e=>{setFareType(e.target.value);setChosenBoard('')}}><option value="refundable">Remboursable</option><option value="nonrefundable">Non remboursable</option></select></label><div className="nat-step-header"><span className="nat-step-index">2</span><div><h3>Choisissez votre pension</h3><p>Seules les pensions disponibles pour la chambre sélectionnée sont proposées.</p></div></div><label className="nat-booking-dropdown">Formule de pension<select value={chosenBoard} onChange={e=>{setChosenBoard(e.target.value);setSelectedPromo('')}}><option value="">Sélectionnez une pension</option>{boards.map(o=><option key={o.board} value={o.board}>{BOARD_NAMES[o.board]||o.board} — {money(Number(o.total_price)*rooms)} / séjour</option>)}</select></label>{choice&&<p className="nat-booking-current-price"><CheckCircle2 size={18}/> {BOARD_NAMES[choice.board]||choice.board} · {money(total)} pour {nights} nuit(s)</p>}</div>}
    {choice&&<div className="card v7-card nat-steps"><div className="nat-step-header"><span className="nat-step-index">3</span><div><h3>Promotions applicables</h3><p>Choisissez une promotion pour demander son examen, lorsque ses conditions sont réunies.</p></div></div><label className="nat-booking-dropdown">Offre ou avantage<select value={selectedPromo} onChange={e=>setSelectedPromo(e.target.value)}><option value="">Aucune promotion — tarif standard</option>{activePromos.map(p=><option value={p.code} key={p.code}>{p.label}</option>)}</select></label>{selectedPromotion&&<p className="muted">{selectedPromotion.description||'La promotion est soumise à vérification et n’est pas encore déduite du prix.'}</p>}<p className="v7-help">Les réductions ne sont pas déduites automatiquement du crédit. Le tarif confirmé est recalculé dans Supabase.</p></div>}
   </div><aside className="v7-config-side"><div className="card v7-recap"><span className="eyebrow">RÉCAPITULATIF</span><h3>Votre proposition</h3><div className="v7-recap-line"><span>Séjour</span><b>{nights} nuits</b></div><div className="v7-recap-line"><span>Chambres</span><b>{rooms}</b></div><div className="v7-recap-line"><span>Voyageurs</span><b>{adults} adultes · {children} enfants</b></div><div className="v7-recap-line"><span>Catégorie</span><b>{choice?.room_label||'—'}</b></div><div className="v7-recap-line"><span>Pension</span><b>{choice?BOARD_NAMES[choice.board]:'—'}</b></div><div className="v7-recap-line"><span>Annulation</span><b>{fareType==='nonrefundable'?'Non remboursable':'Remboursable'}</b></div><div className="v7-recap-line"><span>Promotion demandée</span><b>{selectedPromotion?.label||'Aucune'}</b></div><div className="v7-recap-total"><span>Tarif total de base</span><strong>{choice?money(total):'—'}</strong><small>Hors promotions · prix de base qui sera bloqué</small></div>{choice?<form onSubmit={request}><h4 className="nat-booking-step-title">Étape 4 · Voyageurs et confirmation</h4><div className="nat-booking-guests"><h4>Voyageurs par chambre</h4><p className="muted">Renseignez au minimum le voyageur principal de chaque chambre. Renseignez le voyageur principal de chaque chambre.</p>{normalizedGuests.map((g,i)=><div className="nat-guest-room" key={i}><strong>Chambre {i+1}</strong><div className="nat-guest-fields"><label>Prénom<input required minLength={2} maxLength={70} value={g.first_name} onChange={e=>setGuestField(i,"first_name",e.target.value)} placeholder="Prénom du voyageur"/></label><label>Nom<input required minLength={2} maxLength={70} value={g.last_name} onChange={e=>setGuestField(i,"last_name",e.target.value)} placeholder="Nom du voyageur"/></label></div></div>)}{children>0&&<div className="nat-guest-room"><strong>Âges des enfants</strong><div className="nat-guest-fields">{Array.from({length:children},(_,i)=><label key={i}>Enfant {i+1}<select required value={childAges[i]??""} onChange={e=>setChildAges(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Sélectionner un âge</option>{Array.from({length:18},(_,age)=><option key={age} value={age}>{age} ans</option>)}</select></label>)}</div></div>}</div><label>Email du passager<input type="email" required value={guestEmail} onChange={e=>setGuestEmail(e.target.value)} placeholder="client@exemple.fr"/></label><label>Téléphone du passager<input required minLength={5} value={guestPhone} onChange={e=>setGuestPhone(e.target.value)} placeholder="+33…"/></label><label>Nationalité / résidence<input required minLength={2} value={nationality} onChange={e=>setNationality(e.target.value)} placeholder="France"/></label><label>Demandes spéciales<textarea rows={2} value={specialRequests} onChange={e=>setSpecialRequests(e.target.value)} placeholder="Arrivée tardive, préférences…"/></label><label className="switchline"><input type="checkbox" required checked={acceptTerms} onChange={e=>setAcceptTerms(e.target.checked)}/>Je confirme les coordonnées et accepte que la demande soit soumise aux conditions du fournisseur.</label><button className="primary" disabled={busy||!choice||!acceptTerms||verifiedDates!==`${checkin}|${checkout}`}>{busy?'Validation…':'Envoyer la demande'} <ArrowRight size={16}/></button></form>:<div className="alert info">Sélectionnez une chambre, une pension et un tarif pour poursuivre.</div>}<div className="v7-hold-note"><Wallet size={17}/><span>Le montant est bloqué avant vérification. Si l'inventaire couvre chaque nuit, la réservation est automatiquement confirmée et débitée. Sinon, le dossier attend le partenaire ou l'administration.</span></div></div></aside></div>
  </>}
  </>}
 </div>
}

function HotelDetailsV12({hotelId}){
 const [info,setInfo]=useState(null);
 useEffect(()=>{let mounted=true;supabase.from('hotels').select('address,highlights').eq('id',hotelId).maybeSingle().then(({data,error})=>{if(mounted&&!error)setInfo(data)});return()=>{mounted=false}},[hotelId]);
 if(!info)return null;return <section className="nat-hotel-highlights">{info.address&&<p><MapPin size={16}/> {info.address}</p>}{info.highlights?.length>0&&<><strong>Points forts</strong><div className="nat-feature-list">{info.highlights.map(h=><span className="nat-feature-chip" key={h}><CheckCircle2 size={15}/>{h}</span>)}</div></>}</section>;
}
