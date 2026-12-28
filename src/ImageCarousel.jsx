import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Image as ImageIcon} from 'lucide-react';

// A single reusable gallery for hotel and room detail pages and editors.
export default function ImageCarousel({images=[],alt='Photo',className='',onOpen,actions,showCount=true,emptyMessage='Aucune photo disponible'}){
 const photos=useMemo(()=>images.filter(x=>x?.url).filter((x,i,arr)=>arr.findIndex(y=>y.url===x.url)===i),[images]);
 const [index,setIndex]=useState(0);
 const touch=useRef(null);
 useEffect(()=>setIndex(0),[photos.map(x=>x.url).join('|')]);
 const current=photos[Math.min(index,Math.max(photos.length-1,0))];
 const move=delta=>setIndex(i=>(i+delta+photos.length)%photos.length);
 const keyDown=e=>{
  if(e.key==='ArrowLeft'){e.preventDefault();if(photos.length>1)move(-1)}
  if(e.key==='ArrowRight'){e.preventDefault();if(photos.length>1)move(1)}
 };
 return <div className={`nat-slider ${className}`} role="region" aria-roledescription="carrousel" aria-label={`Galerie : ${alt}`} tabIndex={0} onKeyDown={keyDown}
  onTouchStart={e=>{touch.current=e.touches[0]?.clientX??null}}
  onTouchEnd={e=>{if(touch.current===null)return;const distance=(e.changedTouches[0]?.clientX??touch.current)-touch.current;if(Math.abs(distance)>45&&photos.length>1)move(distance>0?-1:1);touch.current=null}}>
  {current?<>
   <div className="nat-slider-frame">
    <button className="nat-slider-photo" type="button" onClick={()=>onOpen?.(current.url)} aria-label={`Agrandir : ${alt}`} disabled={!onOpen}>
     <img src={current.url} alt={alt} loading="lazy"/>
    </button>
    {photos.length>1&&<>
     <button type="button" className="nat-slider-arrow nat-slider-prev" onClick={()=>move(-1)} aria-label="Photo précédente"><ChevronLeft size={27} strokeWidth={2.8}/></button>
     <button type="button" className="nat-slider-arrow nat-slider-next" onClick={()=>move(1)} aria-label="Photo suivante"><ChevronRight size={27} strokeWidth={2.8}/></button>
    </>}
   </div>
   {showCount&&photos.length>1&&<div className="nat-slider-count" aria-live="polite">{index+1} / {photos.length}</div>}{actions&&<div className="nat-slider-actions">{actions(current)}</div>}
   {photos.length>1&&<div className="nat-slider-dots" aria-label="Choisir une photo">
    {photos.map((photo,i)=>({photo,i})).filter(({i})=>photos.length<=7 || Math.abs(i-index)<=2 || i===0 || i===photos.length-1).map(({photo,i})=><button key={photo.url} type="button" className={index===i?'is-active':''} aria-label={`Afficher la photo ${i+1}`} aria-current={index===i?'true':undefined} onClick={()=>setIndex(i)}/>)}
   </div>}
  </>:<div className="nat-slider-empty"><ImageIcon size={28}/><span>{emptyMessage}</span></div>}
 </div>
}
