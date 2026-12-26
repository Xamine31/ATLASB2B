import fs from 'node:fs';
import ts from 'typescript';
const read=f=>fs.readFileSync(f,'utf8');
for(const name of fs.readdirSync('src').filter(x=>/\.(js|jsx)$/.test(x))){
 const sf=ts.createSourceFile(name,read('src/'+name),ts.ScriptTarget.Latest,true,name.endsWith('.jsx')?ts.ScriptKind.JSX:ts.ScriptKind.JS);
 if(sf.parseDiagnostics.length)throw Error(name+': '+sf.parseDiagnostics.map(x=>x.messageText).join('; '));
}
const main=read('src/main.jsx'),hotel=read('src/HotelWorkspace.jsx'),search=read('src/SearchJourney.jsx'),css=read('src/nat-v12-1.css');
for(const [check,works] of Object.entries({
 'search rewritten':search.includes('nbx-booking-pane')&&search.includes('nbx-gallery-grid')&&search.includes('nbx-hotel-card'),
 '3 distinct booking steps':search.includes("[3,'Vérification']")&&search.includes('bookingStep===2')&&search.includes('bookingStep===3'),
 'booking still uses secure RPC':search.includes("rpc('submit_booking_v11'"),
 'prices sourced from server':search.includes('h.from_price')&&search.includes('o.total_price'),
 'management unified':hotel.includes('<AvailabilityPanel')&&hotel.includes('<RateVariantsPanel')&&hotel.includes('Tarifs & disponibilités'),
 'no redundant inventory sidebar links':!main.includes("['availability','Disponibilités'")&&!main.includes("['rates-v11','Tarifs remboursables'"),
 'agency company sourced from organization':main.includes("from('agencies').select('name')")&&main.includes('agencyName'),
 'logo uncropped':css.includes('object-fit:contain!important'),
 'travel background packaged':fs.existsSync('src/natbeds-travel-hero.jpg'),
 'translations extended':read('src/i18n.jsx').includes('Des séjours à créer.'),
 'Vite entry is correct':read('index.html').includes('src/main.jsx'),
 'GitHub publishes compiled dist':read('.github/workflows/deploy.yml').includes('path: ./dist'),
})){if(!works)throw Error('FAILED: '+check);console.log('PASS',check)}
