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
 if(!url.username&&!url.password&&url.protocol==='https:'&&url.port===''&&((url.hostname==='maps.app.goo.gl')||(url.hostname==='goo.gl'&&url.pathname.startsWith('/maps/'))||(url.hostname==='www.google.com'&&/^\/maps(?:\/|$)/.test(url.pathname)&&!url.pathname.startsWith('/maps/embed'))||url.hostname==='maps.google.com')){if(url.href.length>MAP_MAX_LENGTH)throw Error('Lien trop long');return url.href;}
 if(url.origin!=='https://www.google.com'||url.username||url.password||!url.pathname.startsWith('/maps/embed')||url.hash||[...url.searchParams.keys()].length!==1||!url.searchParams.has('pb'))throw Error('Utilisez « Partager > Intégrer une carte > Copier le contenu HTML » dans Google Maps.');
 const pb=url.searchParams.get('pb');
 if(!pb||pb.length<2||!pb.startsWith('!')||/[\u0000-\u001f\u007f]/.test(pb))throw Error('Code de carte Google Maps invalide.');
 const safe=MAP_EMBED_PREFIX+encodeURIComponent(pb);
 if(safe.length>MAP_MAX_LENGTH)throw Error('Code de carte Google Maps trop long.');
 return safe;
}
export function safeHotelMap(value){try{const normalized=normalizeHotelMap(value);return normalized?.startsWith(MAP_EMBED_PREFIX)?normalized:null}catch{return null}}
export function hotelMapSearch(address,city,country){
 const cityQuery=[city,country].map(x=>String(x??'').trim()).filter(Boolean).join(', ');
 const exact=[address,city,country].map(x=>String(x??'').trim()).filter(Boolean).join(', ');
 const link=q=>q?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q):null;
 return {query:exact||cityQuery,primary:link(exact||cityQuery),city:address?.trim()&&cityQuery?link(cityQuery):null};
}

export function safeHotelMapLink(value){try{return normalizeHotelMap(value)}catch{return null}}
export function locationEmbed(address,city,country,link){const q=hotelMapSearch(address,city,country).query;let target=q;try{const u=new URL(link);const pin=u.href.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);const coords=pin||u.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);if(coords)target=coords[1]+','+coords[2];else if(u.searchParams.get('query')||u.searchParams.get('q'))target=u.searchParams.get('query')||u.searchParams.get('q');else if(u.pathname.startsWith('/maps/place/'))target=decodeURIComponent(u.pathname.split('/')[3]).replace(/\+/g,' ')+', '+q;}catch{}return target?'https://maps.google.com/maps?q='+encodeURIComponent(target)+'&output=embed':null}
