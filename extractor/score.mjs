import fs from 'node:fs';import * as S from './sets.mjs';import {extract} from './extract.mjs';import {plain} from './text.mjs';
const D={g1:JSON.parse(fs.readFileSync(new URL('./g1.json',import.meta.url))),g2:JSON.parse(fs.readFileSync(new URL('./g2.json',import.meta.url)))};const gold=S[process.argv[2]||'test'];
const F={},st={asked:0,read:0,wrote:0},t0=Date.now(),out=[];const Q=gold.slice(0,+process.env.N||99).map((g,i)=>[i,...g]);
let said=[0,0],tot=[0,0]; // said: answers where label or model is non-null
const hit=(k,ok,nn)=>{F[k]??=[0,0];F[k][1]+=nn;F[k][0]+=nn&&ok;tot[1]++;tot[0]+=ok;if(nn){said[1]++;said[0]+=ok}};
const c=s=>s==null?null:plain(String(s)).replace(/[^a-z0-9.]/g,'');
const same=(k,x,y)=>{for(const o of Array.isArray(y)?y:[y]){const a=c(x),b=c(o);if(a===b)return true;if(a&&b&&(k=='address'||k=='wanted_areas')&&(a.includes(b)&&a.length<b.length+60||b.includes(a)&&a.length>=.7*b.length))return true}return false};
const isN=y=>y==null||Array.isArray(y)&&y.includes(null);
await Promise.all([...Array(+process.env.PARALLEL||4).keys()].map(async slot=>{for(let x;x=Q.shift();){const[i,g,n,a]=x;const p=(D[g].posts??D[g])[n];let T,o;
 try{await extract(p.text,{postedAt:p.posted_at,slot,stats:st,type:process.env.ORACLE&&a.type!='other'?a.type:undefined,trace:(t,x)=>{T=t;o=x}})}catch(e){out[i]=`${g} ${n} ERROR ${e.message}`;hit('error',false,1);continue}
 const w=[],chk=(k,x,y,l=k)=>{const ok=same(k,x,y),nn=!(x==null&&isN(y));hit(k,ok,nn);if(!ok)w.push(`${l}: ${x}${o?.quotes?.[l]?' «'+o.quotes[l]+'»':''} ≠ ${Array.isArray(y)?y.join('/'):y??null}`)};
 chk('type',T,a.type);if(T==a.type&&T!='other'){if(a.units){chk('units',o.units.length,a.units.length);a.units.forEach((u,k)=>{for(const f of['address','price_from','price_to','area_m2'])chk(f,o.units[k]?.[f],u[f])})}
  for(const k of new Set([...Object.keys(o),...Object.keys(a)]))if(k!='units'&&k!='type'&&k!='quotes')chk(k,o[k],a[k])}
 out[i]=`${g} ${n} ${T} ${w.length?w.join(' | '):'all right'}`}}));
console.log(out.join('\n'));console.log(Object.entries(F).filter(([,v])=>v[0]<v[1]).map(([k,v])=>k+' '+v.join('/')).join(', '));
{const U=['type','units','address','price_from','price_to','area_m2','error','wanted_areas','budget_max'],z=Object.entries(F).filter(([k])=>!U.includes(k)).reduce((a,[,v])=>[a[0]+v[0],a[1]+v[1]],[0,0]);console.log('fields only STATED',z.join('/'),(100*z[0]/z[1]).toFixed(1))}
console.log(`${process.argv[2]||'test'}: ALL ${tot.join('/')} = ${(100*tot[0]/tot[1]).toFixed(1)}%  STATED ${said.join('/')} = ${(100*said[0]/said[1]).toFixed(1)}%`,((Date.now()-t0)/1000).toFixed(0)+'s',JSON.stringify(st));
