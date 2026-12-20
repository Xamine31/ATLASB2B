import {readFileSync,readdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
function required(file,patterns){const content=readFileSync(file,'utf8');for(const pattern of patterns)if(!content.includes(pattern))throw Error(`${file}: bloc manquant ${pattern}`);return content;}
let total=0;
for(const filename of readdirSync('src').filter(x=>/\.(jsx|js)$/.test(x))){
 const file='src/'+filename,src=readFileSync(file,'utf8');
 const result=ts.transpileModule(src,{fileName:file,reportDiagnostics:true,compilerOptions:{allowJs:true,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
 const errors=(result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error);
 if(errors.length)throw Error(`${file}: ${errors.map(x=>ts.flattenDiagnosticMessageText(x.messageText,' ')).join('; ')}`);
 for(const m of src.matchAll(/from\s+['"](\.\.?\/[^'"]+)['"]/g)){
  const target=path.resolve('src',m[1]);
  if(![target,target+'.js',target+'.jsx',target+'.ts',target+'.tsx'].some(x=>existsSync(x)))throw Error(`${file}: import manquant ${m[1]}`);
 }
 total++;
}
required('src/main.jsx',['<AvailabilityPanel','<RateVariantsPanel','<SupportFAQ','<AgencyTeam','account_type:accountType','<VoucherPanel','decide_booking_v11','natbeds-brand-v11.webp']);
required('src/SearchJourney.jsx',['hotel_search_v11','hotel_options_v11','submit_booking_v11','fareType','starFilter','propertyFilter']);
required('src/AvailabilityPanel.jsx',['set_room_inventory_v11','import_inventory_v11','Stop Sale']);
required('src/RateVariantsPanel.jsx',['import_rate_variants_v11','refundable_price','nonrefundable_price']);
required('src/PartnerSettlements.jsx',['partner_ack_payable_v11']);
required('src/nat-v11.css',['natbeds-travel-hero.jpg','nat-brand-v11','v7-intro h2']);
required('supabase/migration_v11_disponibilites.sql',['pg_advisory_xact_lock','room_inventory_v11','booking_inventory_v11','submit_booking_v11','decide_booking_v11','voucher_outbox_v11','hotel_options_v11','hotel_search_v11','partner_ack_payable_v11','register_agency_invite_v11','revoke'.toUpperCase()]);
required('supabase/functions/invite-agency-user/index.ts',['auth.admin.inviteUserByEmail','register_agency_invite_v11']);
required('supabase/functions/dispatch-voucher/index.ts',['PDFDocument','resend.com/emails','NATBEDS_WEBHOOK_SECRET']);
for(const p of ['public/natbeds-brand-v11.webp','public/natbeds-travel-hero.jpg','public/NATBEDS_disponibilites_V11.xlsx','public/NATBEDS_tarifs_remboursables_V11.xlsx','public/favicon.ico'])if(!existsSync(p))throw Error(`Asset manquant ${p}`);
console.log(`NATBEDS V11: syntaxe de ${total} modules, imports, SQL, Excel et assets vérifiés.`);
