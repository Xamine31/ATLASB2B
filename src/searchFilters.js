import {normalizeText} from './geoData.js';

// Canonical room code is the same identifier as hotel_options_v11.
// Deduplicate case/accent variants without conflating different room codes.
export function roomChoices(rows,selected='',otherRows=[]){
 const map=new Map();
 for(const row of [...rows,...otherRows]){
  const code=String(row.room_name??row.name??'').trim();
  const key=normalizeText(code);if(!key)continue;
  const label=String(row.room_label??row.display_name??code).trim()||code;
  const existing=map.get(key);
  if(!existing||existing.label===existing.code&&label!==code)map.set(key,{value:key,code,label});
 }
 const key=normalizeText(selected);if(key&&!map.has(key))map.set(key,{value:key,code:selected,label:selected});
 const choices=[...map.values()],counts=new Map();
 for(const x of choices){const label=normalizeText(x.label);counts.set(label,(counts.get(label)||0)+1)}
 return choices.map(x=>counts.get(normalizeText(x.label))>1?{...x,label:x.label+' ('+x.code+')'}:x)
  .sort((a,b)=>a.label.localeCompare(b.label,'fr',{sensitivity:'base'})||a.code.localeCompare(b.code,'fr'));
}

export function eligibleOffer(offer,{rooms,adults,children,roomFilter='',boardFilter=''}){
 return (Number(offer.capacity)||2)*rooms>=adults+children
  &&(!roomFilter||normalizeText(offer.room_name)===normalizeText(roomFilter))
  &&(!boardFilter||offer.board===boardFilter);
}

export async function loadPublishedRoomCatalogue(supabase){
 const rows=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await supabase.from('room_types').select('hotel_id,name,display_name,hotels!inner(status)')
    .eq('is_public',true).eq('hotels.status','published').order('id').range(offset,offset+499);
  if(error)throw error;
  rows.push(...(data||[]));
  if(!data||data.length<500)return rows;
 }
}

// Bound concurrency and report failures separately from a genuine empty response.
export async function loadOfferFilters(supabase,results,checkin,checkout,{concurrency=6,isActive=()=>true}={}){
 const ids=[...new Set(results.map(h=>h.hotel_id).filter(Boolean))],offers={},failed=[];
 let next=0;
 async function worker(){
  while(isActive()&&next<ids.length){
   const hotelId=ids[next++];
   try{
    const {data,error}=await supabase.rpc('hotel_options_v11',{p_hotel:hotelId,p_checkin:checkin,p_checkout:checkout});
    if(error)throw error;
    if(isActive())offers[hotelId]=data||[];
   }catch{if(isActive())failed.push(hotelId)}
  }
 }
 await Promise.all(Array.from({length:Math.min(concurrency,ids.length)},worker));
 return {offers,failed};
}
