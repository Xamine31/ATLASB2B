import React,{useEffect,useState} from 'react';
import {supabase} from './supabase';
import {useLanguage} from './i18n';
const boards=[['BB','Petit déjeuner'],['HB','Demi-pension'],['FB','Pension complète'],['ALL IN','Tout compris']];
export default function BoardSupplements({hotel,notify,fail}){
 const {t}=useLanguage(),[values,setValues]=useState({}),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 useEffect(()=>{let active=true;setReady(false);setValues({});supabase.from('hotel_board_supplements_v13_2').select('board,supplement_eur').eq('hotel_id',hotel).then(({data,error})=>{if(!active)return;if(error){fail(error);return;}setValues(Object.fromEntries(data.map(x=>[x.board,String(x.supplement_eur)])));setReady(true)});return()=>{active=false}},[hotel]);
 async function save(board){setBusy(true);try{const v=values[board]??'';const query=v===''?supabase.from('hotel_board_supplements_v13_2').delete().eq('hotel_id',hotel).eq('board',board):supabase.from('hotel_board_supplements_v13_2').upsert({hotel_id:hotel,board,supplement_eur:Number(v)});if(v!==''&&(!Number.isFinite(Number(v))||Number(v)<0))throw Error('Montant invalide');const {error}=await query;if(error)throw error;notify('Supplément enregistré')}catch(e){fail(e)}finally{setBusy(false)}}
 return <section className="card v132-supplements"><h3>{t('Suppléments de pension')}</h3><p>{t('Montants nets en EUR par chambre et par nuit. Vide = ancien tarif conservé ; zéro = pension incluse.')}</p><div className="v132-supp-grid">{boards.map(([board,label])=><form key={board} onSubmit={e=>{e.preventDefault();save(board)}}><label>{t(label)} ({board})<input type="number" step=".01" min="0" max="100000" value={values[board]??''} onChange={e=>setValues(old=>({...old,[board]:e.target.value}))} disabled={!ready||busy}/></label><button className="outline-btn" disabled={!ready||busy}>{t('Enregistrer')}</button></form>)}</div></section>
}
