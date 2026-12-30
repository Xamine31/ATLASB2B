import React,{useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useLanguage} from './i18n';
import {suggestions,countryOptions,cityOptions} from './geoData';

export default function SmartInput({options=[],kind,country,hotels=[],value,onChange,onSelect,disabled,...props}){
 const {lang}=useLanguage(),id=useId();
 const [open,setOpen]=useState(false),[active,setActive]=useState(-1),[position,setPosition]=useState(null);
 const anchor=useRef(null),input=useRef(null),list=useRef(null),pointer=useRef(null);
 const items=kind==='country'||kind==='nationality'?countryOptions(lang,kind==='nationality'):kind==='city'?cityOptions(country,hotels):options;
 const matches=suggestions(items,value),visible=open&&!disabled&&matches.length>0;
 const close=()=>{pointer.current=null;setOpen(false);setActive(-1)};
 const choose=item=>{
  const selected=item.value;
  // Same controlled-field contract as a normal input change. Never rely on blur or form submission.
  onChange?.({target:{value:selected},currentTarget:{value:selected}});
  onSelect?.(selected);close();
 };
 useLayoutEffect(()=>{
  if(!visible){setPosition(null);return}
  const place=()=>{
   if(!anchor.current)return;
   const rect=anchor.current.getBoundingClientRect(),vv=window.visualViewport;
   const top=vv?.offsetTop||0,bottom=top+(vv?.height||window.innerHeight);
   const below=bottom-rect.bottom-8,above=rect.top-top-8;
   if(rect.bottom<top||rect.top>bottom){setPosition(null);return}
   const height=Math.min(240,Math.max(0,Math.max(below,above)));
   if(height<40){setPosition(null);return}
   const placeAbove=below<160&&above>below;
   const maxHeight=Math.min(240,Math.max(0,placeAbove?above:below));
   const width=rect.width,left=rect.left;
   setPosition({position:'fixed',left,width,maxHeight,top:placeAbove?undefined:rect.bottom+4,bottom:placeAbove?window.innerHeight-rect.top+4:undefined});
  };
  place();
  document.addEventListener('scroll',place,true);window.addEventListener('resize',place);
  window.visualViewport?.addEventListener('resize',place);window.visualViewport?.addEventListener('scroll',place);
  return ()=>{document.removeEventListener('scroll',place,true);window.removeEventListener('resize',place);window.visualViewport?.removeEventListener('resize',place);window.visualViewport?.removeEventListener('scroll',place)};
 },[visible,matches.length]);
 useEffect(()=>{
  if(!visible)return;
  const outside=e=>{if(!anchor.current?.contains(e.target)&&!list.current?.contains(e.target))close()};
  document.addEventListener('pointerdown',outside,true);
  return ()=>document.removeEventListener('pointerdown',outside,true);
 },[visible]);
 useEffect(()=>{if(active>=0)list.current?.children[active]?.scrollIntoView?.({block:'nearest'});},[active]);
 return <span className="nat-smart-wrap" ref={anchor}>
  <input {...props} ref={input} value={value??''} disabled={disabled} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={visible&&!!position} aria-controls={id} aria-activedescendant={visible&&position&&active>=0?id+'-'+active:undefined}
   onFocus={()=>setOpen(true)}
   onBlur={e=>{if(!pointer.current&&!list.current?.contains(e.relatedTarget))close()}}
   onChange={e=>{onChange?.(e);setOpen(true);setActive(-1)}}
   onKeyDown={e=>{if(e.key==='Escape'){close()}else if(matches.length&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setOpen(true);setActive(x=>e.key==='ArrowDown'?(x+1)%matches.length:(x<=0?matches.length-1:x-1))}else if(e.key==='Enter'&&visible&&active>=0&&matches[active]){e.preventDefault();choose(matches[active])}}}/>
  {visible&&position&&createPortal(<div data-no-translate className="nat-smart-options nat-smart-portal" id={id} role="listbox" ref={list} style={position}>
   {matches.map((item,i)=><button type="button" key={item.value} id={id+'-'+i} role="option" aria-selected={i===active} tabIndex={-1} className={i===active?'active':''}
    onPointerDown={e=>{pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};if(e.pointerType==='mouse')e.preventDefault()}}
    onPointerCancel={()=>{pointer.current=null}}
    onPointerUp={e=>{const p=pointer.current;if(e.pointerType!=='mouse'&&p?.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<12){e.preventDefault();e.stopPropagation();choose(item)}else if(e.pointerType!=='mouse'){pointer.current=null}}}
    onMouseDown={e=>e.preventDefault()}
    onClick={e=>{e.preventDefault();e.stopPropagation();choose(item)}}>{item.label}</button>)}
  </div>,document.body)}
 </span>
}

// Fixed choices use exactly one native select. No parallel text filter, no duplicate control.
export function SearchSelect({children,...props}){
 return <select {...props}>{children}</select>;
}
