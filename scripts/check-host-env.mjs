const url=(process.env.VITE_SUPABASE_URL||'').trim();
const key=(process.env.VITE_SUPABASE_ANON_KEY||'').trim();
try { if(new URL(url).protocol!=='https:'||url.includes('xxxxx'))throw Error(); }
catch { console.error('VITE_SUPABASE_URL doit être une URL HTTPS valide.');process.exit(1); }
let role='';
try{role=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString('utf8')).role||''}catch{}
if(key.length<=20||key.includes('ta_cle')||key.startsWith('sb_secret_')||role==='service_role'){
 console.error('Configurer une clé Supabase publishable/anon valide, jamais une clé secrète ou service_role.');process.exit(1);
}
console.log('Configuration publique Supabase présente (valeurs masquées).');
