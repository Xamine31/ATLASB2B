import assert from 'node:assert/strict';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import fs from 'node:fs/promises';
const filename='scripts/.v131-render-temp.mjs';
try{
 const {outputFiles}=await build({entryPoints:['src/HotelMap.jsx'],bundle:true,format:'esm',platform:'node',write:false,external:['react','react-dom','lucide-react'],jsx:'automatic'});
 await fs.writeFile(filename,outputFiles[0].text);
 const {HotelMap,HotelMapEditor}=await import('./.v131-render-temp.mjs');
 const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
 const url='https://www.google.com/maps/embed?pb=!1m2!2m3!1sMarrakech';
 let s=render(HotelMap,{address:'12 rue du Jardin',city:'Marrakech',country:'Maroc',embedUrl:url});
 assert.match(s,/<iframe[^>]+src="https:\/\/www.google.com\/maps\/embed\?pb=!1m2!2m3!1sMarrakech"/);
 assert.match(s,/Rechercher la ville/);
 s=render(HotelMap,{city:'Marrakech',country:'Maroc'});assert.doesNotMatch(s,/<iframe/);assert.match(s,/query=Marrakech%2C%20Maroc/);
 s=render(HotelMap,{address:'12 rue du Jardin',city:'Marrakech',embedUrl:'https://malicious.test/'});assert.doesNotMatch(s,/<iframe/);assert.match(s,/query=12%20rue%20du%20Jardin%2C%20Marrakech/);
 s=render(HotelMapEditor,{value:'<iframe src="'+url+'"></iframe>',onChange:()=>{}});assert.match(s,/Carte valide/);assert.match(s,/Prévisualiser la carte/);assert.doesNotMatch(s,/<iframe/);
 s=render(HotelMapEditor,{value:'<iframe src="https://evil.test"></iframe>',onChange:()=>{}});assert.match(s,/Code non reconnu/);assert.doesNotMatch(s,/<iframe/);
 s=render(HotelMapEditor,{value:url,disabled:true,onChange:()=>{}});assert.match(s,/<textarea[^>]+disabled/);
 console.log('SSR React : carte présente, fallback adresse/ville, invalides sans iframe, champ de gestion et lecture seule OK.');
}finally{await fs.rm(filename,{force:true})}
