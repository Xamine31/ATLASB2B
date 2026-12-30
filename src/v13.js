export function allocateGuests(rooms, adults, ages, capacity=99){
 if(!Number.isInteger(rooms)||adults<rooms||adults+ages.length>rooms*capacity||ages.some(x=>x===''||x==null||!Number.isInteger(Number(x))||Number(x)<0||Number(x)>17))return null;
 const result=Array.from({length:rooms},()=>({adults:1,children_ages:[]}));
 for(let i=rooms;i<adults;i++){const r=result.reduce((a,b)=>a.adults<=b.adults?a:b);r.adults++}
 for(const age of ages){const r=result.reduce((a,b)=>a.adults+a.children_ages.length<=b.adults+b.children_ages.length?a:b);r.children_ages.push(Number(age))}
 return result.every(r=>r.adults+r.children_ages.length<=capacity)?result:null;
}
