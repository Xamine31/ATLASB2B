import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import ExcelJS from 'exceljs';
const read=p=>readFileSync(p,'utf8');
const field=read('src/PasswordField.jsx');
assert.match(field,/useState\(false\)/);
assert.match(field,/type=\{visible\?'text':'password'\}/);
assert.match(field,/type="button"/);
assert.match(field,/aria-label=\{action\}/);
assert.match(field,/EyeOff/);
assert.match(read('src/main.jsx'),/<PasswordField key=\{mode\}/);
assert.equal((read('src/AccountSettings.jsx').match(/<PasswordField /g)||[]).length,2);
assert.match(read('src/AgencyTeam.jsx'),/<PasswordField[^>]+readOnly/);
assert.match(read('src/i18n.jsx'),/Masquer le mot de passe/);
assert.ok(existsSync('public/natstay-travel-hero.jpg'));
assert.ok(existsSync('src/natstay-travel-hero.jpg'));
for(const path of ['public/modele_tarifs_natstay.xlsx','public/NATSTAY_disponibilites_V12.xlsx','public/exemple_tarifs_fictifs.xlsx']){
 const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(path);
 for(const sheet of wb.worksheets){
  assert.doesNotMatch(sheet.name,/\b(?:netstay|netbeds|natbeds)\b/i);
  sheet.eachRow(row=>row.eachCell(cell=>assert.doesNotMatch(JSON.stringify(cell.value)||'',/\b(?:netstay|netbeds|natbeds)\b/i)));
 }
}
assert.match(read('src/FinanceReport.jsx'),/setProperties\(\{title:'NATSTAY/);
assert.match(read('src/VoucherPanel.jsx'),/author:'NATSTAY'/);
assert.match(read('supabase/functions/dispatch-voucher/index.ts'),/setAuthor\("NATSTAY"\)/);
assert.match(read('vite.config.js'),/GITHUB_PAGES_CUSTOM_DOMAIN/);
assert.match(read('netlify.toml'),/publish = "dist"/);
console.log('NATSTAY V12.9.5: password toggles, brand and workbook checks, PDF metadata, hosting config OK');
