import {extendV13Grid,downloadV13Template} from './excel';
import React,{useEffect,useMemo,useState} from 'react';
import ExcelJS from 'exceljs';
import {CalendarDays,ArrowLeft,Download,Upload,LockKeyhole,Save,RefreshCw} from 'lucide-react';
import {supabase} from './supabase';
const read=async q=>{const {data,error}=await q;if(error)throw Error(error.message);return data||[]};
const today=()=>new Date().toISOString().slice(0,10);
const dateAdd=(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function download(buffer,name){const u=URL.createObjectURL(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
export default function AvailabilityPanel({profile,route,navigate,notify,fail}){
 const [hotels,setHotels]=useState([]),[rooms,setRooms]=useState([]),[days,setDays]=useState([]),[hotel,setHotel]=useState(''),[room,setRoom]=useState(''),[from,setFrom]=useState(today()),[to,setTo]=useState(dateAdd(today(),13)),[qty,setQty]=useState(5),[stop,setStop]=useState(false),[busy,setBusy]=useState(false);
 const [draft,setDraft]=useState(null);
 const owner=profile.role==='dmc';
 useEffect(()=>{setDraft(null)},[hotel]);
 useEffect(()=>{const id=route?.split('/')[2];if(id)setHotel(id)},[route]);
 useEffect(()=>{read(supabase.from('hotels').select('id,name,dmc_id').order('name')).then(rows=>setHotels(owner?rows.filter(x=>x.dmc_id===profile.dmc_id):rows.filter(x=>!x.dmc_id))).catch(fail)},[profile.id]);
 useEffect(()=>{if(!hotel){setRooms([]);return}read(supabase.from('room_types').select('id,name,display_name').eq('hotel_id',hotel)).then(rows=>{setRooms(rows);setRoom('')}).catch(fail)},[hotel]);
 async function reload(){if(!room)return;try{setDays(await read(supabase.from('room_inventory_v11').select('stay_date,available,stop_sale').eq('room_id',room).gte('stay_date',from).lte('stay_date',to).order('stay_date')))}catch(ex){fail(ex)}}
 useEffect(()=>{reload()},[room,from,to]);
 const full=useMemo(()=>{let a=[];for(let i=0;i<366;i++){const day=dateAdd(from,i);if(day>to)break;const r=days.find(x=>x.stay_date===day);a.push({day,available:r?.available??null,stop_sale:r?.stop_sale??false});}return a},[days,from,to]);
 async function save(){if(!room||to<from)return;setBusy(true);try{const n=await read(supabase.rpc('set_room_inventory_v11',{p_room:room,p_from:from,p_to:to,p_available:Number(qty),p_stop:stop}));await reload();notify(`${n} journées actualisées`)}catch(ex){fail(ex)}finally{setBusy(false)}}
 async function updateOne(day,available,stopSale){setBusy(true);try{await read(supabase.rpc('set_room_inventory_v11',{p_room:room,p_from:day,p_to:day,p_available:Number(available),p_stop:stopSale}));await reload();notify('Disponibilité modifiée')}catch(ex){fail(ex)}finally{setBusy(false)}}
 async function loadExcel(file){
  if(!file||!hotel)return;
  setDraft(null);setBusy(true);
  try{
   const wb=new ExcelJS.Workbook();await wb.xlsx.load(await file.arrayBuffer());
   const cal=wb.getWorksheet('CALENDRIER');
   if(!cal)throw Error('Le fichier doit contenir l’onglet CALENDRIER du modèle NATSTAY.');
   const stopGrid=wb.getWorksheet('STOP SALE');
   if(!stopGrid)throw Error('Le fichier doit contenir l’onglet STOP SALE du modèle NATSTAY.');
   const text=(c)=>{const v=c?.value;return String(v==null?'':typeof v==='object'?(v.result??v.text??''):v).trim()};
   const parsed=[];
   for(let col=2;col<=cal.columnCount;col++){
    const date=text(cal.getCell(4,col));if(!date)continue;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date)))throw Error(`Date invalide colonne ${col}`);
    if(text(stopGrid.getCell(4,col))&&text(stopGrid.getCell(4,col))!==date)throw Error(`Les dates CALENDRIER et STOP SALE ne correspondent pas, colonne ${col}`);
    for(let row=5;row<=22;row++){
     const name=text(cal.getCell(row,1));if(!name)continue;
     const stopName=text(stopGrid.getCell(row,1));if(stopName&&stopName.toUpperCase()!==name.toUpperCase())throw Error(`Les chambres diffèrent entre les onglets, ligne ${row}`);
     const countText=text(cal.getCell(row,col)),sale=text(stopGrid.getCell(row,col)).toUpperCase();
     if(countText===''&&sale==='')continue;
     let available=null;
     if(countText!==''){
      available=Number(countText);
      if(!Number.isInteger(available)||available<0||available>10000)throw Error(`Quantité invalide pour ${name}, ${date}`);
     }
     if(sale&&!['OUI','NON','YES','NO','1','0','TRUE','FALSE'].includes(sale))throw Error(`Stop Sale invalide pour ${name}, ${date}`);
     parsed.push({room_name:name,stay_date:date,available,stop_sale:sale?['OUI','TRUE','1','YES'].includes(sale):null});
    }
   }
   if(!parsed.length)throw Error('Aucune quantité ou modification Stop Sale renseignée dans le fichier.');
   if(parsed.length>2000)throw Error('Le fichier dépasse 2 000 lignes. Divisez-le par mois avant de l’importer.');
   const dates=parsed.map(x=>x.stay_date).sort();
   setDraft({hotel,fileName:file.name,lines:parsed,start:dates[0],end:dates.at(-1)});
  }catch(ex){fail(ex)}finally{setBusy(false)}
 }
 async function commitExcel(){
  if(!draft||draft.hotel!==hotel||busy)return;
  setBusy(true);
  try{
   const parsed=draft.lines.map(x=>({...x}));
   // Un Stop Sale sans quantité saisie doit préserver le stock déjà enregistré.
   const missing=parsed.filter(x=>x.available===null);
   let known=new Map();
   if(missing.length){
    const roomList=await read(supabase.from('room_types').select('id,name,display_name').eq('hotel_id',hotel));
    const byName=new Map(roomList.flatMap(x=>[x.name,x.display_name].filter(Boolean).map(n=>[n.toUpperCase().trim(),x.id])));
    const start=parsed.map(x=>x.stay_date).sort()[0],end=parsed.map(x=>x.stay_date).sort().at(-1);
    const ids=[...new Set(missing.map(x=>byName.get(x.room_name.toUpperCase().trim())).filter(Boolean))];
    if(ids.length){
     const stock=[];
     for(let fromIndex=0;fromIndex<10000;fromIndex+=500){
      const part=await read(supabase.from('room_inventory_v11').select('room_id,stay_date,available,stop_sale').in('room_id',ids).gte('stay_date',start).lte('stay_date',end).range(fromIndex,fromIndex+499));
      stock.push(...part);if(part.length<500)break;
     }
     known=new Map(stock.map(x=>[`${x.room_id}|${x.stay_date}`,x]));
    }
    parsed.forEach(x=>{if(x.available!==null)return;const id=byName.get(x.room_name.toUpperCase().trim()),old=known.get(`${id}|${x.stay_date}`);
      if(old){x.available=old.available;if(x.stop_sale===null)x.stop_sale=old.stop_sale;}
      else if(x.stop_sale===true)x.available=0; // Fermeture d'une date sans stock configuré.
      else x.skip=true; // Pas de stock existant à rouvrir ; aucune modification.
    });
   }
   // Un calendrier modifié sans indicateur STOP SALE conserve la fermeture existante.
   const toImport=parsed.filter(x=>!x.skip);
   const needsLookup=toImport.filter(x=>x.stop_sale===null);
   if(needsLookup.length){
    const roomList=await read(supabase.from('room_types').select('id,name,display_name').eq('hotel_id',hotel));
    const byName=new Map(roomList.flatMap(x=>[x.name,x.display_name].filter(Boolean).map(n=>[n.toUpperCase().trim(),x.id])));
    const ids=[...new Set(needsLookup.map(x=>byName.get(x.room_name.toUpperCase().trim())).filter(Boolean))];
    if(ids.length){
     const start=needsLookup.map(x=>x.stay_date).sort()[0],end=needsLookup.map(x=>x.stay_date).sort().at(-1);
     const stock=[];for(let i=0;i<10000;i+=500){const part=await read(supabase.from('room_inventory_v11').select('room_id,stay_date,stop_sale').in('room_id',ids).gte('stay_date',start).lte('stay_date',end).range(i,i+499));stock.push(...part);if(part.length<500)break;}
     const stops=new Map(stock.map(x=>[`${x.room_id}|${x.stay_date}`,x.stop_sale]));
     needsLookup.forEach(x=>{x.stop_sale=stops.get(`${byName.get(x.room_name.toUpperCase().trim())}|${x.stay_date}`)??false});
    }
   }
   if(!toImport.length)throw Error('Aucune journée modifiable : indiquez les quantités pour initialiser le calendrier.');
   const lines=toImport.map(x=>({room_name:x.room_name,stay_date:x.stay_date,available:x.available,stop_sale:x.stop_sale??false}));
   const n=await read(supabase.rpc('import_inventory_v11',{p_hotel:hotel,p_lines:lines}));
   setDraft(null);await reload();notify(`${n} journées mises à jour. Les cellules vides ont été préservées.`);
  }catch(ex){fail(ex)}finally{setBusy(false)}
 }
 async function exportExcel(){
  try{
   if(!room)throw Error('Sélectionnez une chambre');
   const response=await fetch(import.meta.env.BASE_URL+'NATSTAY_disponibilites_V12.xlsx');
   if(!response.ok)throw Error('Modèle de disponibilités introuvable');
   const wb=new ExcelJS.Workbook();await wb.xlsx.load(await response.arrayBuffer());extendV13Grid(wb,true);wb.creator="NATSTAY";wb.lastModifiedBy="NATSTAY";
   const cal=wb.getWorksheet('CALENDRIER'),stopGrid=wb.getWorksheet('STOP SALE');
   if(!cal||!stopGrid)throw Error('Le modèle ne comporte pas les deux calendriers requis');
   const name=rooms.find(x=>x.id===room)?.name||'';
   const chosenRow=Array.from({length:18},(_,i)=>i+5).find(row=>String(cal.getCell(row,1).value||'').trim().toUpperCase()===name.trim().toUpperCase());
   if(!chosenRow)throw Error('Le type de chambre ne figure pas dans le modèle à 18 chambres.');
   for(let col=2;col<=Math.max(32,full.length+1);col++){
    const r=full[col-2],date=r?.day??null;
    cal.getCell(3,col).value=date?date.slice(-2):null;stopGrid.getCell(3,col).value=date?date.slice(-2):null;
    cal.getCell(4,col).value=date;stopGrid.getCell(4,col).value=date;
    for(let row=5;row<=22;row++){
     cal.getCell(row,col).value=null;stopGrid.getCell(row,col).value=null;
    }
    if(r){cal.getCell(chosenRow,col).value=r.available;
     stopGrid.getCell(chosenRow,col).value=r.available===null&&!r.stop_sale?null:(r.stop_sale?'OUI':'NON');}
   }
   download(await wb.xlsx.writeBuffer(),`NATSTAY_disponibilites_${name.replace(/[^a-z0-9]/gi,'_')}_${from}_${to}.xlsx`);
   notify('Disponibilités exportées selon le modèle calendrier NATSTAY');
  }catch(ex){fail(ex)}
 }
 return <div className="page-stack"><div className="page-heading"><span className="eyebrow">INVENTAIRE HÔTELIER</span><h2><CalendarDays size={23}/> Disponibilités et Stop Sale</h2><p>Quantité restante par nuit, indépendante des tarifs. Les réservations instantanées consomment ce stock.</p></div><div className="card form-card"><div className="formgrid"><label>Établissement<select value={hotel} disabled={busy} onChange={e=>{setDraft(null);setHotel(e.target.value)}}><option value="">Sélectionnez un hôtel</option>{hotels.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Type de chambre<select value={room} onChange={e=>setRoom(e.target.value)}><option value="">Sélectionnez une chambre</option>{rooms.map(x=><option key={x.id} value={x.id}>{x.display_name||x.name}</option>)}</select></label><label>Date de début<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Date de fin<input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label></div>{room&&<><h3>Modifier la période</h3><div className="formgrid"><label>Nombre disponible<input type="number" min="0" max="10000" value={qty} onChange={e=>setQty(e.target.value)}/></label><label className="switchline"><input type="checkbox" checked={stop} onChange={e=>setStop(e.target.checked)}/>Stop Sale — fermer la vente</label></div><div className="actions"><button className="primary" disabled={busy||to<from} onClick={save}><Save size={16}/> Enregistrer les journées</button><button className="outline-btn" onClick={reload}><RefreshCw size={16}/> Actualiser</button></div></>}</div><div className="card form-card"><div className="row-between"><h3>Import / export Excel</h3><button type="button" className="outline-btn" onClick={()=>downloadV13Template(true).catch(fail)}>Télécharger le calendrier V13</button></div><div className="actions"><label className="outline-btn"><Upload size={15}/> Importer <input hidden type="file" accept=".xlsx" disabled={!hotel||busy} onChange={e=>{loadExcel(e.target.files?.[0]);e.target.value=''}}/></label><button className="outline-btn" disabled={!room||busy} onClick={exportExcel}><Download size={15}/> Exporter la période</button></div><small>Pour couvrir toute l'année, utilisez un fichier par mois : modifiez les dates en ligne 4 des deux onglets (AAAA-MM-JJ), effacez les dates excédentaires, puis importez chaque mois. Une cellule vide ne modifie pas le stock ; 0 signifie aucune chambre disponible.</small>{busy&&<p role="status">Traitement en cours…</p>}{draft&&draft.hotel===hotel&&<div className="alert info nat-inventory-preview" role="status"><div><strong>{draft.lines.length} lignes prêtes à importer</strong><p>{draft.fileName} · {hotels.find(x=>x.id===hotel)?.name||''}</p><p>Du {draft.start} au {draft.end} · {new Set(draft.lines.map(x=>x.room_name)).size} type(s) de chambre</p><p>Les quantités et fermetures renseignées seront mises à jour ; les cellules vides sont conservées. Aucune modification avant validation.</p></div><div className="actions"><button type="button" className="primary" disabled={busy} onClick={commitExcel}>Valider l'import</button><button type="button" className="outline-btn" disabled={busy} onClick={()=>setDraft(null)}>Annuler</button></div></div>}</div>{room&&<div className="card form-card"><h3>Calendrier quotidien</h3><div className="inventory-grid">{full.map(x=><InventoryDay key={x.day} entry={x} disabled={busy} onSave={updateOne}/>)}</div></div>}</div>
}
function InventoryDay({entry,onSave,disabled}){const [amount,setAmount]=useState(entry.available??'');const [closed,setClosed]=useState(entry.stop_sale);useEffect(()=>{setAmount(entry.available??'');setClosed(entry.stop_sale)},[entry.day,entry.available,entry.stop_sale]);return <div className={'inventory-day '+(closed?'inv-closed':amount===''?'inv-unknown':Number(amount)===0?'inv-empty':'inv-open')}><strong>{new Date(entry.day+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'2-digit',month:'short'})}</strong><input aria-label={'Disponibilité '+entry.day} type="number" min="0" max="10000" value={amount} onChange={e=>setAmount(e.target.value)}/><label><input type="checkbox" checked={closed} onChange={e=>setClosed(e.target.checked)}/> Stop Sale</label><button disabled={disabled||amount===''} onClick={()=>onSave(entry.day,amount,closed)}>Appliquer</button></div>}
