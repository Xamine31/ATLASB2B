import fs from 'node:fs';
import assert from 'node:assert/strict';
const css=fs.readFileSync('src/natstay.css','utf8');
const old=fs.readFileSync('src/nat-v12-1.css','utf8');
const main=fs.readFileSync('src/main.jsx','utf8');
const i18n=fs.readFileSync('src/i18n.jsx','utf8');
assert.match(css,/linear-gradient\(155deg,#082e38/,'Missing Rivage petrol gradient');
assert.match(css,/content:"NS"!important/,'Compact monogram must be NS');
assert.ok(!/content:"NB"/.test(old),'Old NB monogram remains');
assert.ok(main.includes('natstay-sidebar-logo.webp'),'Sidebar must use cropped brand logo');
assert.ok(fs.existsSync('public/natstay-sidebar-logo.webp'));
for(const word of ['TARIFICATION CONTRACTUELLE','Ajouter un collaborateur','FINANCES DU PARTENAIRE','Délai avant le check-in (heures)','Rapport financier PDF']){
 assert.ok(i18n.includes(JSON.stringify(word).slice(1,-1))||i18n.includes(word),'Missing translation '+word);
}
assert.ok(i18n.includes('natstay-lang'));
console.log('NATSTAY V12.9.3 — logo, gradient, monogram and translation checks passed');
