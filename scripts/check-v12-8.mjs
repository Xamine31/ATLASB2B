import fs from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
const read=f=>fs.readFileSync(f,'utf8');
for(const name of fs.readdirSync('src').filter(x=>/\.(js|jsx)$/.test(x))){
 const filename='src/'+name;const t=read(filename),sf=ts.createSourceFile(filename,t,ts.ScriptTarget.Latest,true,name.endsWith('.jsx')?ts.ScriptKind.JSX:ts.ScriptKind.JS);
 assert.equal(sf.parseDiagnostics.length,0,filename+' invalid syntax');
}
for(const name of ['dispatch-voucher','send-notifications-v12','create-agency-collaborator-v12-2']){
 const filename=`supabase/functions/${name}/index.ts`, sf=ts.createSourceFile(filename,read(filename),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 assert.equal(sf.parseDiagnostics.length,0,filename+' invalid TypeScript');
}
const search=read('src/SearchJourney.jsx'),css=read('src/natstay.css');
assert(search.includes('natstay-advanced-filters')&&search.includes('type="checkbox"')&&search.includes('amenityFilter.every'));
assert(search.includes('aria-expanded={filtersExpanded}')&&css.includes('.natstay-advanced-filters[hidden]'));
const hotel=read('src/HotelWorkspace.jsx');
assert(hotel.includes("rpc('natstay_publish_own_hotel'")&&hotel.includes('const canPublish=Boolean(selected)&&writable'));
const sql=read('supabase/migration_v12_8_natstay.sql');
for(const s of ['natstay_publish_own_hotel','dmc_id IS NULL AND public.is_admin()','guard_hotel_ownership_v10_5','natstay_booking_invoices','natstay_ensure_invoice','natstay_booking_document_data','billing_address_v12_8','ENABLE ROW LEVEL SECURITY','GRANT EXECUTE ON FUNCTION public.natstay_set_agency_billing_address'])assert(sql.includes(s),'SQL '+s);
const vp=read('src/VoucherPanel.jsx'),mailer=read('supabase/functions/dispatch-voucher/index.ts');
assert(vp.includes("create('voucher')")&&vp.includes("create('invoice')")&&vp.includes('natstay_booking_document_data'));
assert(mailer.includes("rpc('natstay_ensure_invoice'")&&mailer.includes('attachments:entitled?attachments:[attachments[0]]')&&mailer.includes('NATSTAY_facture_')&&mailer.includes('NATSTAY_voucher_'));
assert(mailer.includes(".eq('role','admin')")&&mailer.includes(".eq('dmc_id',hotelOwner.dmc_id)"));
assert((read('src/main.jsx').includes("'natstay-brand.webp'")||read('src/main.jsx').includes("'./natstay-brand.webp'"))&&read('index.html').includes('<title>NATSTAY'));
for(const f of ['public/natstay-brand.webp','public/natstay-brand.png','public/favicon.ico','public/modele_tarifs_natstay.xlsx','public/NATSTAY_disponibilites_V12.xlsx'])assert(fs.statSync(f).size>(f.endsWith('.ico')?1000:5000),f);
assert(read('src/excel.js').includes('modele_tarifs_natstay.xlsx'));
console.log('NATSTAY V12.8 : 20+ contrôles de structure, droits, facture/voucher, emails et marque OK.');
