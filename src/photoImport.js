export const MAX_PHOTOS=12, MAX_SOURCE=20*1024*1024, MAX_STORED=5*1024*1024;
export const PHOTO_TYPES=['image/jpeg','image/png','image/webp'];
export function validatePhoto(file){if(!PHOTO_TYPES.includes(file.type)||!file.size||file.size>MAX_SOURCE)throw Error('Photo JPEG, PNG ou WEBP, 20 Mo maximum avant compression.');return file}
export function validatePhotoUrl(raw){
 const url=new URL(raw.trim());if(url.protocol!=='https:'||url.username||url.password||url.port||!url.hostname.includes('.')||/^(?:\d|\[)|(?:\.local|\.localhost|\.internal|\.lan)$/i.test(url.hostname))throw Error('Utilisez un lien HTTPS direct vers une image publique.');return url.href;
}
export async function fetchPhoto(raw,fetcher=fetch){
 const url=validatePhotoUrl(raw);
 let response;try{response=await fetcher(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(20000)})}catch{throw Error('Accès à l’image bloqué ou lien indisponible. Téléchargez-la puis ajoutez-la depuis votre appareil.')}
 if(!response.ok)throw Error('Image distante indisponible.');
 const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 if(!PHOTO_TYPES.includes(type))throw Error('Le lien doit pointer directement vers une image JPEG, PNG ou WebP.');
 if(Number(response.headers.get('content-length'))>MAX_SOURCE)throw Error('Image distante trop volumineuse.');
 const reader=response.body?.getReader();if(!reader)throw Error('Téléchargement de l’image impossible.');
 const chunks=[];let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_SOURCE)throw Error('Image distante trop volumineuse.');chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
 const ext=type==='image/jpeg'?'jpg':type.split('/')[1];return validatePhoto(new File(chunks,'photo-url.'+ext,{type}));
}
export async function preparePhoto(file){
 validatePhoto(file);let image;
 try{if(typeof createImageBitmap==='function')image=await createImageBitmap(file);else{const url=URL.createObjectURL(file);try{image=new Image();image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}}}catch{throw Error('Image illisible ou corrompue.')}
 try{
  if(image.width*image.height>60000000)throw Error('Image trop grande en pixels.');
  const factor=Math.min(1,2048/Math.max(image.width,image.height));
  if(factor===1&&file.size<=MAX_STORED)return file;
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*factor));canvas.height=Math.max(1,Math.round(image.height*factor));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Compression indisponible.');ctx.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.86,.72,.56]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob&&PHOTO_TYPES.includes(blob.type)&&blob.size<=MAX_STORED){const ext=blob.type==='image/webp'?'webp':blob.type==='image/png'?'png':'jpg';return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.'+ext,{type:blob.type})}}
  throw Error('Impossible de compresser sous 5 Mo.');
 }finally{image.close?.()}
}
export async function uploadPhotoBatch({files,hotelId,roomId,profileId,supabase,onProgress=()=>{},onCreated=()=>{},prepare=preparePhoto}){
 const list=Array.from(files||[]);if(!list.length||list.length>MAX_PHOTOS)throw Error('Sélectionnez entre 1 et 12 photos.');
 const failures=[];let successful=0;
 for(let i=0;i<list.length;i++){
  const source=list[i];let path=null,stored=false,inserted=false;
  try{
   const file=await prepare(source);if(!PHOTO_TYPES.includes(file.type)||file.size>MAX_STORED)throw Error('Image finale invalide.');
   const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   path=profileId+'/'+hotelId+'/'+crypto.randomUUID()+'.'+ext;
   const bucket=supabase.storage.from('hotel-photos');
   const uploaded=await bucket.upload(path,file,{contentType:file.type,upsert:false});if(uploaded.error)throw uploaded.error;stored=true;
   const {data}=bucket.getPublicUrl(path);
   const result=await supabase.from('hotel_gallery_v10_4').insert({hotel_id:hotelId,room_id:roomId??null,photo_url:data.publicUrl,storage_path:path}).select().single();
   if(result.error||!result.data)throw result.error||Error('Photo non enregistrée.');
   inserted=true;successful++;onCreated(result.data);
  }catch(error){if(stored&&!inserted&&path)try{await supabase.storage.from('hotel-photos').remove([path])}catch{}failures.push({index:i,name:source.name,message:error?.message||String(error)})}
  onProgress(i+1,list.length)
 }
 return {successful,failures};
}
