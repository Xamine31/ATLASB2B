import ExcelJS from 'exceljs';
export const DEFAULT_ROOMS=[
 {name:'SGL',label:'Chambre individuelle',capacity:1},
 {name:'DBL',label:'Chambre double',capacity:2},
 {name:'TRIPL',label:'Chambre triple',capacity:3},
 {name:'QDL',label:'Chambre quadruple',capacity:4},
 {name:'SUITE',label:'Suite',capacity:2},
 {name:'JUNIOR SUITE',label:'Suite junior',capacity:2},
 {name:'SGL SV',label:'Individuelle vue mer',capacity:1},
 {name:'DBL SV',label:'Double vue mer',capacity:2},
 {name:'TRPL SV',label:'Triple vue mer',capacity:3},
 {name:'QDL SV',label:'Quadruple vue mer',capacity:4},
 ...['Kaaba','Haram'].flatMap((view,i)=>[['SGL','Individuelle',1],['DBL','Double',2],['TRPL','Triple',3],['QDL','Quadruple',4]].map(([code,label,capacity])=>({name:code+(i?' VH':' VK'),label:label+' vue '+view,capacity}))),
];
export const DEFAULT_PROMOS=[
 {code:'CHILD_0_2',label:'Enfant 0–2 ans',kind:'child',row:16},
 {code:'CHILD_2_6',label:'Enfant 2–6 ans',kind:'child',row:17},
 {code:'CHILD_6_11',label:'Enfant 6–11 ans',kind:'child',row:18},
 {code:'THIRD_ADULT',label:'3e adulte',kind:'special',row:20},
 {code:'EARLY_BOOKING',label:'Réservation anticipée',kind:'special',row:21},
 {code:'HONEYMOON',label:'Voyage de noces',kind:'special',row:22},
 {code:'SENIOR',label:'Senior',kind:'special',row:23},
];
export const RATE_ROOM_ROWS=[...Array.from({length:10},(_,i)=>i+5),...Array.from({length:8},(_,i)=>i+26)];
export function extendV13Grid(wb,inventory=false){
 const sheets=inventory?['CALENDRIER','STOP SALE']:['Tarifs NATSTAY','NON REMBOURSABLE'];
 for(const sheet of sheets){const ws=wb.getWorksheet(sheet);if(!ws)continue;for(let i=0;i<8;i++){const row=(inventory?15:26)+i;const name=DEFAULT_ROOMS[10+i].name;for(let c=1;c<=(inventory?32:31);c++){const target=ws.getCell(row,c);target.style=JSON.parse(JSON.stringify(ws.getCell(11+(i%4),c).style));target.value=c===1?name:null;}ws.getRow(row).height=ws.getRow(11+(i%4)).height;}}
 const guide=wb.getWorksheet('GUIDE V12');if(guide){guide.getCell('A11').value='Catégories V13';guide.getCell('B11').value=inventory?'8 chambres Vue Kaaba et Vue Haram supplémentaires, lignes 15 à 22.':'8 chambres Vue Kaaba et Vue Haram supplémentaires, lignes 26 à 33 dans les deux onglets de prix. Prix en EUR.';}
 return wb;
}
export async function downloadV13Template(inventory=false){
 if(!inventory)return downloadBaseRatesV132();
 const file=inventory?'NATSTAY_disponibilites_V12.xlsx':'modele_tarifs_natstay.xlsx';
 const response=await fetch(import.meta.env.BASE_URL+file);if(!response.ok)throw Error('Modèle introuvable');
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(await response.arrayBuffer());extendV13Grid(wb,inventory);
 const url=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const a=document.createElement('a');a.href=url;a.download=inventory?'NATSTAY_disponibilites_V13.xlsx':'NATSTAY_tarifs_V13.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const BOARDS=['RO','BB','HB','FB','ALL IN'];
const cellText=c=>{const v=c.value;return v==null?'':typeof v==='object'?(v.result??v.text??v.richText?.map(x=>x.text).join('')??'').toString().trim():String(v).trim()};
const dateISO=(y,m,d)=>{const val=new Date(Date.UTC(y,m-1,d));if(val.getUTCMonth()!==m-1||val.getUTCDate()!==d)throw Error('Date invalide dans la grille');return val.toISOString().slice(0,10)};
function dateRange(label,year){const m=label.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*[-–]\s*(\d{1,2})\s*\/\s*(\d{1,2})/);if(!m)throw Error('Période non reconnue : '+label);const [d1,mo1,d2,mo2]=m.slice(1).map(Number);let y1=year+(mo1<11?1:0),y2=year+(mo2<11?1:0);if(y2<y1||(y2===y1&&(mo2<mo1||(mo2===mo1&&d2<d1))))y2=y1+1;return [dateISO(y1,mo1,d1),dateISO(y2,mo2,d2)]}
function percent(s){if(s===null||s===undefined||s==='')return null;const normalized=String(s).trim().replace(/\s/g,'').replace(',','.');if(!normalized.endsWith('%'))throw Error(`Réduction invalide « ${s} » : utiliser -10%`);const n=Number(normalized.slice(0,-1));if(!Number.isFinite(n)||n>0||n< -100)throw Error('La réduction doit être entre -100% et 0%');return Math.abs(n)}
export async function parseNatstay(file,year){
 if(!Number.isInteger(Number(year))||year<2020||year>2100)throw Error('Année de saison invalide');
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(await file.arrayBuffer());const base=wb.getWorksheet('Tarifs RO');if(base)return parseBaseRatesV132(base);const ws=wb.worksheets[0];
 if(!ws||cellText(ws.getCell(3,1)).toUpperCase()!=='ROOM TYPE')throw Error('Modèle NATSTAY non reconnu : A3 doit contenir ROOM TYPE');
 const periods=[];for(let p=0;p<6;p++){const c=2+p*5;const dates=dateRange(cellText(ws.getCell(3,c)),Number(year));for(let j=0;j<5;j++)if(cellText(ws.getCell(4,c+j)).toUpperCase()!==BOARDS[j])throw Error('En-têtes de pension incorrects colonne '+(c+j));periods.push({c,dates})}
 const secondary=wb.getWorksheet('NON REMBOURSABLE');
 if(secondary){for(const p of periods)for(let j=0;j<5;j++)if(cellText(secondary.getCell(4,p.c+j)).toUpperCase()!==BOARDS[j])throw Error('Pension incorrecte dans NON REMBOURSABLE');}
 const rates=[];for(const r of RATE_ROOM_ROWS){
  const room=cellText(ws.getCell(r,1)).toUpperCase().replace(/\s+/g,' ').trim();if(!room)continue;if(r>=26&&!DEFAULT_ROOMS.slice(10).some(x=>x.name===room))continue;
  for(const period of periods)for(let j=0;j<5;j++){
   const parsePrice=(sheet)=>{if(!sheet)return null;const raw=cellText(sheet.getCell(r,period.c+j));if(!raw)return null;const n=Number(raw.replace(/\s/g,'').replace(',','.'));if(!Number.isFinite(n)||n<0||n>100000)throw Error(`Tarif incorrect : ${sheet.name}, ligne ${r}`);return n};
   const refundable_price=parsePrice(ws),nonrefundable_price=parsePrice(secondary);
   if(refundable_price===null&&nonrefundable_price===null)continue;
   rates.push({room_name:room,board:BOARDS[j],date_start:period.dates[0],date_end:period.dates[1],net_price:refundable_price??nonrefundable_price,refundable_price,nonrefundable_price});
  }
 }
 if(!rates.length)throw Error('Aucun prix trouvé. Le modèle Excel est-il rempli ?');
 if(rates.length>3000)throw Error('Le fichier contient plus de 3 000 tarifs, limite de l’import Supabase.');
 const promotions=DEFAULT_PROMOS.map(p=>{const values=periods.map(period=>percent(cellText(ws.getCell(p.row,period.c))));const nonEmpty=values.filter(x=>x!==null);return {code:p.code,label:p.label,kind:p.kind,discount_percent:nonEmpty.length?nonEmpty[0]:0,periods:periods.filter((_,i)=>values[i]!==null).map((x)=>({date_start:x.dates[0],date_end:x.dates[1],discount_percent:values[periods.indexOf(x)]})),has_value:nonEmpty.length>0,variation:nonEmpty.some(x=>x!==nonEmpty[0])}});
 return {rates,promotions,periods:periods.map(p=>({date_start:p.dates[0],date_end:p.dates[1]})),rooms:[...new Set(rates.map(x=>x.room_name))]};
}
export async function exportRates(hotel,rows,year=new Date().getFullYear(),promotions=[]){
 year=Number(year);if(!Number.isInteger(year)||year<2020||year>2100)throw Error('Année de grille incorrecte.');
 if(!Array.isArray(rows)||!rows.length)throw Error('Aucun tarif à exporter.');
 const response=await fetch(`${import.meta.env.BASE_URL}modele_tarifs_natstay.xlsx`);
 if(!response.ok)throw Error('Modèle de grille introuvable sur le site');
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(await response.arrayBuffer());extendV13Grid(wb);wb.creator="NATSTAY";wb.lastModifiedBy="NATSTAY";const ws=wb.worksheets[0];
 const secondary=wb.getWorksheet('NON REMBOURSABLE');
 const periodCols=[2,7,12,17,22,27];const periods=periodCols.map(c=>dateRange(cellText(ws.getCell(3,c)),Number(year)));
 const indexed=new Map(rows.map(r=>[`${r.room_name.trim().toUpperCase()}|${r.board}|${r.date_start}|${r.date_end}`,r]));
 for(const r of RATE_ROOM_ROWS){
  const room=cellText(ws.getCell(r,1)).toUpperCase().replace(/\s+/g,' ').trim();
  for(let k=0;k<periods.length;k++)for(let j=0;j<BOARDS.length;j++){
   const [start,end]=periods[k];const match=indexed.get(`${room}|${BOARDS[j]}|${start}|${end}`);
   ws.getCell(r,periodCols[k]+j).value=match?('refundable_price' in match?match.refundable_price:match.net_price):null;
   if(secondary)secondary.getCell(r,periodCols[k]+j).value=match?.nonrefundable_price??null;
  }
 }
 for(const promo of DEFAULT_PROMOS){
  const entry=promotions.find(p=>p.code===promo.code);
  for(let k=0;k<periods.length;k++){
   const [start,end]=periods[k];const period=entry?.hotel_promotion_periods?.find(x=>x.date_start===start&&x.date_end===end);
   const value=entry?.hotel_promotion_periods?.length?period?.discount_percent:entry?.discount_percent;
   ws.getCell(promo.row,periodCols[k]).value=value!=null&&Number(value)>0?`-${Number(value)}%`:null;
  }
 }
 const full=wb.addWorksheet('Historique des tarifs');
 full.addRow(['Hôtel','Chambre','Pension','Du','Au','Tarif remboursable / nuit','Tarif non remboursable / nuit']);
 for(const r of rows)full.addRow([hotel,r.room_name,r.board,r.date_start,r.date_end,r.refundable_price??r.net_price??null,r.nonrefundable_price??null]);
 full.columns=[{width:32},{width:22},{width:14},{width:18},{width:18},{width:27},{width:30}];
 full.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
 full.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF082E38'}};
 const review=wb.addWorksheet('Contrôle export');
 review.addRow(['NATSTAY · Contrôle de grille tarifaire']);
 review.addRow(['Hôtel',hotel]);review.addRow(['Année de départ',year]);
 review.addRow(['Nombre total de lignes en base',rows.length]);
 review.addRow(['Lignes de tarifs dans onglet détaillé',rows.length]);
 review.addRow(['Important','La grille principale n’affiche que les tarifs dont les dates couvrent exactement une période du modèle. Toute autre période est conservée dans Historique des tarifs.']);
 review.columns=[{width:37},{width:105}];
 review.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
 review.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF123E48'}};
 const buffer=await wb.xlsx.writeBuffer();const url=URL.createObjectURL(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const a=document.createElement('a');a.href=url;a.download=`NATSTAY_tarifs_${hotel.replace(/[^a-z0-9]/gi,'_')}_${year}.xlsx`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}

export async function downloadBaseRatesV132(rows=[]){
 const wb=new ExcelJS.Workbook();wb.creator='NATSTAY';const ws=wb.addWorksheet('Tarifs RO');
 ws.columns=[{header:'Chambre',width:24},{header:'Du (AAAA-MM-JJ)',width:23},{header:'Au (AAAA-MM-JJ)',width:23},{header:'Remboursable EUR / nuit',width:30},{header:'Non remboursable EUR / nuit',width:34}];
 ws.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};ws.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF082E38'}};ws.views=[{state:'frozen',ySplit:1}];
 for(const row of rows.filter(r=>r.board==='RO'))ws.addRow([row.room_name,row.date_start,row.date_end,row.refundable_price??null,row.nonrefundable_price??null]);
 if(!rows.length)for(const r of DEFAULT_ROOMS)ws.addRow([r.name,null,null,null,null]);
 const guide=wb.addWorksheet('Guide');guide.addRow(['NATSTAY V13.2 — Hébergement seul']);guide.addRow(['Une ligne par chambre et période. Dates incluses, sans chevauchement.']);guide.addRow(['Montants nets EUR par chambre / nuit. Cellules vides = variante indisponible.']);guide.addRow(['Pensions et promotions : configuration dans la fiche hôtel.']);guide.getColumn(1).width=95;
 const url=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='NATSTAY_tarifs_RO_V13.2.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function parseBaseRatesV132(ws){
 const rates=[],keys=new Set();const date=(v)=>{if(v instanceof Date)return v.toISOString().slice(0,10);const s=String(v??'').trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||new Date(s).toISOString().slice(0,10)!==s)throw Error('Date invalide : '+s);return s};const price=v=>{if(v==null||v==='')return null;const n=Number(String(v).replace(',','.'));if(!Number.isFinite(n)||n<0||n>100000)throw Error('Prix invalide');return n};
 ws.eachRow((row,i)=>{if(i===1)return;const refundable_price=price(row.getCell(4).value),nonrefundable_price=price(row.getCell(5).value);if(refundable_price===null&&nonrefundable_price===null)return;const room_name=cellText(row.getCell(1)).toUpperCase(),date_start=date(row.getCell(2).value),date_end=date(row.getCell(3).value);if(!room_name||date_start>date_end)throw Error('Ligne invalide : '+i);const key=[room_name,date_start,date_end].join('|');if(keys.has(key)||rates.some(r=>r.room_name===room_name&&r.date_start<=date_end&&r.date_end>=date_start))throw Error('Périodes chevauchantes : '+room_name);keys.add(key);rates.push({room_name,board:'RO',date_start,date_end,refundable_price,nonrefundable_price,net_price:refundable_price??nonrefundable_price})});
 if(!rates.length||rates.length>2000)throw Error('Aucun prix ou trop de lignes (maximum 2000).');return {rates,promotions:[],periods:[],rooms:[...new Set(rates.map(x=>x.room_name))]};
}
