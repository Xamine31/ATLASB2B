import fs from 'node:fs';
import ts from 'typescript';
const expected=['src/main.jsx','src/SearchJourney.jsx','src/FinancePanel.jsx','src/excel.js','src/v9.css'];
for(const f of expected)if(!fs.existsSync(f))throw Error(`Missing ${f}`);
for(const file of fs.readdirSync('src').filter(x=>/\.(jsx?|tsx?)$/.test(x))){
 const filename=`src/${file}`,content=fs.readFileSync(filename,'utf8');
 const parsed=ts.createSourceFile(filename,content,ts.ScriptTarget.Latest,true,/\.jsx$|\.tsx$/.test(filename)?ts.ScriptKind.TSX:ts.ScriptKind.JS);
 if(parsed.parseDiagnostics.length)throw Error(`${filename}: ${parsed.parseDiagnostics.map(x=>ts.flattenDiagnosticMessageText(x.messageText,' ')).join('; ')}`);
}
const journey=fs.readFileSync('src/SearchJourney.jsx','utf8');
for(const term of ['nat-room-select','nat-booking-dropdown','nat-step-header','setRoomType','setChosenBoard','selectedPromotion','submit_booking_with_guests_v8'])if(!journey.includes(term))throw Error(`Missing progressive step: ${term}`);
if(journey.includes('available.map(o=>{const key=o.room_name'))throw Error('Legacy all combinations interface remains');
if(!journey.includes('Aucun rabais appliqué au prix bloqué'))throw Error('Promotion claims not guarded');
const main=fs.readFileSync('src/main.jsx','utf8');
if(!main.includes('natbeds-icon-v10-3.png'))throw Error('Small logo not referenced');
for(const f of ['public/natbeds-icon-v10-3.png','public/natbeds-logo-v10-3.png','public/modele_tarifs_natbeds.xlsx','public/exemple_tarifs_fictifs.xlsx'])if(!fs.existsSync(f))throw Error(`Missing asset ${f}`);
console.log('NATBEDS V10.3: JS/JSX syntax + progressive booking + assets PASS');
