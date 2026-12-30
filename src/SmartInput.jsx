import React,{useId,useState} from 'react';
import {useLanguage} from './i18n';
import {suggestions,countryOptions,cityOptions} from './geoData';
export default function SmartInput({options=[],kind,country,hotels=[],value,onChange,onSelect,disabled,...props}){
 const {lang}=useLanguage();const id=useId();const [open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const items=kind==='country'||kind==='nationality'?countryOptions(lang,kind==='nationality'):kind==='city'?cityOptions(country,hotels):options;
 const matches=suggestions(items,value);const visible=open&&!disabled&&matches.length>0;
 const choose=item=>{onChange({target:{value:item.value}});onSelect?.(item.value);setOpen(false);setActive(-1)};
 return <span className="nat-smart-wrap"><input {...props} value={value??''} disabled={disabled} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={visible} aria-controls={id} aria-activedescendant={visible&&active>=0? id+'-'+active:undefined} onFocus={()=>setOpen(true)} onBlur={()=>{setOpen(false);setActive(-1)}} onChange={e=>{onChange(e);setOpen(true);setActive(-1)}} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);setActive(-1)}else if(matches.length&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setOpen(true);setActive(x=>e.key==='ArrowDown'?(x+1)%matches.length:(x<=0?matches.length-1:x-1))}else if(e.key==='Enter'&&visible&&active>=0&&matches[active]){e.preventDefault();choose(matches[active])}}}/>{visible&&<span data-no-translate className="nat-smart-options" id={id} role="listbox">{matches.map((item,i)=><span key={item.value} id={id+'-'+i} role="option" aria-selected={i===active} className={i===active?'active':''} onPointerDown={e=>e.preventDefault()} onClick={()=>choose(item)}>{item.label}</span>)}</span>}</span>
}
export function SearchSelect({children,value,onChange,disabled,...props}){
 const {t}=useLanguage();const [filter,setFilter]=useState('');
 const options=React.Children.toArray(children);
 const needle=String(filter||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const filtered=options.filter(o=>!needle||!o.props?.value||String(o.props.value)===String(value)||String(React.Children.toArray(o.props.children).join(' ')).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().includes(needle));
 return <span className="nat-select-wrap">{options.length>5&&<input type="search" aria-label={t('Filtrer les choix')} placeholder={t('Filtrer les choix')} value={filter} disabled={disabled} onChange={e=>setFilter(e.target.value)}/>}<select {...props} value={value} disabled={disabled} onChange={e=>{onChange(e);setFilter('')}}>{filtered}</select></span>;
}
