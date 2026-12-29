import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
const html = readFileSync('dist/index.html', 'utf8');
const repo = (process.env.GITHUB_REPOSITORY || '').split('/').pop();
const base = process.env.GITHUB_PAGES === 'true' && !process.env.GITHUB_PAGES_CUSTOM_DOMAIN ? `/${repo}/` : '/';
const fail = (message) => {console.error(`BUILD CHECK FAILED: ${message}`);process.exit(1)};
if (!/<div id="root">/.test(html)) fail('Missing React root element');
if (/src\/main\.(jsx|tsx)/.test(html)) fail('The source index.html was uploaded instead of compiled dist/index.html');
if (!existsSync('dist/assets')) fail('Missing dist/assets');
const assets = readdirSync('dist/assets');
if (!assets.some(a => a.endsWith('.js'))) fail('No compiled JS bundle');
if (!html.includes(`${base}assets/`)) fail(`Incorrect Vite base. Expected ${base}assets/ in dist/index.html`);
console.log(`OK: compiled index.html, ${assets.length} assets, base=${base}`);
const manifestPath = 'dist/.vite/manifest.json';
if (!existsSync(manifestPath)) fail('Vite build manifest missing');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const entries = Object.entries(manifest);
if (!entries.some(([, item]) => item.isEntry)) fail('Manifest has no entry point');
for (const [key, item] of entries) {
  for (const file of [item.file, ...(item.css || []), ...(item.assets || [])]) {
    if (!existsSync(join('dist', file))) fail(`${key}: missing ${file}`);
  }
  for (const dep of [...(item.imports || []), ...(item.dynamicImports || [])]) {
    if (!manifest[dep]) fail(`${key}: missing dependency ${dep}`);
  }
  if (item.isDynamicEntry && /(?:^|\/)jspdf(?:\/|\.es\.min)/i.test(key))
    fail('jsPDF must load with the initial module graph');
}
for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const url = match[1];
  if (url.startsWith(base + 'assets/') && !existsSync(join('dist', url.slice(base.length))))
    fail('HTML references missing asset: ' + url);
}
console.log(`OK: ${entries.length} manifest entries, dependencies and referenced assets verified`);
