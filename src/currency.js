let snapshot={currency:'EUR',date:null,rates:{EUR:1},state:'loading'};
const listeners=new Set();
export const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
export const getCurrency=()=>snapshot;
function publish(value){snapshot=value;listeners.forEach(fn=>fn())}
function storageGet(k){try{return localStorage.getItem(k)}catch{return null}}
function storageSet(k,v){try{localStorage.setItem(k,v)}catch{}}
const valid=x=>x&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&['USD','GBP'].every(k=>Number.isFinite(x.rates?.[k])&&x.rates[k]>0);
export async function refreshCurrencies(){
 let cached;try{cached=JSON.parse(storageGet('natstay-fx-v13'))}catch{}
 const choice=storageGet('natstay-currency-v13')||'EUR';
 if(valid(cached))publish({...cached,rates:{...cached.rates,EUR:1},currency:['EUR','USD','GBP'].includes(choice)?choice:'EUR',state:'cached'});
 try{
  const response=await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP',{signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('FX unavailable');const data=await response.json();if(!valid(data))throw Error('FX invalid');
  storageSet('natstay-fx-v13',JSON.stringify(data));const wanted=storageGet('natstay-currency-v13')||'EUR';
  publish({...data,rates:{...data.rates,EUR:1},currency:['EUR','USD','GBP'].includes(wanted)?wanted:'EUR',state:'live'});
 }catch{publish({...snapshot,state:valid(cached)?'cached':'unavailable'})}
}
export function chooseCurrency(currency){if(!snapshot.rates[currency])return;storageSet('natstay-currency-v13',currency);publish({...snapshot,currency})}
export function formatMoney(n){const {currency,rates}=snapshot;const locale=document.documentElement.lang==='ar'?'ar':document.documentElement.lang==='en'?'en-GB':'fr-FR';return new Intl.NumberFormat(locale,{style:'currency',currency}).format(Number(n||0)*rates[currency])}
