import fs from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
const main=fs.readFileSync('src/main.jsx','utf8');
const css=fs.readFileSync('src/nat-v12-5.css','utf8');
const gallery=fs.readFileSync('src/ImageCarousel.jsx','utf8');
assert(main.includes("import './nat-v12-5.css'"));
for(const filename of ['src/main.jsx','src/SearchJourney.jsx','src/ImageCarousel.jsx']){const txt=fs.readFileSync(filename,'utf8');const ast=ts.createSourceFile(filename,txt,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);assert.equal(ast.parseDiagnostics.length,0,filename+' JSX parse error');}
for(const key of ['max-width:1200px','max-width:1024px','max-width:850px','max-width:650px','prefers-reduced-motion','[dir=rtl]','.nbx-unified-search','.nbx-booking-summary','.nat-slider-arrow'])assert(css.includes(key),key);
assert(gallery.includes('photos.length<=7'),'carousel dot reduction');
console.log('PASS V12.5: responsive, carousel and JSX structural checks');
