import fs from 'node:fs';
import ts from 'typescript';
const read=path=>fs.readFileSync(path,'utf8');
const assert=(condition,message)=>{if(!condition)throw Error('V10.6: '+message)};
for(const file of fs.readdirSync('src').filter(x=>/\.(?:js|jsx)$/.test(x))){
 const filename='src/'+file;
 const parsed=ts.createSourceFile(filename,read(filename),ts.ScriptTarget.Latest,true,file.endsWith('.jsx')?ts.ScriptKind.JSX:ts.ScriptKind.JS);
 assert(parsed.parseDiagnostics.length===0,filename+' : '+parsed.parseDiagnostics.map(x=>ts.flattenDiagnosticMessageText(x.messageText,' ')).join(', '));
}
const carousel=read('src/ImageCarousel.jsx');
for(const token of ['ChevronLeft','ChevronRight','onKeyDown','onTouchEnd','aria-label','role="region"','actions(current)'])assert(carousel.includes(token),'carrousel incomplet : '+token);
const search=read('src/SearchJourney.jsx');
const hotel=read('src/HotelWorkspace.jsx');
assert(search.includes('<ImageCarousel')&&hotel.includes('<ImageCarousel'),'galeries hôtel / chambre non utilisées');
assert(!search.includes('options_count} option'),'compteur d’offres encore présent');
assert(!search.includes('nat-public-gallery-grid'),'ancienne grille publique encore présente');
assert(!hotel.includes('`Chambres (${rooms.length})`'),'compteur chambres encore présent');
assert(!hotel.includes('`Tarifs (${rates.length})`'),'compteur tarifs encore présent');
assert(!hotel.includes('`Promotions (${promos.length})`'),'compteur promotions encore présent');
const css=read('src/v9.css');for(const selector of ['.nat-slider-arrow','.nat-slider-frame','.nat-slider-dots','.nat-slider-room'])assert(css.includes(selector),'style manquant : '+selector);
assert(read('.github/workflows/deploy.yml').includes('path: ./dist'),'déploiement non compilé');
assert(read('scripts/check-dist.mjs').includes('The source index.html was uploaded'),'test dist absent');
console.log('NATBEDS V10.6: syntaxe, galerie accessible, compteurs, responsive et publication : PASS');
