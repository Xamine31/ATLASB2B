import fs from 'node:fs';
import ts from 'typescript';
const search=fs.readFileSync('src/SearchJourney.jsx','utf8');
const carousel=fs.readFileSync('src/ImageCarousel.jsx','utf8');
const css=fs.readFileSync('src/nat-v12-3.css','utf8');
for(const f of ['src/SearchJourney.jsx','src/ImageCarousel.jsx']){
 const s=fs.readFileSync(f,'utf8');const ast=ts.createSourceFile(f,s,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
 if(ast.parseDiagnostics.length)throw Error(`${f}: invalid JSX`);
}
const checks={
 'unified search controls':search.includes('className="nbx-unified-search"') && search.indexOf('className="nbx-unified-search"') < search.indexOf('className={`nbx-filters'),
 'no separate filter sidebar in results':!search.includes('<section className="nbx-results-layout">\n      <aside'),
 'sticky controls':css.includes('.nbx-unified-search{position:sticky'),
 'responsive mobile filters':css.includes('.nbx-unified-search .nbx-filters.is-collapsed>label'),
 'carousel count optionally hidden':carousel.includes('showCount=true') && carousel.includes('showCount&&photos.length>1'),
 'hotel result gallery hides counter':search.includes('alt={h.hotel_name} onOpen={setLightbox} showCount={false}'),
 'hotel details gallery hides counter':search.includes('alt={selected.hotel_name} onOpen={setLightbox} showCount={false}'),
 'room gallery hides counter':search.includes('alt={selectedRoomInfo?.display_name||roomDetail} onOpen={setLightbox} showCount={false}')
};
for(const [k,v] of Object.entries(checks)){if(!v)throw Error('FAILED '+k);console.log('PASS '+k)}
