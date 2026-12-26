import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let ts;try{ts=require('typescript')}catch{ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js')}
const root=process.cwd(),src=path.join(root,'src');let errors=[];const count={js:0,jsx:0,ts:0};
function visit(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,item.name);if(item.isDirectory()){if(!['node_modules','.git','dist'].includes(item.name))visit(full);continue}const ext=path.extname(item.name);if(!['.js','.jsx','.ts','.mjs'].includes(ext))continue;const text=fs.readFileSync(full,'utf8');const kind=ext==='.jsx'?ts.ScriptKind.JSX:ext==='.ts'?ts.ScriptKind.TS:ts.ScriptKind.JS;const syntax=ts.createSourceFile(full,text,ts.ScriptTarget.Latest,true,kind);count[ext==='.ts'?'ts':ext==='.jsx'?'jsx':'js']++;for(const d of syntax.parseDiagnostics){const pos=syntax.getLineAndCharacterOfPosition(d.start||0);errors.push(`${path.relative(root,full)}:${pos.line+1}:${pos.character+1} ${ts.flattenDiagnosticMessageText(d.messageText,' ')}`)}}}
visit(src);visit(path.join(root,'supabase/functions'));visit(path.join(root,'scripts'));
const sql=fs.readFileSync(path.join(root,'supabase/migration_v12_coherence.sql'),'utf8');
for(const needle of ['nightly_price_v12','import_hotel_excel_v12','pg_trgm','CREATE OR REPLACE FUNCTION public.submit_booking_v11','import_rate_variants_v11'])if(!sql.includes(needle))errors.push('SQL missing '+needle);
if(sql.includes('PERFORM public.import_hotel_excel_v6'))errors.push('Unsafe legacy destructive Excel import');
for(const needle of ['natbeds_settings_v12','booking_notify_v12','notify_approval_v12'])if(!(sql+fs.readFileSync(path.join(root,'supabase/migration_v12_notifications.sql'),'utf8')).includes(needle))errors.push('SQL missing '+needle);
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');if(!html.includes('/src/main.jsx'))errors.push('Source index must declare Vite entry');
const wf=fs.readFileSync(path.join(root,'.github/workflows/deploy.yml'),'utf8');if(!wf.includes('path: ./dist'))errors.push('GitHub Pages workflow does not publish compiled dist');
for(const asset of ['modele_tarifs_natbeds.xlsx','NATBEDS_disponibilites_V12.xlsx','natbeds-brand-v11.webp','natbeds-travel-hero.jpg'])if(!fs.existsSync(path.join(root,'public',asset)))errors.push('Missing '+asset);
console.log('NATBEDS V12 static check',count,errors.length?'ERRORS '+errors.length:'PASS');errors.forEach(e=>console.log('ERROR',e));if(errors.length)process.exit(1);
