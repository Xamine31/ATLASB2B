import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import postcss from 'postcss';

const main=fs.readFileSync('src/main.jsx','utf8');
const search=fs.readFileSync('src/SearchJourney.jsx','utf8');
const css=fs.readFileSync('src/natstay.css','utf8');
const ast=ts.createSourceFile('main.jsx',main,ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
assert.equal(ast.parseDiagnostics.length,0);
const nodes=[];
function walk(n){if(ts.isJsxElement(n))nodes.push(n);ts.forEachChild(n,walk)}
walk(ast);
function attr(node,name){const a=node.openingElement.attributes.properties.find(x=>ts.isJsxAttribute(x)&&x.name.getText(ast)===name);return a?.initializer?.getText(ast)||''}
function byClass(cls){const found=nodes.find(n=>attr(n,'className')===JSON.stringify(cls));assert(found,cls);return found;}
const header=byClass('nat-drawer-header'),scroll=byClass('nat-drawer-scroll'),actions=byClass('nat-drawer-actions');
assert.equal(header.parent,scroll.parent,'same navigation drawer');
assert.equal(scroll.parent,actions.parent,'independent footer, not a child of scroll container');
assert.equal(actions.parent.openingElement.tagName.getText(ast),'aside');
assert(actions.getText(ast).includes('className="nat-mobile-logout"'));
assert(!scroll.getText(ast).includes('className="nat-mobile-logout"'));
for(const cls of ['nat-mobile-logout','nat-mobile-top-logout','signout']){
 const n=byClass(cls);assert.equal(attr(n,'onClick'),'{mobileSignOut}');assert.equal(attr(n,'disabled'),'{signingOut}');
}
assert.match(main,/await supabase\.auth\.signOut\(\)/);
assert.match(main,/root\.style\.overflow=rootOverflow;body\.style\.overflow=bodyOverflow/);
assert.match(search,/selected\?'nbx-detail-view':'nbx-list-view'/);
assert.match(main,/base==='search'&&agency&&"nat-search-main"/);
const rules=postcss.parse(css);
const media=rules.nodes.find(n=>n.type==='atrule'&&n.name==='media'&&n.params.replace(/\s/g,'')==='(max-width:850px),(max-width:1100px)and(max-height:500px)');
assert(media,'portrait and compact landscape media');
function declaration(parent,selector,prop,val){
 const matching=parent.nodes.filter(n=>n.type==='rule'&&n.selector.includes(selector));
 assert(matching.some(r=>r.nodes.some(d=>d.type==='decl'&&d.prop===prop&&d.value===val)),selector+' '+prop+' '+val);
}
declaration(rules,'.nat-search-main>.nbx-list-view','width','100%');
declaration(rules,'.nat-search-main>.nbx-list-view','max-width','none');
declaration(rules,'.nbx-list-view .nbx-hotel-card','width','100%');
declaration(rules,'.nbx-list-view>.nbx-unified-search','margin-inline','0');
declaration(media,'.app-frame .v9-sidebar,.app-frame.sidebar-compact .v9-sidebar','grid-template-rows','auto minmax(0,1fr) auto');
declaration(media,'.app-frame .v9-sidebar,.app-frame.sidebar-compact .v9-sidebar','height','100dvh');
declaration(media,'.app-frame .nat-drawer-scroll','min-height','0');
declaration(media,'.app-frame .nat-drawer-scroll','overflow-y','auto');
declaration(media,'.app-frame .nat-drawer-actions','display','block');
declaration(media,'.app-frame .nat-drawer-actions','padding','10px 12px calc(10px + env(safe-area-inset-bottom,0px))');
declaration(media,'.app-frame .nat-drawer-actions .nat-mobile-logout','min-height','48px');
console.log('V12.9.8 : largeur explicite, tiroir en 3 zones indépendantes, trois accès déconnexion, safe area, portrait/paysage et restauration du scroll vérifiés (structure/CSS).');
