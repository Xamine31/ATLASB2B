import fs from 'node:fs';
import ts from 'typescript';
let count=0;
for(const name of fs.readdirSync('src').filter(x=>/\.(js|jsx)$/.test(x))){
 const text=fs.readFileSync('src/'+name,'utf8');
 const ast=ts.createSourceFile(name,text,ts.ScriptTarget.Latest,true,name.endsWith('.jsx')?ts.ScriptKind.JSX:ts.ScriptKind.JS);
 if(ast.parseDiagnostics.length)throw Error(name+': '+ast.parseDiagnostics.map(x=>x.messageText).join('; '));
 count++;
}
const src=Object.fromEntries(['SearchJourney.jsx','FinancePanel.jsx','AgencyTeam.jsx','VoucherPanel.jsx','AccountSettings.jsx','PartnersPages.jsx','SupportFAQ.jsx'].map(n=>[n,fs.readFileSync('src/'+n,'utf8')]));
const sql=fs.readFileSync('supabase/migration_v12_2_credit_agence.sql','utf8');
const checks={
 'search bar only on results':(src['SearchJourney.jsx'].includes('!selected&&<form className="nbx-searchbox"') || src['SearchJourney.jsx'].includes('!selected&&<div className="nbx-unified-search"')),
 'room category dropdown':src['SearchJourney.jsx'].includes('<label>Catégorie de chambre<select'),
 'change dates on hotel page':src['SearchJourney.jsx'].includes('applyStayDates'),
 'credit limit validated in SQL transaction':sql.includes('IF v_available-v_needed < -v_credit_limit'),
 'admin topups through requests':src['FinancePanel.jsx'].includes('Rechargements de crédit agence')&&sql.includes('admin_create_topup_request_v12_2'),
 'no finance filterbar':!src['FinancePanel.jsx'].includes('className="card finance-filterbar"'),
 'agency staff without email invitation':src['AgencyTeam.jsx'].includes('create-agency-collaborator-v12-2'),
 'agency canonical name in voucher':src['VoucherPanel.jsx'].includes('agency.name') && src['VoucherPanel.jsx'].includes("natstay_booking_document_data"),
 'voucher hotel address and guests':src['VoucherPanel.jsx'].includes('hotel.address')&&src['VoucherPanel.jsx'].includes('details.guests'),
 'dmc -> agency conversion':sql.includes('admin_convert_dmc_to_agency_v12_2'),
 'FAQ WhatsApp text':src['SupportFAQ.jsx'].includes('Contacter notre équipe'),
 'gallery image counter':fs.readFileSync('src/ImageCarousel.jsx','utf8').includes('nat-slider-count'),
 'responsive mobile CSS':fs.readFileSync('src/nat-v12-2.css','utf8').includes('max-width:650px'),
 'migration committed':fs.existsSync('supabase/migration_v12_2_credit_agence.sql'),
 'frontend added V12.2 CSS':fs.readFileSync('src/main.jsx','utf8').includes('nat-v12-2.css')
};
for(const [name,passed] of Object.entries(checks)){if(!passed)throw Error('ÉCHEC '+name);console.log('OK '+name)}
console.log(`V12.2 statique : ${count} modules React/JS, ${Object.keys(checks).length} contrôles PASS`);
