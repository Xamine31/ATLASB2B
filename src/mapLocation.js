// Ne conserve qu'une URL d'intégration Google Maps, jamais le HTML fourni.
// Compatible avec le code <iframe> de « Partager > Intégrer une carte ».
export const MAP_EMBED_PREFIX='https://www.google.com/maps/embed?pb=';
export const MAP_MAX_LENGTH=4096;
export function normalizeHotelMap(value){
 const raw=String(value??'').trim();
 if(!raw)return null;
 if(raw.length>16000)throw Error('Code de carte Google Maps trop long.');
 let candidate=raw;
 if(raw.startsWith('<')){
  const match=raw.match(/^<iframe\b[^>]*\s+src\s*=\s*(?:"([^"]+)"|'([^']+)')[^>]*>\s*<\/iframe\s*>$/i);
  if(!match)throw Error('Copiez le code HTML de « Intégrer une carte » depuis Google Maps.');
  candidate=(match[1]||match[2]).replace(/&amp;/gi,'&');
 }
 let url;
 try{url=new URL(candidate)}catch{throw Error('Lien de carte Google Maps invalide.');}
 if(url.origin!=='https://www.google.com'||url.username||url.password||url.pathname!=='/maps/embed'||url.hash||[...url.searchParams.keys()].length!==1||!url.searchParams.has('pb'))throw Error('Utilisez « Partager > Intégrer une carte > Copier le contenu HTML » dans Google Maps.');
 const pb=url.searchParams.get('pb');
 if(!pb||pb.length<2||!pb.startsWith('!')||/[\u0000-\u001f\u007f]/.test(pb))throw Error('Code de carte Google Maps invalide.');
 const safe=MAP_EMBED_PREFIX+encodeURIComponent(pb);
 if(safe.length>MAP_MAX_LENGTH)throw Error('Code de carte Google Maps trop long.');
 return safe;
}
export function safeHotelMap(value){try{return normalizeHotelMap(value)}catch{return null}}
export function hotelMapSearch(address,city,country){
 const cityQuery=[city,country].map(x=>String(x??'').trim()).filter(Boolean).join(', ');
 const exact=[address,city,country].map(x=>String(x??'').trim()).filter(Boolean).join(', ');
 const link=q=>q?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q):null;
 return {query:exact||cityQuery,primary:link(exact||cityQuery),city:address?.trim()&&cityQuery?link(cityQuery):null};
}
