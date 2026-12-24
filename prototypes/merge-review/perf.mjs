import {book,EGP} from '/home/user/Abo-zaghlol/test/helpers.js';
import {derive} from '/home/user/Abo-zaghlol/src/derive.js';
import {appendChecked} from '/home/user/Abo-zaghlol/src/rules.js';
import {verifyChain,chain} from '/home/user/Abo-zaghlol/src/chain.js';
import {alerts} from '/home/user/Abo-zaghlol/src/alerts.js';
import * as ops from '/home/user/Abo-zaghlol/src/ops.js';
import {preview} from '/home/user/Abo-zaghlol/src/preview.js';
const b=book('2026-12-10');
// ledger صناعي: بيعات وتحصيلات بس
for(const n of [5000,20000,60000]){
 let l=[...b.ledger??b.l??[]];const t0=l.length;
 for(let i=0;i<n;i++){const id='x'+i,c={id,opId:id,date:'2026-12-10',createdAt:'2026-12-10T10:00:00.000Z'};
  l.push(i%3==0?{...c,type:'sale',farmId:'f1',merchantId:i%2?'m1':'m2',driverId:'d1',boxes:10,amount:100000}:i%3==1?{...c,type:'collection',merchantId:'m1',amount:5000}:{...c,type:'box',from:'m1',to:'WH',intact:3,damaged:0})}
 const T=(k,f)=>{const s=performance.now();const r=f();return [k,(performance.now()-s).toFixed(0)+'ms',r]};
 let st;const o=[];o.push(T('derive',()=>{st=derive(l)}).slice(0,2));o.push(T('alerts',()=>alerts(st,{today:'2026-12-24'})).slice(0,2));
 const ctx={today:'2026-12-24',now:'2026-12-24T10:00:00.000Z',newId:()=>crypto.randomUUID()};
 const r=ops.sale(st,{farmId:'f1',merchantId:'m1',boxes:4,amount:100},ctx);
 o.push(T('append',()=>appendChecked(l,r)).slice(0,2));o.push(T('preview',()=>preview(l,r)).slice(0,2));
 const c=await chain('',l);const s=performance.now();await verifyChain(c);o.push(['verify',(performance.now()-s).toFixed(0)+'ms']);
 console.log(n,o.map(x=>x.join(' ')).join(' | '));
}
