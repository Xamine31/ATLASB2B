import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transformSync} from 'esbuild';
import ExcelJS from 'exceljs';
import {parseNatstay} from '../src/excel.js';
const source=fs.readFileSync('src/AvailabilityPanel.jsx','utf8');
assert(!fs.readFileSync('src/RateVariantsPanel.jsx','utf8').includes('tarifs en base'));
assert.deepEqual(fs.readFileSync('src/natstay-sidebar-logo.webp'),fs.readFileSync('public/natstay-sidebar-logo.webp'));
const main=fs.readFileSync('src/main.jsx','utf8'),css=fs.readFileSync('src/natstay.css','utf8');
assert.match(main,/nat-mobile-top-logout/);assert.match(main,/nat-mobile-logout/);
assert.match(css,/@media\(max-width:850px\)\{[\s\S]*100dvh/);
// Exercise the actual component functions with simulated React state and database.
let states=[],cursor=0,calls=[],errors=[],notices=[];
const React={createElement(type,props,...children){return {type,props:props||{},children}},useState(initial){let i=cursor++;if(!(i in states))states[i]=initial;return [states[i],v=>{states[i]=typeof v==='function'?v(states[i]):v}]},useEffect(){},useMemo(fn){return fn()}};
const supabase={rpc(name,args){calls.push({name,args});return Promise.resolve({data:args.p_lines.length})},from(){throw Error('Unexpected database query')}};
const module={exports:{}};
const {code}=transformSync(source.replaceAll('import.meta.env.BASE_URL','"/ATLASB2B/"'),{loader:'jsx',format:'cjs',target:'es2022'});
new Function('require','module','exports',code)(path=>path==='react'?React:path==='exceljs'?ExcelJS:path==='./supabase'?{supabase}:new Proxy({},{get:(_,key)=>String(key)}),module,module.exports);
function render(){cursor=0;return module.exports.default({profile:{id:'d',role:'dmc'},notify:x=>notices.push(x),fail:x=>errors.push(x)})}
function find(node,pred){if(!node)return;if(Array.isArray(node)){for(const n of node){const hit=find(n,pred);if(hit)return hit}return}if(typeof node!=='object')return;if(pred(node))return node;return find(node.children,pred)}
const file=(path)=>{const b=fs.readFileSync(path);return {name:path.split('/').at(-1),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}};
const stock=file('qa/excel-tests/NATSTAY_TEST_DISPONIBILITES_COMPATIBLE.xlsx');
let tree=render();find(tree,n=>n.type==='select').props.onChange({target:{value:'hotel-A'}});
const readFile=async f=>{const el=find(render(),n=>n.type==='input'&&n.props.type==='file');el.props.onChange({target:{files:[f],value:'file'}});for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,10));if(!find(render(),n=>n.props.role==='status'&&n.children.includes('Traitement en cours…')))return}throw Error('Timeout reading')};
const btn=label=>find(render(),n=>n.type==='button'&&n.children.includes(label));
await readFile(stock);assert(btn("Valider l'import"));assert.equal(calls.length,0);assert.equal(errors.length,0);
btn('Annuler').props.onClick();assert(!btn("Valider l'import"));assert.equal(calls.length,0);
await readFile(stock);await btn("Valider l'import").props.onClick();assert.equal(calls.length,1);assert.equal(calls[0].name,'import_inventory_v11');assert.equal(calls[0].args.p_hotel,'hotel-A');assert.equal(calls[0].args.p_lines.length,310);assert.equal(calls[0].args.p_lines.filter(x=>x.stop_sale).length,3);assert.equal(calls[0].args.p_lines.filter(x=>x.available===0).length,2);assert(!btn("Valider l'import"));assert.equal(errors.length,0);
await readFile(stock);find(render(),n=>n.type==='select').props.onChange({target:{value:'hotel-B'}});assert(!btn("Valider l'import"));assert.equal(calls.length,1);
const result=await parseNatstay(file('qa/excel-tests/NATSTAY_TEST_TARIFS_COMPATIBLE.xlsx'),2026);assert.equal(result.rates.length,300);assert(result.rates.every(x=>x.refundable_price!==null&&x.nonrefundable_price!==null));
console.log('V12.9.6 : aperçu, annulation, validation unique, changement d’hôtel, 310 disponibilités et 300 tarifs vérifiés.');
