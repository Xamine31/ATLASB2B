import {Travelers} from './V13Extras';
import {HotelMap} from './HotelMap';
import {allocateGuests} from './v13';
import SmartInput from './SmartInput';
import {countryOptions,cityOptions,normalizeText} from './geoData';
import {roomChoices,eligibleOffer,loadPublishedRoomCatalogue,loadOfferFilters} from './searchFilters';
import {STANDARD_AMENITIES} from './hotelAmenities';
import React,{useEffect,useMemo,useState} from 'react';
import ImageCarousel from './ImageCarousel';
import {ArrowLeft,ArrowRight,CalendarDays,CheckCircle2,ChevronRight,Hotel,MapPin,Search,ShieldCheck,SlidersHorizontal,Sparkles,Star,Building2,Users,Wallet} from 'lucide-react';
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
 const [starFilter,setStarFilter]=useState(''),[propertyFilter,setPropertyFilter]=useState(''),[propertyMap,setPropertyMap]=useState({}),[hotelAmenities,setHotelAmenities]=useState({}),[amenityFilter,setAmenityFilter]=useState([]),[fareType,setFareType]=useState('refundable'),[roomFilter,setRoomFilter]=useState(''),[boardFilter,setBoardFilter]=useState(''),[filterOptions,setFilterOptions]=useState({});
 const [roomType,setRoomType]=useState(''),[chosenBoard,setChosenBoard]=useState(''),[selectedPromo,setSelectedPromo]=useState('');
 const [gallery,setGallery]=useState([]),[roomInfo,setRoomInfo]=useState([]),[resultPhotos,setResultPhotos]=useState({});
 const [roomDetail,setRoomDetail]=useState('');
 const [filtersExpanded,setFiltersExpanded]=useState(false);
 const [stayEditing,setStayEditing]=useState(false),[stayDraft,setStayDraft]=useState({checkin:'',checkout:''});
 const [creditStatus,setCreditStatus]=useState(null);
 const [hotelDetails,setHotelDetails]=useState(null);
 const [hotelPolicy,setHotelPolicy]=useState({refundable_cancel_hours_v12_3:48,checkin_start_time:'14:00',checkin_end_time:'23:59',checkout_start_time:'07:00',checkout_end_time:'12:00',time_zone:'UTC'});
 const [lightbox,setLightbox]=useState('');
 const [catalogue,setCatalogue]=useState([]);
 const [roomCatalogue,setRoomCatalogue]=useState([]),[roomCatalogueStatus,setRoomCatalogueStatus]=useState('loading'),[roomCatalogueRetry,setRoomCatalogueRetry]=useState(0);
 const [offerStatus,setOfferStatus]=useState({key:'',pending:false,failed:[]}),[offerRetry,setOfferRetry]=useState(0);
 const [resultGuests,setResultGuests]=useState({rooms:1,adults:2,children:0});
 useEffect(()=>{let active=true;setRoomCatalogueStatus('loading');loadPublishedRoomCatalogue(supabase)
  .then(rows=>{if(active){setRoomCatalogue(rows);setRoomCatalogueStatus('ready')}})
  .catch(()=>{if(active)setRoomCatalogueStatus('error')});return()=>{active=false}},[roomCatalogueRetry]);

 useEffect(()=>{let active=true;(async()=>{try{const data=[];for(let start=0;start<10000;start+=500){const part=await unpack(supabase.from('hotels').select('name,city,country').eq('status','published').order('id').range(start,start+499));data.push(...part);if(part.length<500)break;}if(active)setCatalogue(data)}catch{/* Suggestions locales restent disponibles. */}})();return()=>{active=false}},[]);
 const destinationOptions=useMemo(()=>[...catalogue.flatMap(h=>[h.name,h.city,h.country]),...results.flatMap(h=>[h.hotel_name,h.city,h.country]),...countryOptions('fr'),...cityOptions('')],[catalogue,results]);
 const [bookingStep,setBookingStep]=useState(1);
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
   const [opts,pr,images,details]=await Promise.all([unpack(supabase.rpc('hotel_options_v11',{p_hotel:rawId,p_checkin:ci,p_checkout:co})),unpack(supabase.from('hotel_promotions').select('code,label,kind,description,discount_percent,mode_v13,hotel_promotion_periods(date_start,date_end,discount_percent)').eq('hotel_id',rawId).eq('is_public',true)),unpack(supabase.from('hotel_gallery_v10_4').select('id,room_id,photo_url').eq('hotel_id',rawId)),unpack(supabase.from('room_types').select('id,name,display_name,description,capacity,photo_url').eq('hotel_id',rawId).eq('is_public',true))]);
   if(!active)return;
   const meta=await unpack(supabase.from('hotels').select('id,property_type,highlights').in('id',rs.map(x=>x.hotel_id)));
   if(!active)return;
   setPropertyMap(Object.fromEntries(meta.map(x=>[x.id,x.property_type])));setHotelAmenities(Object.fromEntries(meta.map(x=>[x.id,Array.isArray(x.highlights)?x.highlights:[]])));
   setResultGuests({rooms:Number(params.get('rooms')||1),adults:Number(params.get('adults')||2),children:Number(params.get('children')||0)});setCheckin(ci);setCheckout(co);setQuery(params.get('city')||'');setRooms(Number(params.get('rooms')||1));setAdults(Number(params.get('adults')||2));setChildren(Math.min(3,Number(params.get('children')||0)));setChildAges(params.get('ages')?params.get('ages').split(','):[]);setResults(rs.map(h=>normalizedHotelCard(h)));setOptions(opts);setPromos(pr);setGallery(images);setRoomInfo(details);setRoomType('');setChosenBoard('');setSelectedPromo('');setFareType('refundable');setVerifiedDates(`${ci}|${co}`);setSelected(normalizedHotelCard(hotel));setSearched(true);
  }catch(ex){if(active)fail(ex)}})();
  return()=>{active=false};
 },[route]);
 const [busy,setBusy]=useState(false),[searched,setSearched]=useState(false),[verifiedDates,setVerifiedDates]=useState(null),[term,setTerm]=useState('');
 const nights=dayDiff(checkin,checkout);
 const available=options.filter(o=>(o.capacity||2)*rooms>=adults+children);
 const roomTypes=useMemo(()=>[...new Map(available.map(o=>[o.room_name,o])).values()],[available]);
 const activeRoom=roomTypes.some(o=>o.room_name===roomType)?roomType:'';
 const boards=available.filter(o=>o.room_name===activeRoom&&o.fare_type===fareType);
 const choice=boards.find(o=>o.board===chosenBoard&&o.room_name===activeRoom&&o.fare_type===fareType)||null;
 const ages=Array.from({length:children},(_,i)=>childAges[i]??'');
 const allocation=allocateGuests(rooms,adults,ages,choice?.capacity||99);
 const context=allocation?{children_ages:ages.map(Number),room_guests:allocation,selected_promo:selectedPromo}:null;
 const quoteArgs=choice&&selected&&context?{p_hotel:selected.hotel_id,p_room:choice.room_name,p_board:choice.board,p_checkin:checkin,p_checkout:checkout,p_room_count:rooms,p_adults:adults,p_children:children,p_fare_type:fareType,p_context:context}:null;
 const quoteKey=JSON.stringify(quoteArgs);
 const [quoteState,setQuoteState]=useState(null),[quoteRetry,setQuoteRetry]=useState(0);
 useEffect(()=>{let alive=true;if(!quoteArgs)return;setQuoteState(null);supabase.rpc('quote_booking_v13',quoteArgs).then(({data,error})=>{if(alive)setQuoteState({key:quoteKey,data,error})});return()=>{alive=false}},[quoteKey,quoteRetry]);
 const quote=quoteState?.key===quoteKey?quoteState.data:null;
 const quoteError=quoteState?.key===quoteKey?quoteState.error:null;
 const selectionTotal=quote?Number(quote.total_eur):null;
 useEffect(()=>{if(!selected?.hotel_id)return;let alive=true;supabase.from('hotels').select('refundable_cancel_hours_v12_3,checkin_start_time,checkin_end_time,checkout_start_time,checkout_end_time,time_zone').eq('id',selected.hotel_id).single().then(({data,error})=>{if(alive&&!error&&data)setHotelPolicy(data)});return()=>{alive=false}},[selected?.hotel_id]);
 useEffect(()=>{if(!selected?.hotel_id)return;let alive=true;const id=selected.hotel_id;setHotelDetails(null);(async()=>{
  let result=await supabase.from('hotels').select('address,highlights,city,country,google_maps_embed_v13_1').eq('id',id).maybeSingle();
  // Maintient la recherche de localisation même si la migration n'a pas encore été appliquée.
  if(result.error)result=await supabase.from('hotels').select('address,highlights,city,country').eq('id',id).maybeSingle();
  if(alive&&!result.error&&result.data)setHotelDetails({id,...result.data});
 })();return()=>{alive=false}},[selected?.hotel_id]);
 const hotelInfo=hotelDetails?.id===selected?.hotel_id?hotelDetails:null;
 const cancellationText=`Annulation sans frais jusqu’à ${hotelPolicy.refundable_cancel_hours_v12_3??48} h avant le début du check-in (${String(hotelPolicy.checkin_start_time||'14:00').slice(0,5)}, heure locale : ${hotelPolicy.time_zone||'UTC'}). Après ce délai, les frais applicables peuvent atteindre 100 % du séjour.`;
 useEffect(()=>{if(!selected)return;let alive=true;supabase.rpc('agency_credit_status_v12_2').then(({data,error})=>{if(alive&&!error)setCreditStatus(Array.isArray(data)?data[0]:data)});return()=>{alive=false}},[selected?.hotel_id]);
 const activePromos=promos.filter(p=>{
  if(!['manual','review'].includes(p.mode_v13))return false;
  if(p.kind==='child'&&children===0)return false;
  const periods=p.hotel_promotion_periods||[];
  return !periods.length||periods.some(period=>period.date_start<=checkin&&period.date_end>=checkout);
 });
 const selectedPromotion=activePromos.find(p=>p.code===selectedPromo);
 
 const total=selectionTotal??0;
 const creditCanBook=creditStatus?.remaining_capacity_eur==null||selectionTotal==null||Number(creditStatus.remaining_capacity_eur)+0.005>=selectionTotal;
 const normalizedGuests=Array.from({length:Math.max(1,rooms)},(_,i)=>({first_name:(guestEntries[i]?.first_name||'').trim(),last_name:(guestEntries[i]?.last_name||'').trim()}));
 const setGuestField=(index,field,value)=>setGuestEntries(old=>{const arr=[...old];while(arr.length<=index)arr.push({first_name:'',last_name:''});arr[index]={...arr[index],[field]:value};return arr});
 const searchHotels=async(e)=>{
  e?.preventDefault?.();
  if(!allocateGuests(rooms,adults,Array.from({length:children},(_,i)=>childAges[i]??''))){fail(Error('Indiquez les âges des enfants et au moins un adulte par chambre.'));return}
  if(nights<1||nights>30){fail(Error('Sélectionne un séjour de 1 à 30 nuits.'));return}
  setBusy(true);setSelected(null);setChosen('');setRoomType('');setChosenBoard('');setSelectedPromo('');setOptions([]);setPromos([]);
  try{const data=await unpack(supabase.rpc('hotel_search_v11',{p_checkin:checkin,p_checkout:checkout,p_city:query,p_rooms:rooms,p_adults:adults,p_children:children}));if(data.length){const ids=data.map(h=>h.hotel_id);const meta=await unpack(supabase.from('hotels').select('id,property_type,highlights').in('id',ids));setPropertyMap(Object.fromEntries(meta.map(x=>[x.id,x.property_type])));setHotelAmenities(Object.fromEntries(meta.map(x=>[x.id,Array.isArray(x.highlights)?x.highlights:[]])))}else{setPropertyMap({});setHotelAmenities({})}setResults(data.map(h=>normalizedHotelCard(h)));setFilterOptions({});setOfferStatus({key:'',pending:true,failed:[]});setResultGuests({rooms,adults,children});setSearched(true);setVerifiedDates(`${checkin}|${checkout}`);setTerm(query)}
  catch(ex){setResults([]);fail(ex)}finally{setBusy(false)}
 };
 const openHotel=async(h)=>{
  setBusy(true);
  try{
   const [opts,pr,images,details]=await Promise.all([
    unpack(supabase.rpc('hotel_options_v11',{p_hotel:h.hotel_id,p_checkin:checkin,p_checkout:checkout})),
    unpack(supabase.from('hotel_promotions').select('code,label,kind,description,discount_percent,mode_v13,hotel_promotion_periods(date_start,date_end,discount_percent)').eq('hotel_id',h.hotel_id).eq('is_public',true)),
    unpack(supabase.from('hotel_gallery_v10_4').select('id,room_id,photo_url').eq('hotel_id',h.hotel_id)),
    unpack(supabase.from('room_types').select('id,name,display_name,description,capacity,photo_url').eq('hotel_id',h.hotel_id).eq('is_public',true))
   ]);
   setOptions(opts);setPromos(pr);setGallery(images);setRoomInfo(details);setBookingStep(1);setRoomDetail('');setChosen('');setRoomType('');setChosenBoard('');setSelectedPromo('');setFareType('refundable');setSelected(h);navigate(`/search/hotel/${h.hotel_id}?${new URLSearchParams({checkin,checkout,city:query,rooms:String(rooms),adults:String(adults),children:String(children),ages:childAges.slice(0,children).join(',')})}`);window.scrollTo({top:0,behavior:'smooth'});
  }catch(ex){fail(ex)}finally{setBusy(false)}
 };
 const applyStayDates=async(e)=>{e.preventDefault();if(!selected)return;
  const ci=stayDraft.checkin,co=stayDraft.checkout,days=dayDiff(ci,co);
  if(!ci||!co||ci<nextDate(0)||days<1||days>30){fail(Error('Sélectionnez un séjour valide entre 1 et 30 nuits.'));return}
  setBusy(true);try{
   const fresh=await unpack(supabase.rpc('hotel_options_v11',{p_hotel:selected.hotel_id,p_checkin:ci,p_checkout:co}));
   const hotelPrices=await unpack(supabase.rpc('hotel_search_v11',{p_checkin:ci,p_checkout:co,p_city:'',p_rooms:rooms,p_adults:adults,p_children:children}));
   setCheckin(ci);setCheckout(co);setOptions(fresh);setVerifiedDates(`${ci}|${co}`);setRoomType('');setChosenBoard('');setFareType('refundable');setSelectedPromo('');setBookingStep(1);setStayEditing(false);
   const freshHotel=hotelPrices.find(x=>x.hotel_id===selected.hotel_id);
   if(freshHotel)setSelected(normalizedHotelCard(freshHotel));
   navigate(`/search/hotel/${selected.hotel_id}?${new URLSearchParams({checkin:ci,checkout:co,city:query,rooms:String(rooms),adults:String(adults),children:String(children),ages:childAges.slice(0,children).join(',')})}`);
   notify('Dates mises à jour. Sélectionnez une nouvelle offre.');
  }catch(ex){fail(ex)}finally{setBusy(false)}
 };
 const hotelQuery=()=>new URLSearchParams({checkin,checkout,city:query,rooms:String(rooms),adults:String(adults),children:String(children),ages:childAges.slice(0,children).join(',')}).toString();
 const showRoom=(roomName)=>{setRoomDetail(roomName);navigate(`/search/hotel/${selected.hotel_id}/room/${encodeURIComponent(roomName)}?${hotelQuery()}`);window.scrollTo({top:0,behavior:'smooth'});};
 const closeRoom=()=>{setRoomDetail('');navigate(`/search/hotel/${selected.hotel_id}?${hotelQuery()}`);};
 const selectedRoomInfo=roomInfo.find(r=>r.name===roomDetail);
 const roomImages=roomDetail?[...(selectedRoomInfo?.photo_url?[selectedRoomInfo.photo_url]:[]),...gallery.filter(g=>g.room_id===selectedRoomInfo?.id).map(g=>g.photo_url)]:[];
 const hotelImages=[...(selected?.cover_url?[selected.cover_url]:[]),...gallery.filter(g=>!g.room_id).map(g=>g.photo_url)];
 const request=async(e)=>{
  e.preventDefault();if(!choice||!selected||!quote||!context)return;
  if(adults<rooms||normalizedGuests.some(x=>x.first_name.length<2||x.last_name.length<2)||childAges.length<children||childAges.slice(0,children).some(x=>x===''||x===undefined||Number(x)<0)||!guestEmail.includes('@')||guestPhone.trim().length<5||nationality.trim().length<2||!acceptTerms){fail(Error('Complète les coordonnées voyageurs et accepte les conditions avant de poursuivre.'));return}
  if(!creditCanBook){fail(Error('Limite de crédit atteinte : demandez un rechargement dans Mon portefeuille.'));return}setBusy(true);
  try{
   const bookingId=await unpack(supabase.rpc('submit_booking_v13',{p_hotel:selected.hotel_id,p_room:choice.room_name,p_board:choice.board,p_checkin:checkin,p_checkout:checkout,p_guest:normalizedGuests[0].first_name+' '+normalizedGuests[0].last_name,p_room_count:rooms,p_adults:adults,p_children:children,p_fare_type:fareType,p_email:guestEmail.trim(),p_phone:guestPhone.trim(),p_nationality:nationality.trim(),p_special:specialRequests.trim(),p_context:context,p_expected_total:quote.total_eur,p_terms_version:quote.terms_version,p_guests:normalizedGuests.map((g,i)=>({first_name:g.first_name,last_name:g.last_name,room_number:i+1,adults:allocation[i].adults,children_ages:allocation[i].children_ages}))}));
   notify('Réservation transmise. Consultez Mes réservations pour connaître son statut réel et son éventuel voucher.');
   setSelected(null);setRoomType('');setChosenBoard('');setSelectedPromo('');navigate('/bookings');setResults([]);setSearched(false);setGuest('');setGuestEntries([{first_name:'',last_name:''}]);setChildAges([]);setGuestEmail('');setGuestPhone('');setNationality('');setSpecialRequests('');setAcceptTerms(false);
  }catch(ex){setAcceptTerms(false);setQuoteRetry(n=>n+1);fail(ex)}finally{setBusy(false)}
 };
 const changeDates=async(e)=>{e.preventDefault();await searchHotels()};
 const offerKey=verifiedDates&&results.length?verifiedDates+'|'+results.map(h=>h.hotel_id).join(','):'';
 const offerPending=Boolean(offerKey&&searched&&(offerStatus.key!==offerKey||offerStatus.pending));
 useEffect(()=>{
  if(!searched||selected||!offerKey)return;
  let active=true;const [ci,co]=verifiedDates.split('|');
  setOfferStatus({key:offerKey,pending:true,failed:[]});setFilterOptions({});
  loadOfferFilters(supabase,results,ci,co,{isActive:()=>active}).then(({offers,failed})=>{
   if(active){setFilterOptions(offers);setOfferStatus({key:offerKey,pending:false,failed})}
  });
  return()=>{active=false};
 },[searched,results,verifiedDates,selected,offerRetry]);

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
 const matchingOffers=h=>(filterOptions[h.hotel_id]||[]).filter(o=>eligibleOffer(o,{...resultGuests,roomFilter,boardFilter}));
 const resultIds=new Set(results.map(h=>h.hotel_id));
 const confirmedOffers=offerPending?[]:Object.values(filterOptions).flat().filter(o=>eligibleOffer(o,resultGuests));
 const availableRooms=roomChoices(
  searched&&results.length&&!offerPending&&!offerStatus.failed.length?confirmedOffers:roomCatalogue.filter(r=>!searched||!results.length||resultIds.has(r.hotel_id)),
  roomFilter,
  [...confirmedOffers,...roomCatalogue.filter(r=>roomFilter&&normalizeText(r.name)===roomFilter)]
 );
 const checkingRoomFilters=Boolean((roomFilter||boardFilter)&&offerPending);
 const failedRoomFilters=Boolean((roomFilter||boardFilter)&&!offerPending&&offerStatus.failed.length);

 const visiblePrice=h=>{
  if(!roomFilter&&!boardFilter)return h.from_price;
  const prices=matchingOffers(h).map(o=>Number(o.total_price)*resultGuests.rooms).filter(Number.isFinite);
  return prices.length?Math.min(...prices):null;
 };
 const amenitiesAvailable=[...new Map(Object.values(hotelAmenities).flat().filter(Boolean).map(a=>[String(a).trim().toLocaleLowerCase('fr'),String(a).trim()])).values()].sort((a,b)=>{const ia=STANDARD_AMENITIES.indexOf(a),ib=STANDARD_AMENITIES.indexOf(b);return (ia<0?999:ia)-(ib<0?999:ib)||a.localeCompare(b,'fr')});
 const filteredResults=results.filter(h=>amenityFilter.every(a=>(hotelAmenities[h.hotel_id]||[]).some(hh=>String(hh).trim().toLocaleLowerCase('fr')===a.toLocaleLowerCase('fr')))&&(!roomFilter&&!boardFilter||(!offerPending&&matchingOffers(h).length>0))&&(!starFilter||Number(h.stars)===Number(starFilter))&&(!propertyFilter||propertyMap[h.hotel_id]===propertyFilter));
 return <div className={'nbx-journey '+(selected?'nbx-detail-view':'nbx-list-view')}>
  {lightbox&&<div className="nat-lightbox" role="dialog" aria-modal="true" aria-label="Photo agrandie" onClick={()=>setLightbox('')}><button className="nat-lightbox-close" type="button" onClick={()=>setLightbox('')}>Fermer ×</button><img src={lightbox} alt="Vue de l'établissement" onClick={e=>e.stopPropagation()}/></div>}
  {!selected&&<section className="nbx-hero">
    <div className="nbx-hero-content"><span className="nbx-eyebrow">NATSTAY · COLLECTION HÔTELIÈRE</span><h1>Des destinations à découvrir.<br/><em>Des séjours à créer.</em></h1><p>Explorez notre sélection d'établissements et composez le séjour idéal pour vos clients.</p></div>
  </section>}
  {!selected&&<div className="nbx-unified-search" aria-label="Recherche et filtres d’hôtels">
    <form className="nbx-searchbox" onSubmit={changeDates}>
    <label className="nbx-destination"><span><MapPin size={16}/> Destination ou hôtel</span><SmartInput options={destinationOptions} aria-label="Ville, pays ou nom d'hôtel" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ville, pays ou nom d'hôtel"/></label>
    <label className="nbx-search-arrival"><span><CalendarDays size={16}/> Arrivée</span><input type="date" min={nextDate(0)} required value={checkin} onChange={e=>setCheckin(e.target.value)}/></label>
    <label className="nbx-search-departure"><span><CalendarDays size={16}/> Départ</span><input type="date" min={checkin} required value={checkout} onChange={e=>setCheckout(e.target.value)}/></label>
    <label className="nbx-search-rooms"><span><Users size={16}/> Chambres</span><select value={rooms} onChange={e=>{const n=Number(e.target.value);setRooms(n);setAdults(a=>Math.max(a,n))}}>{[1,2,3,4,5].map(n=><option value={n} key={n}>{n}</option>)}</select></label>
    <Travelers {...{adults,setAdults,children,setChildren,childAges,setChildAges,rooms}}/><label className="nbx-search-category"><span><Star size={16}/> Catégorie</span><select value={starFilter} onChange={e=>setStarFilter(e.target.value)}><option value="">Toutes les catégories</option>{[5,4,3,2,1].map(n=><option value={n} key={n}>{n} étoiles</option>)}</select></label>
    <label className="nbx-search-property"><span><Building2 size={16}/> Type d'établissement</span><select value={propertyFilter} onChange={e=>setPropertyFilter(e.target.value)}><option value="">Tous les types</option><option value="hotel">Hôtel</option><option value="aparthotel">Appart'hôtel</option><option value="apartment">Appartement</option></select></label>
    <button className="nbx-search-button" disabled={busy}><Search size={20}/>{busy?'Recherche en cours…':'Rechercher'}</button>
  </form>
    <aside className={`nbx-filters ${filtersExpanded?'is-expanded':'is-collapsed'}`}><div className="nbx-filter-heading"><button type="button" className="natstay-filter-trigger" aria-expanded={filtersExpanded} aria-controls="natstay-advanced-filters" onClick={()=>setFiltersExpanded(v=>!v)}><SlidersHorizontal size={19}/><strong>Affiner la recherche</strong><span>{amenityFilter.length?` · ${amenityFilter.length} équipement(s)`:""}</span><ChevronRight size={17} className={filtersExpanded?"is-open":""}/></button></div><div id="natstay-advanced-filters" className="natstay-advanced-filters" hidden={!filtersExpanded}>
       <label>Catégorie de chambre<select value={roomFilter} onChange={e=>setRoomFilter(e.target.value)}><option value="">Toutes les chambres</option>{availableRooms.map(room=><option key={room.value} value={room.value}>{room.label}</option>)}</select>{roomCatalogueStatus==='error'&&!availableRooms.length&&<small>Impossible de charger le catalogue. <button type="button" className="nbx-room-retry" onClick={()=>setRoomCatalogueRetry(n=>n+1)}>Réessayer</button></small>}{roomCatalogueStatus==='loading'&&!availableRooms.length&&<small role="status">Chargement des chambres…</small>}{roomCatalogueStatus==='ready'&&!availableRooms.length&&<small>Aucune catégorie publiée pour cette sélection.</small>}</label>
       <label>Pension<select value={boardFilter} onChange={e=>setBoardFilter(e.target.value)}><option value="">Toutes les pensions</option>{Object.entries(BOARD_NAMES).map(([v,label])=><option value={v} key={v}>{label}</option>)}</select></label>
       <div className="natstay-amenities"><strong>Points forts et équipements</strong><div className="natstay-amenity-grid">{amenitiesAvailable.length?amenitiesAvailable.map(a=><label key={a} className="natstay-amenity-choice"><input type="checkbox" checked={amenityFilter.includes(a)} onChange={e=>setAmenityFilter(old=>e.target.checked?[...old,a]:old.filter(x=>x!==a))}/><span>{a}</span></label>):<span className="muted">Recherchez des hôtels pour afficher les équipements disponibles.</span>}</div></div><button className="nbx-reset" type="button" onClick={()=>{setStarFilter('');setPropertyFilter('');setRoomFilter('');setBoardFilter('');setAmenityFilter([])}}>Effacer les filtres</button></div>
      </aside>
  </div>}
  {!selected?<>
    <section className="nbx-results-layout">
      <div className="nbx-results">
       <header className="nbx-section-header"><div><span className="nbx-eyebrow">VOTRE SÉLECTION</span><h2>{searched?'Les établissements pour votre séjour':'Découvrez votre prochain séjour'}</h2><p>{checkingRoomFilters?'Vérification des offres…':searched?`${nights} nuit${nights>1?'s':''} · Prix pour le séjour complet · ${filteredResults.length} établissement${filteredResults.length>1?'s':''}`:'Choisissez vos dates et votre destination pour consulter les offres.'}</p></div></header>
       {checkingRoomFilters&&<div className="alert info" role="status">Vérification des chambres et pensions disponibles…</div>}
       {failedRoomFilters&&<div className="alert info" role="status">Certaines offres n’ont pas pu être vérifiées. <button type="button" onClick={()=>setOfferRetry(n=>n+1)}>Réessayer</button></div>}
       {searched&&!checkingRoomFilters&&!failedRoomFilters&&!filteredResults.length&&<div className="nbx-empty"><Search size={34}/><h3>Aucun établissement trouvé</h3><p>Essayez une autre destination ou modifiez vos dates et filtres.</p></div>}
       {filteredResults.map(h=><article className="nbx-hotel-card" key={h.hotel_id}>
          <div className="nbx-hotel-photo">{(h.cover_url||resultPhotos[h.hotel_id]?.length)?<ImageCarousel images={[...(h.cover_url?[{url:h.cover_url}]:[]),...(resultPhotos[h.hotel_id]||[])]} alt={h.hotel_name} onOpen={setLightbox} showCount={false}/>:<div className="nbx-image-empty"><Hotel size={46}/><span>Photos à venir</span></div>}</div>
          <div className="nbx-hotel-info"><div className="nbx-stars" aria-label={`${h.stars||0} étoiles`}>{'★'.repeat(Math.min(5,Math.max(0,Number(h.stars)||0)))}</div><h3>{h.hotel_name}</h3><p className="nbx-location"><MapPin size={15}/>{[h.city,h.country].filter(Boolean).join(', ')}</p><p className="nbx-description">{h.description||'Découvrez les chambres et prestations proposées pour cet établissement.'}</p><div className="nbx-info-chips"><span><ShieldCheck size={15}/> Réservation professionnelle</span><span><CalendarDays size={15}/> {nights} nuit{nights>1?'s':''}</span></div></div>
          <div className="nbx-hotel-price"><small>À partir de</small><strong>{visiblePrice(h)==null?'Sur demande':money(visiblePrice(h))}</strong><span>Tarif du séjour</span><button type="button" onClick={()=>openHotel(h)} disabled={busy}>Voir l'hôtel <ArrowRight size={17}/></button></div>
        </article>)}
      </div>
    </section>
  </>:<>
    <button className="nbx-back" type="button" onClick={()=>{setSelected(null);setRoomDetail('');setBookingStep(1);navigate('/search')}}><ArrowLeft size={18}/> Retour aux résultats</button>
    <section className="nbx-hotel-head"><div><span className="nbx-eyebrow">VOTRE ÉTABLISSEMENT</span><h1>{selected.hotel_name}</h1><div className="nbx-stars">{'★'.repeat(Math.min(5,Math.max(0,Number(selected.stars)||0)))}</div><p><MapPin size={16}/>{[selected.city,selected.country].filter(Boolean).join(', ')}</p></div><div className="nbx-head-price"><small>Votre séjour à partir de</small><strong>{selected.from_price==null?'Sur demande':money(selected.from_price)}</strong></div></section>
    <section className="nbx-gallery-grid" aria-label="Photos de l'établissement">
      <div className="nbx-main-gallery"><ImageCarousel images={[...new Set(hotelImages)].map(url=>({url}))} alt={selected.hotel_name} onOpen={setLightbox} showCount={false} emptyMessage="Les photos de cet établissement seront bientôt disponibles."/></div>
      <div className="nbx-gallery-teasers">{hotelImages.slice(1,3).map((src,i)=><button key={src} className="nbx-photo-tile" type="button" onClick={()=>setLightbox(src)}><img src={src} alt={`Photo complémentaire ${i+1}`}/></button>)}{hotelImages.length<2&&<div className="nbx-photo-placeholder"><Sparkles size={30}/> Votre prochain séjour</div>}</div>
    </section>
    <section className="nbx-description-block"><div><h2>À propos de l'établissement</h2><p>{selected.description||'Explorez les catégories de chambres, les pensions et les conditions du séjour avant de réserver.'}</p><HotelDetailsV131 info={hotelInfo}/></div><div className="v131-hotel-side"><aside className="v131-stay-card"><span className="nbx-eyebrow">VOTRE SÉJOUR</span><div><CalendarDays size={17}/>{checkin} — {checkout}</div><button type="button" className="nbx-edit-stay" onClick={()=>{setStayDraft({checkin,checkout});setStayEditing(v=>!v)}}><CalendarDays size={16}/> Modifier les dates</button>{stayEditing&&<form className="nbx-edit-stay-form" onSubmit={applyStayDates}><label>Arrivée<input type="date" min={nextDate(0)} value={stayDraft.checkin} required onChange={e=>setStayDraft(v=>({...v,checkin:e.target.value}))}/></label><label>Départ<input type="date" min={stayDraft.checkin} value={stayDraft.checkout} required onChange={e=>setStayDraft(v=>({...v,checkout:e.target.value}))}/></label><button type="submit" disabled={busy} className="primary">Actualiser les tarifs</button></form>}<div><Users size={17}/>{rooms} chambre{rooms>1?'s':''} · {adults} adulte{adults>1?'s':''} · {children} enfant{children>1?'s':''}</div></aside><HotelMap address={hotelInfo?.address} city={hotelInfo?.city||selected.city} country={hotelInfo?.country||selected.country} embedUrl={hotelInfo?.google_maps_embed_v13_1}/></div></section>
    {verifiedDates!==`${checkin}|${checkout}`&&<div className="alert info">Vos critères ont changé : relancez la recherche pour actualiser les offres.</div>}
    {roomDetail?<section className="nbx-room-detail"><button type="button" className="nbx-back" onClick={closeRoom}><ArrowLeft size={17}/> Toutes les chambres</button><h2>{selectedRoomInfo?.display_name||roomDetail}</h2><p>{selectedRoomInfo?.description||'Découvrez les équipements de cette catégorie de chambre.'}</p><ImageCarousel images={[...new Set(roomImages)].map(url=>({url}))} alt={selectedRoomInfo?.display_name||roomDetail} onOpen={setLightbox} showCount={false}/><p>Capacité : {selectedRoomInfo?.capacity||2} voyageurs</p></section>:<>
    <section className="nbx-reservation-section"><div className="nbx-section-header"><span className="nbx-eyebrow">RÉSERVER VOTRE SÉJOUR</span><h2>Choisissez votre chambre et votre tarif</h2><p>Des options lisibles, des conditions claires et un récapitulatif avant confirmation.</p></div>
      <div className="nbx-booking-layout"><div className="nbx-booking-main">
        <nav className="nbx-stepper" aria-label="Étapes de réservation">{[[1,'Chambre et tarif'],[2,'Voyageurs'],[3,'Vérification']].map(([n,label])=><span className={bookingStep===n?'current':bookingStep>n?'completed':''} key={n}><b>{bookingStep>n?'✓':n}</b>{label}</span>)}</nav>
        {bookingStep===1&&<div className="nbx-booking-pane">
          <h3>1. Choisissez votre chambre</h3><p>Sélectionnez une catégorie, puis une pension et une condition tarifaire.</p>
          <div className="nbx-room-options">{roomTypes.map(o=>{const ri=roomInfo.find(r=>r.name===o.room_name);const image=o.room_photo||ri?.photo_url||gallery.find(g=>g.room_id===ri?.id)?.photo_url;return <div key={o.room_name} className={`nbx-room-card ${activeRoom===o.room_name?'selected':''}`}><div className="nbx-room-preview">{image?<img src={image} alt={o.room_label||o.room_name}/>:<Hotel size={32}/>}</div><div className="nbx-room-details"><h4>{o.room_label||o.room_name}</h4><p><Users size={14}/> Jusqu'à {o.capacity||2} voyageur{(o.capacity||2)>1?'s':''}</p><p>{ri?.description||'Photos et détails disponibles dans la fiche de la chambre.'}</p><button className="nbx-text-link" type="button" onClick={()=>showRoom(o.room_name)}>Voir les détails et photos <ChevronRight size={16}/></button></div><button type="button" className={activeRoom===o.room_name?'nbx-room-choice active':'nbx-room-choice'} onClick={()=>{setRoomType(o.room_name);setChosenBoard('');setSelectedPromo('')}}>{activeRoom===o.room_name?'Sélectionnée':'Choisir'}</button></div>})}{!roomTypes.length&&<div className="nbx-empty">Aucune chambre correspondant à votre recherche.</div>}</div>
          <Travelers {...{adults,setAdults,children,setChildren,childAges,setChildAges,rooms}}/>
          {activeRoom&&<div className="nbx-rates-block"><h3>2. Choisissez les conditions tarifaires</h3><div className="nbx-rate-conditions"><button type="button" className={fareType==='refundable'?'active':''} onClick={()=>{setFareType('refundable');setChosenBoard('')}}>Remboursable</button><button type="button" className={fareType==='nonrefundable'?'active':''} onClick={()=>{setFareType('nonrefundable');setChosenBoard('')}}>Non remboursable</button></div><div className="nbx-board-list">{boards.map(o=><button type="button" key={`${o.room_name}-${o.board}-${o.fare_type}`} className={chosenBoard===o.board?'selected':''} onClick={()=>{setChosenBoard(o.board);setSelectedPromo('')}}><span><strong>{BOARD_NAMES[o.board]||o.board}</strong><small>{fareType==='refundable'?`Annulation sans frais jusqu’à ${hotelPolicy.refundable_cancel_hours_v12_3??48} h avant check-in`:'Non remboursable — frais selon contrat'}</small></span><strong>{money(Number(o.total_price)*rooms)}</strong><span className="nbx-select-dot">{chosenBoard===o.board?'✓':''}</span></button>)}{!boards.length&&<p>Aucune formule disponible pour ce type de tarif.</p>}</div></div>}
          {choice&&<p className="nbx-rate-cancel-note">{fareType==='refundable'?cancellationText:'Tarif non remboursable : aucun remboursement prévu en cas d’annulation, sauf obligation légale ou stipulation contractuelle contraire.'}</p>}{choice&&<div className="nbx-promo-panel"><label>Avantages éventuels<select value={selectedPromo} onChange={e=>setSelectedPromo(e.target.value)}><option value="">Aucun avantage supplémentaire</option>{activePromos.map(p=><option key={p.code} value={p.code}>{p.label}</option>)}</select></label>{quoteError&&<p role='alert'>{quoteError.message} <button type='button' onClick={()=>setQuoteRetry(n=>n+1)}>Réessayer</button></p>}{selectedPromo&&quote&&!quote.review_label&&quote.promotion_code!==selectedPromo&&<p>Offre sélectionnée non applicable ou moins avantageuse que la remise retenue.</p>}{quote?.promotion_label&&<p>Promotion appliquée : {quote.promotion_label} · −{money(Number(quote.base_eur)-Number(quote.total_eur))}</p>}{quote?.review_label&&<p>Demande à vérifier : {quote.review_label}. Prix bloqué sans cette remise.{quote.review_total_eur!=null&&' · Prix si validée : '+money(quote.review_total_eur)}</p>}{!quote&&!quoteError&&<p>Calcul du prix…</p>}</div>}
          {choice&&!creditCanBook&&<div className="alert info" role="alert">Votre limite de crédit est atteinte. Rendez-vous dans « Mon portefeuille » pour demander un rechargement, puis indiquez la référence de votre virement. Votre crédit sera actualisé après validation de l’administrateur.</div>}<button type="button" className="nbx-main-action" disabled={!creditCanBook||!choice||!quote||busy||verifiedDates!==`${checkin}|${checkout}`} onClick={()=>setBookingStep(2)}>Continuer avec cette offre <ArrowRight size={18}/></button>
        </div>}
        {bookingStep===2&&<div className="nbx-booking-pane"><h3>Informations des voyageurs</h3><p>Renseignez le voyageur principal de chaque chambre. Ces données figureront dans le dossier de réservation.</p><div className="nbx-guest-list">{normalizedGuests.map((g,i)=><div className="nbx-guest-row" key={i}><h4>Chambre {i+1}</h4>{allocation?.[i]&&<p>{allocation[i].adults} adulte(s) · {allocation[i].children_ages.length} enfant(s){allocation[i].children_ages.length?' — '+allocation[i].children_ages.join(', ')+' ans':''}</p>}<div className="nbx-two-fields"><label>Prénom<input required value={g.first_name} onChange={e=>setGuestField(i,'first_name',e.target.value)}/></label><label>Nom<input required value={g.last_name} onChange={e=>setGuestField(i,'last_name',e.target.value)}/></label></div></div>)}</div>{children>0&&<div className="nbx-two-fields">{Array.from({length:children},(_,i)=><label key={i}>Âge de l'enfant {i+1}<select value={childAges[i]??''} onChange={e=>setChildAges(old=>{const next=[...old];next[i]=e.target.value;return next})}><option value="">Choisir un âge</option>{Array.from({length:18},(_,a)=><option value={a} key={a}>{a} ans</option>)}</select></label>)}</div>}<div className="nbx-two-fields"><label>Email de contact<input type="email" value={guestEmail} onChange={e=>setGuestEmail(e.target.value)} placeholder="contact@agence.com"/></label><label>Téléphone<input type="tel" value={guestPhone} onChange={e=>setGuestPhone(e.target.value)} placeholder="+33…"/></label></div><label>Nationalité / résidence<SmartInput kind="nationality" value={nationality} onChange={e=>setNationality(e.target.value)}/></label><label>Demandes particulières<textarea rows={3} value={specialRequests} onChange={e=>setSpecialRequests(e.target.value)} placeholder="Arrivée tardive, préférence de chambre…"/></label><div className="nbx-step-actions"><button type="button" className="nbx-secondary-action" onClick={()=>setBookingStep(1)}><ArrowLeft size={16}/> Retour</button><button type="button" className="nbx-main-action" onClick={()=>{if(normalizedGuests.some(x=>x.first_name.trim().length<2||x.last_name.trim().length<2)||!guestEmail.includes('@')||guestPhone.trim().length<5||nationality.trim().length<2||childAges.slice(0,children).length<children||childAges.slice(0,children).some(x=>x===''||x===undefined)){fail(Error('Complétez les informations des voyageurs pour continuer.'));return}setBookingStep(3)}}>Vérifier la réservation <ArrowRight size={17}/></button></div></div>}
        {bookingStep===3&&<form className="nbx-booking-pane" onSubmit={request}><h3>Vérifiez votre réservation</h3><p>Relisez les conditions et le montant avant d'envoyer votre demande.</p><div className="nbx-final-grid"><span>Hôtel</span><strong>{selected.hotel_name}</strong><span>Dates</span><strong>{checkin} — {checkout}</strong><span>Chambre</span><strong>{choice?.room_label||choice?.room_name}</strong><span>Pension</span><strong>{BOARD_NAMES[choice?.board]||choice?.board}</strong><span>Conditions</span><strong>{fareType==='refundable'?'Remboursable':'Non remboursable'}</strong><span>Voyageurs</span><strong>{normalizedGuests.map(g=>`${g.first_name} ${g.last_name}`).join(' · ')}</strong><span>Total séjour</span><strong>{choice?(quote?money(total):'Calcul du prix…'):'Choisissez une offre'}</strong><span>Annulation</span><strong>{fareType==='refundable'?cancellationText:'Tarif non remboursable — conditions contractuelles applicables'}</strong></div><label className="nbx-consent"><input type="checkbox" checked={acceptTerms} onChange={e=>setAcceptTerms(e.target.checked)}/> Je confirme les informations et accepte les conditions de réservation applicables. <a href='#/sales-terms' target='_blank' rel='noopener noreferrer'>Conditions de vente</a></label><div className="nbx-step-actions"><button className="nbx-secondary-action" type="button" onClick={()=>setBookingStep(2)}><ArrowLeft size={16}/> Modifier</button><button className="nbx-main-action" disabled={!creditCanBook||!choice||!quote||!acceptTerms||busy||verifiedDates!==`${checkin}|${checkout}`} type="submit">{busy?'Envoi en cours…':'Confirmer ma demande'} <ArrowRight size={18}/></button></div><p className="nbx-disclaimer">Le statut de votre réservation et la confirmation de l'établissement seront affichés dans « Mes réservations ».</p></form>}
      </div>
      <aside className="nbx-booking-summary"><span className="nbx-eyebrow">RÉCAPITULATIF</span><h3>Votre séjour</h3><p><MapPin size={15}/>{selected.hotel_name}</p><div className="nbx-summary-line"><span>Arrivée</span><strong>{checkin}</strong></div><div className="nbx-summary-line"><span>Départ</span><strong>{checkout}</strong></div><div className="nbx-summary-line"><span>Durée</span><strong>{nights} nuit{nights>1?'s':''}</strong></div><div className="nbx-summary-line"><span>Chambres</span><strong>{rooms}</strong></div><div className="nbx-summary-line"><span>Voyageurs</span><strong>{adults+children}</strong></div>{choice&&<><div className="nbx-summary-line"><span>Catégorie</span><strong>{choice.room_label||choice.room_name}</strong></div><div className="nbx-summary-line"><span>Pension</span><strong>{BOARD_NAMES[choice.board]||choice.board}</strong></div></>}{choice&&<div className="nbx-price-update" role="status">{rooms} chambre{rooms>1?'s':''} · {nights} nuit{nights>1?'s':''} · {fareType==='refundable'?'Remboursable':'Non remboursable'}</div>}<div className="nbx-summary-total"><span>Total du séjour</span><strong aria-live="polite" key={`${choice?.room_name||''}-${chosenBoard}-${fareType}-${rooms}`}>{choice?(quote?money(total):'Calcul du prix…'):selected.from_price!=null?`À partir de ${money(Number(selected.from_price)*rooms)}`:'Tarif sur demande'}</strong><small>{choice?'Prix calculé pour toutes les chambres et les nuits':'Estimation minimale du séjour : choisissez une offre pour obtenir le prix exact.'}</small></div><div className="nbx-summary-help"><ShieldCheck size={20}/> Conditions et disponibilité vérifiées lors de la réservation.</div></aside>
      </div>
    </section>
    </>}
  </>}
 </div>;
}

function HotelDetailsV131({info}){
 if(!info)return null;
 return <section className="nat-hotel-highlights">{info.address&&<p><MapPin size={16}/> {info.address}</p>}{info.highlights?.length>0&&<><strong>Points forts</strong><div className="nat-feature-list">{info.highlights.map(h=><span className="nat-feature-chip" key={h}><CheckCircle2 size={15}/>{h}</span>)}</div></>}</section>;
}
