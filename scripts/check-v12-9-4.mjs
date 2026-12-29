import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {jsPDF} from 'jspdf';
for (const path of ['src/FinanceReport.jsx','src/VoucherPanel.jsx']) {
  const src = readFileSync(path,'utf8');
  assert.match(src,/import\s*\{\s*jsPDF\s*\}\s*from\s*['"]jspdf['"]/);
  assert.doesNotMatch(src,/import\s*\(\s*['"]jspdf['"]\s*\)/);
}
const doc = new jsPDF('p','mm','a4');
doc.text('NATSTAY - test PDF',15,20);
doc.addPage();
doc.text('Deuxieme page',15,20);
const pdf = Buffer.from(doc.output('arraybuffer'));
assert.equal(pdf.subarray(0,5).toString(), '%PDF-');
assert.equal(doc.getNumberOfPages(), 2);
assert.match(pdf.toString('latin1'), /%%EOF/);
console.log('NATSTAY V12.9.4: imports PDF statiques et génération PDF (2 pages) validés.');
