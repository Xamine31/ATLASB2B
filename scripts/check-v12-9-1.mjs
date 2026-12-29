import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/FinanceReport.jsx', import.meta.url),'utf8');
for(const text of ['30*24*60*60*1000','created>=Date.parse(start)&&created<=Date.parse(end)','Période : 30 derniers jours','const data=await getData(profile)'])assert.ok(src.includes(text),`Contrôle période manquant : ${text}`);
for(const old of ['<option value="year">','<option value="rolling">','<option value="all">','startDate(period)'])assert.ok(!src.includes(old),`Ancienne période présente : ${old}`);
// Vérification mathématique de la fenêtre glissante de 30 journées de 24 h.
const end=new Date('2026-12-29T12:30:00Z');
const start=new Date(end.getTime()-30*24*60*60*1000);
assert.equal(start.toISOString(),'2026-11-29T12:30:00.000Z');
console.log('NATSTAY V12.9.1 : période unique de 30 jours validée.');
