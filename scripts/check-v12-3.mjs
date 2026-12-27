import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const read=p=>fs.readFileSync(p,'utf8');
for(const name of ['SearchJourney','HotelWorkspace','RateVariantsPanel','VoucherPanel','AgencyTeam']){
 const s=read(`src/${name}.jsx`);
 const source=ts.createSourceFile(name+'.tsx',s,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 assert.equal(source.parseDiagnostics.length,0,`${name} JSX parse errors: ${source.parseDiagnostics.map(x=>x.messageText)}`);
}
for(const name of ['dispatch-voucher','create-agency-collaborator-v12-2']){
 const s=read(`supabase/functions/${name}/index.ts`);
 const source=ts.createSourceFile(name+'.ts',s,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
 assert.equal(source.parseDiagnostics.length,0,`${name} TypeScript parse errors`);
}
const css=read('src/nat-v12-3.css');const sql=read('supabase/migration_v12_3_conditions_hotel.sql');
const checks=[
 ['Sticky filter',css.includes('nbx-results-layout>.nbx-filters')&&css.includes('position:sticky')],
 ['Gallery arrows fixed on hover',css.includes('.nat-slider-arrow:hover')&&css.includes('transform:translateY(-50%)!important')],
 ['Price selection derived from current board',read('src/SearchJourney.jsx').includes('o.board===chosenBoard&&o.room_name===activeRoom&&o.fare_type===fareType')],
 ['Rate cancellation editor',read('src/RateVariantsPanel.jsx').includes('savePolicy')],
 ['Hotel check-in and out settings',read('src/HotelWorkspace.jsx').includes('checkout_end_time')],
 ['Booking cancellation snapshot',sql.includes("'cancel_deadline_utc'")&&sql.includes("'refundable_cancel_hours'")],
 ['Agency collaborator CORS',read('supabase/functions/create-agency-collaborator-v12-2/index.ts').includes('x-client-info')],
 ['Bilingual client voucher',read('src/VoucherPanel.jsx').includes('HOTEL BOOKING VOUCHER')],
 ['Bilingual server voucher',read('supabase/functions/dispatch-voucher/index.ts').includes('BON DE RESERVATION')]
];
for(const [title,ok] of checks){assert.ok(ok,title);console.log('PASS',title)}
console.log('NATBEDS V12.3 checks completed');
