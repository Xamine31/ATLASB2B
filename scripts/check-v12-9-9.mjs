import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transformSync} from 'esbuild';
import * as geoData from '../src/geoData.js';
import postcss from 'postcss';

const source=fs.readFileSync('src/SmartInput.jsx','utf8');
let slots=[],cursor=0,value='',selected=[],activeEffects=[];
const React={
 createElement:(type,props,...children)=>({type,props:props||{},children}),
 useId:()=>':test:',
 useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v}]},
 useRef(initial){const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i]},
 useLayoutEffect(fn){activeEffects.push(fn)},useEffect(){}
};
globalThis.document={body:{},addEventListener(){},removeEventListener(){}};
globalThis.window={innerHeight:800,addEventListener(){},removeEventListener(){}};
const module={exports:{}};
const {code}=transformSync(source,{loader:'jsx',format:'cjs',target:'es2022'});
new Function('require','module','exports',code)(path=>path==='react'?React:path==='react-dom'?{createPortal:(node)=>node}:path==='./i18n'?{useLanguage:()=>({lang:'fr'})}:path==='./geoData'?geoData:assert.fail(path),module,module.exports);
const props={options:['Marrakech','Marseille','Nice'],onChange:e=>{value=e.target.value},onSelect:v=>selected.push(v)};
function find(node,pred){if(!node)return;if(Array.isArray(node)){for(const n of node){const hit=find(n,pred);if(hit)return hit}return}if(typeof node!=='object')return;if(pred(node))return node;return find(node.children,pred)}
function render(){cursor=0;activeEffects=[];const tree=module.exports.default({...props,value});const anchor=tree.props.ref;anchor.current={getBoundingClientRect:()=>({left:10,top:100,bottom:144,width:250}),contains:()=>false};return tree}
function setup(){slots=[];value='Mar';selected=[];let tree=render();find(tree,n=>n.type==='input').props.onFocus();tree=render();for(const effect of activeEffects)effect();tree=render();return tree;}
const event={preventDefault(){},stopPropagation(){},pointerId:1,clientX:40,clientY:120};
const option=(tree,name)=>find(tree,n=>n.props.role==='option'&&n.children.includes(name));
let tree=setup(),button=option(tree,'Marrakech');assert(button);
button.props.onPointerDown({...event,pointerType:'mouse'});find(tree,n=>n.type==='input').props.onBlur({relatedTarget:null});assert(option(render(),'Marrakech'),'blur must not remove the option before click');button.props.onClick(event);assert.equal(value,'Marrakech');assert.deepEqual(selected,['Marrakech']);assert(!option(render(),'Marrakech'));
tree=setup();button=option(tree,'Marseille');button.props.onPointerDown({...event,pointerType:'touch'});find(tree,n=>n.type==='input').props.onBlur({relatedTarget:null});assert(option(render(),'Marseille'));button.props.onPointerUp({...event,pointerType:'touch'});assert.equal(value,'Marseille');assert.deepEqual(selected,['Marseille']);
tree=setup();button=option(tree,'Marseille');button.props.onPointerDown({...event,pointerType:'touch'});button.props.onPointerCancel();assert.equal(value,'Mar');assert.equal(selected.length,0);
tree=setup();find(tree,n=>n.type==='input').props.onKeyDown({...event,key:'ArrowDown'});tree=render();find(tree,n=>n.type==='input').props.onKeyDown({...event,key:'Enter'});assert.equal(value,'Marrakech');
const dropdown=module.exports.SearchSelect({value:'x',children:[{type:'option',props:{value:'x'},children:['X']}]});assert.equal(dropdown.type,'select');assert(!find(dropdown,n=>n.type==='input'));
for(const file of fs.readdirSync('src').filter(x=>x.endsWith('.jsx')&&x!=='SmartInput.jsx'))assert(!fs.readFileSync('src/'+file,'utf8').includes('<SearchSelect'),file);
const search=fs.readFileSync('src/SearchJourney.jsx','utf8');
for(const key of ['Destination ou hôtel','Arrivée','Départ','Chambres','Catégorie','Type d’établissement','Pension','Points forts et équipements'])assert(search.includes(key)||search.includes(key.replace('’',"'")),key);
assert(search.includes('<SmartInput options={destinationOptions}'));
const css=fs.readFileSync('src/natstay.css','utf8');postcss.parse(css);
assert.match(css,/\.nat-search-main>\.nbx-list-view\{\s*width:100%;max-width:none/);
assert.match(css,/grid-template-rows:auto minmax\(0,1fr\) auto/);
assert.match(css,/\.nat-smart-options\.nat-smart-portal/);
assert.deepEqual(fs.readFileSync('src/natstay-sidebar-logo.webp'),fs.readFileSync('public/natstay-sidebar-logo.webp'));
assert.ok(fs.existsSync('public/natstay-logo-original.webp'));
console.log('V12.9.9 : choix souris/tactile après blur, annulation du geste, clavier, listes uniques, champs de recherche, dimensions et logo vérifiés (simulation de composants).');
