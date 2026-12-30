import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const output=process.env.QA_OUTPUT||'qa/v13_1_visual_results';
await fs.mkdir(output,{recursive:true});
const base=process.env.QA_BASE_URL||'http://127.0.0.1:4179/ATLASB2B/';
if(!/^http:\/\/(127[.]0[.]0[.]1|localhost)(:\d+)?\//.test(base))throw Error('Recette locale uniquement.');
const hotelId='11111111-1111-4111-8111-111111111111',dmcId='22222222-2222-4222-8222-222222222222',agencyId='33333333-3333-4333-8333-333333333333',userId='44444444-4444-4444-8444-444444444444';
const embed='https://www.google.com/maps/embed?pb=!1m2!2m3!1sMarrakech%20Maroc';
const jwt=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:userId,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fixture';
const user={id:userId,email:'qa@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const room={id:'55555555-5555-4555-8555-555555555555',hotel_id:hotelId,name:'DBL',display_name:'Chambre double',description:'Chambre lumineuse avec terrasse et vue sur le jardin.',capacity:3,is_public:true,photo_url:base+'natstay-travel-hero.jpg'};
let record, role, pages=[],issues=[];
const browser=await chromium.launch({...(process.env.QA_CHROMIUM_PATH?{executablePath:process.env.QA_CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
function hotelFixture(role,kind='embed'){return {id:hotelId,hotel_id:hotelId,hotel_name:'Riad Jardin de Marrakech',name:'Riad Jardin de Marrakech',city:'Marrakech',country:'Maroc',stars:5,status:'published',dmc_id:role==='dmc'?dmcId:null,property_type:'hotel',address:kind==='city'?'':'12 avenue des Jardins',description:'Un établissement de démonstration au cœur de Marrakech, avec piscine, jardin et chambres confortables. Un point de départ idéal pour découvrir la ville.',highlights:['Piscine','Wi-Fi gratuit','Restaurant','Climatisation','Parking'],cover_url:base+'natstay-travel-hero.jpg',photo_url:base+'natstay-travel-hero.jpg',from_price:560,google_maps_embed_v13_1:kind==='embed'?embed:null,refundable_cancel_hours_v12_3:48,checkin_start_time:'14:00',checkin_end_time:'23:59',checkout_start_time:'07:00',checkout_end_time:'12:00',time_zone:'Africa/Casablanca',created_at:'2026-01-01T00:00:00Z'}}
const option={hotel_id:hotelId,room_name:'DBL',room_label:'Chambre double',capacity:3,room_photo:room.photo_url,board:'BB',fare_type:'refundable',total_price:560};
async function setup(r,kind,width,height,lang='fr'){
 role=r;record=hotelFixture(r,kind);
 const context=await browser.newContext({viewport:{width,height},locale:'fr-FR'});
 await context.addInitScript(({user,jwt,lang})=>{
   localStorage.setItem('sb-example-auth-token',JSON.stringify({access_token:jwt,refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user}));
   localStorage.setItem('natstay-lang',lang);
 },{user,jwt,lang});
 await context.route('https://api.frankfurter.dev/**',r=>r.fulfill({status:200,json:{base:'EUR',date:'2026-12-29',rates:{USD:1.10,GBP:.85}},headers:{'access-control-allow-origin':'*'}}));
 await context.route('https://www.google.com/maps/embed?**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html lang="fr"><body style="margin:0;background:#e8eee8;display:grid;place-items:center;min-height:100vh;color:#315b52;font:14px system-ui"><div style="text-align:center"><div style="font-size:30px">📍</div>Carte simulée<br>Test local</div></body></html>'}));
 const requests=[];
 await context.route('https://example.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname.replace(/^\//,'').split('/'),tbl=path[2],accept=req.headers()['accept']||'';
  requests.push({method:req.method(),table:tbl,path:u.pathname});
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','content-type':'application/json','content-range':'0-0/1'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(path[0]==='auth')return route.fulfill({status:200,headers,json:user});
  let data=[];
  const profile={id:userId,role:r,agency_id:r==='agency'?agencyId:null,dmc_id:r==='dmc'?dmcId:null,display_name:'Compte test NATSTAY',email:user.email,company:'NATSTAY QA',preferred_language:lang,agency_member_role_v11:'manager'};
  if(path[1]==='v1'&&tbl==='rpc'){
   switch(path[3]){case 'hotel_search_v11':data=[record];break;case 'hotel_options_v11':data=[option,{...option,fare_type:'nonrefundable',total_price:500}];break;case 'agency_credit_status_v12_2':data={remaining_capacity_eur:1000,credit_limit_eur:1000};break;case 'quote_booking_v13':data={total_eur:560,base_eur:560,terms_version:'2026-12-30T00:00:00Z'};break;case 'dmc_finance_summary_v10':data={due_eur:200,paid_eur:100};break;default:data=[];}
  }else{
   switch(tbl){
    case 'profiles':data=[profile];break;
    case 'agencies':data=[{id:agencyId,name:'Agence QA',approved:true,archived_at:null}];break;
    case 'dmcs':data=[{id:dmcId,name:'DMC QA',approved:true,archived_at:null}];break;
    case 'hotels':
      if(req.method()==='PATCH'){record={...record,...req.postDataJSON()};}
      data=[record];break;
    case 'room_types':data=[room];break;
    case 'hotel_gallery_v10_4':data=[];break;
    case 'rates':data=[{hotel_id:hotelId,room_name:'DBL',board:'BB',date_start:'2027-01-01',date_end:'2027-02-28',refundable_price:125,nonrefundable_price:100,net_price:125}];break;
    case 'hotel_promotions':data=[{id:'p1',hotel_id:hotelId,code:'CHILD_0_2',label:'Enfant 0–2 ans',kind:'child',discount_percent:10,is_public:true,mode_v13:'automatic',min_age_v13:0,max_age_v13:1,min_nights_v13:1,advance_days_v13:0,hotel_promotion_periods:[]}];break;
    case 'natstay_terms_v13':data=[{id:1,body:'Conditions de vente de démonstration. Les réservations sont soumises aux conditions du contrat.',updated_at:'2026-12-30T00:00:00Z'}];break;
    case 'booking_requests':data=[];break;
    default:data=[];
   }
   if(accept.includes('vnd.pgrst.object+json'))data=Array.isArray(data)?data[0]??null:data;
  }
  return route.fulfill({status:200,headers,json:data});
 });
 const page=await context.newPage();page.on('pageerror',err=>issues.push(r+' '+width+' '+err.message));
 return {context,page,requests};
}
const routeHotel='/search/hotel/'+hotelId+'?checkin=2027-01-15&checkout=2027-01-19&city=Marrakech&rooms=1&adults=2&children=0';
async function measure(page,name,opts={}){
 await page.waitForTimeout(500);
 const metric=await page.evaluate(()=>{
  const root=document.documentElement;
  const card=document.querySelector('.v131-map-card'),stay=document.querySelector('.v131-stay-card'),side=document.querySelector('.v131-hotel-side'),parent=document.querySelector('.nbx-description-block');
  const box=e=>e?{x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}:null;
  return {window:innerWidth,scrollWidth:root.scrollWidth,mainWidth:document.querySelector('.v9-main')?.clientWidth,mainScroll:document.querySelector('.v9-main')?.scrollWidth,map:box(card),stay:box(stay),side:box(side),block:box(parent),alerts:[...document.querySelectorAll('.alert.bad')].map(e=>e.textContent),iframe:card?.querySelector('iframe')?.getAttribute('src')||null};
 });
 if(metric.scrollWidth>metric.window+2)issues.push(name+' horizontal overflow '+metric.scrollWidth);
 if(metric.mainWidth&&metric.mainScroll>metric.mainWidth+2)issues.push(name+' main overflow '+metric.mainScroll);
 if(metric.alerts.length)issues.push(name+' alerts '+metric.alerts.join(';'));
 if(opts.map){if(!metric.map||!metric.stay||metric.map.y<metric.stay.y+metric.stay.height-1||Math.abs(metric.map.x-metric.stay.x)>2||Math.abs(metric.map.width-metric.stay.width)>2)issues.push(name+' map not under stay');if(opts.map==='embed'&&!metric.iframe)issues.push(name+' missing iframe');if(opts.map!=='embed'&&metric.iframe)issues.push(name+' unexpected iframe');}
 pages.push({name,...metric});
 if(opts.screenshot){if(opts.map)await page.locator('.nbx-description-block').scrollIntoViewIfNeeded();else if(opts.editor)await page.locator('.v131-map-editor').scrollIntoViewIfNeeded();await page.screenshot({path:output+'/'+name+'.png',fullPage:false});}
}
async function go(page,path,selector){await page.goto(base+'#'+path);await page.locator(selector).first().waitFor({timeout:15000});}
try{
 for(const [w,h,kind,lang] of [[1440,1000,'embed','fr'],[1024,768,'embed','fr'],[390,844,'embed','fr'],[320,700,'address','fr'],[390,844,'city','fr'],[390,844,'embed','ar']]){
  const {context,page}=await setup('agency',kind,w,h,lang);
  await go(page,routeHotel,'.v131-map-card');await page.waitForTimeout(500);
  await measure(page,'agence_fiche_'+w+'_'+kind+'_'+lang,{map:kind,screenshot:true});
  if(kind==='address'||kind==='city'){
   const href=await page.locator('.v131-map-link').getAttribute('href');
   if(!href.includes('Marrakech')||(kind==='address'&&!href.includes('12%20avenue'))||(kind==='city'&&href.includes('12%20avenue')))issues.push('bad fallback '+kind);
  }
  if(w===390&&lang==='fr'&&kind==='embed'){
   await page.getByRole('button',{name:'Ouvrir la navigation'}).click();await page.waitForTimeout(200);
   const logout=page.locator('.nat-mobile-logout');
   if(!await logout.isVisible())issues.push('mobile logout inaccessible');
   await page.screenshot({path:output+'/agence_mobile_menu.png'});
  }
  await context.close();
 }
 for(const r of ['admin','dmc'])for(const [w,h] of [[1440,1000],[390,844]]){
  const {context,page,requests}=await setup(r,'embed',w,h);
  await go(page,'/hotels/'+hotelId+'/general','.v131-map-editor');
  await measure(page,r+'_gestion_'+w,{editor:true,screenshot:true});
  // validate preview and clearing/re-saving; API calls are simulated.
  await page.getByRole('button',{name:'Prévisualiser la carte'}).click();await page.locator('.v131-editor-frame').waitFor();
  await page.getByRole('button',{name:'Retirer la carte'}).click();
  await page.getByRole('button',{name:'Enregistrer l’hôtel'}).click();await page.waitForTimeout(700);
  if(record.google_maps_embed_v13_1!==null)issues.push(r+' map removal failed');
  const textArea=page.locator('.v131-map-editor textarea');await textArea.fill('<iframe src="'+embed+'" width="600" height="450"></iframe>');
  await page.getByRole('button',{name:'Enregistrer l’hôtel'}).click();await page.waitForTimeout(700);
  if(record.google_maps_embed_v13_1!==embed)issues.push(r+' map save failed');
  await textArea.fill('<iframe src="https://evil.example"></iframe>');await page.getByRole('button',{name:'Enregistrer l’hôtel'}).click();await page.waitForTimeout(500);
  if(record.google_maps_embed_v13_1!==embed)issues.push(r+' invalid map saved');
  await context.close();
 }
 for(const r of ['agency','dmc','admin']){
  const {context,page}=await setup(r,'embed',390,844);
  const routes=r==='agency'?[['/dashboard','.nat-dashboard'],['/search','.nbx-journey'],['/bookings','.page-stack'],['/finance','.page-stack'],['/sales-terms','.page-stack'],['/faq','.page-stack']]:[['/dashboard','.nat-dashboard'],['/hotels','.hotel-list-v6'],['/hotels/'+hotelId+'/rooms','.workspace-tabs'],['/hotels/'+hotelId+'/rates','.workspace-tabs'],['/hotels/'+hotelId+'/promos','.workspace-tabs'],['/bookings','.page-stack'],['/sales-terms','.page-stack'],['/faq','.page-stack']];
  for(const [path,selector] of routes){
   await go(page,path,selector);await measure(page,r+'_'+path.replaceAll('/','_').replace(hotelId,'hotel')+'_mobile');
  }
  await context.close();
 }
}catch(e){issues.push('Audit interrupted: '+e.stack);}
await browser.close();
await fs.writeFile(output+'/visual_metrics.json',JSON.stringify({pages,issues},null,2));
console.log(JSON.stringify({count:pages.length,issues},null,2));
if(issues.length)process.exitCode=1;
