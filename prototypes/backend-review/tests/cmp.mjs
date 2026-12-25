import { chromium } from './srv.mjs'; import fs from 'fs';
import { derive } from '/home/user/pr1/src/derive.js'; import { appendChecked } from '/home/user/pr1/src/rules.js'; import * as ops from '/home/user/pr1/src/ops.js'; import { monthSummary } from '/home/user/pr1/src/report.js'; import { buyerAges } from '/home/user/pr1/src/buyers.js'; import { commissionOf } from '/home/user/pr1/src/money.js';
const b=await chromium.launch(); const E=n=>Math.round(n*100);
for(const f of ['dash','rep']){ const h=fs.readFileSync(f+'.html','utf8'), i=h.lastIndexOf('}</script>'); 
 const inj=`;window.__x=()=>({db,cash:X.cash,box:X.box,bad:X.bad,live:X.live.map(r=>r.id),stl:X.live.filter(r=>r.type=='settle').map(s=>({f:s.f,comm:s.comm,net:s.net,now:sNet(s)})),late:typeof late=='function'?Object.fromEntries(of('merch').map(m=>[m.id,late(m.id)])):null,rm:typeof RM=='object'?(()=>{const T=today(),a=T.slice(0,8)+'01';return RM.comm(a,T,'m').sum})():null,today:today()});`;
 fs.writeFileSync(f+'_x.html',h.slice(0,i)+inj+h.slice(i)); const p=await b.newPage(); p.on('pageerror',e=>console.log('page',e.message)); await p.route(/^https?:/,r=>r.abort()); await p.goto('file:///home/user/t/'+f+'_x.html',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(500);
 const x=await p.evaluate(()=>__x()); let L=[],n=0; const T=x.today;
 const run=(op,i,o={})=>{for(let k=0;k<5;k++)try{const c={today:T,now:new Date(Date.now()+(++n)*10).toISOString(),newId:()=>'e'+(++n)};const r=ops[op](derive(L),i,c,o);L=appendChecked(L,r);return r}catch(e){if(e.code==='CONFIRM')o={...o,acceptNetDelta:e.netDelta};else if(e.code==='PENDING')o={...o,acceptPending:true};else if(e.code==='NO_CYCLE')o={...o,openCycle:true};else throw e}};
 for(const e of x.db.E.filter(e=>e.kind==='client'))run('setEntity',{entityId:e.id,kind:'client',name:e.name,farmId:x.db.E.find(f=>f.c===e.id&&f.def).id});
 for(const e of x.db.E){if(e.kind==='farm')run('setEntity',{entityId:e.id,kind:'farm',clientId:e.c,name:e.name,isDefault:!!e.def});if(e.kind==='merch')run('setEntity',{entityId:e.id,kind:'merchant',name:e.name});if(e.kind==='driver')run('setEntity',{entityId:e.id,kind:'driver',name:e.name});if(e.kind==='ice')run('setEntity',{entityId:e.id,kind:'factory',name:e.name,price:E(e.sp),farmPrice:E(e.fp)});if(e.kind==='route')run('setEntity',{entityId:e.id,kind:'route',name:e.name,business:'fish',fare:E(e.sf),farmFare:E(e.ff)});}
 // حركات النموذج الحية بترتيب تاريخها، والتصفية بعد حركاتها
 const live=new Set(x.live), R=x.db.L.filter(r=>live.has(r.id)&&!['dayok','no'].includes(r.type)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0); const map=new Map(),skip=[]; const cs=l=>l==='#BUY'?'#PURCHASE':l==='#REC'?'#RECYCLE':l==='#REP'?'#REPLACE':l==='#LOST'?'#LOSS':l;
 for(const r of R){const d=r.date;let q;try{switch(r.type){
  case 'open': if(r.p!=='WH')run('openCash',{entityId:r.p,amount:E(r.amt||0),date:d});if(r.boxes)run('openBox',{loc:r.p,intact:r.boxes,damaged:r.bad||0,date:d});break;
  case 'sale': run('sale',{date:d,farmId:r.f,merchantId:r.m,driverId:r.d,boxes:r.boxes,amount:E(r.amt)});break;
  case 'coll': run('collect',{date:d,merchantId:r.m,amount:E(r.amt)});break; case 'disc': run('discount',{date:d,merchantId:r.m,amount:E(r.amt),kind:'discount',note:r.why||'خ'});break;
  case 'payF': run('payFarm',{date:d,farmId:r.f,amount:E(r.amt)});break; case 'adv': run('advance',{date:d,driverId:r.d,amount:E(r.amt)});break; case 'payD': run('payDriver',{date:d,driverId:r.d,amount:E(r.amt)});break; case 'payI': run('payFactory',{date:d,factoryId:r.i,amount:E(r.amt)});break;
  case 'ice': {const a=run('ice',{date:d,farmId:r.f,factoryId:r.i,qty:r.q,supplierPrice:E(r.sp),farmPrice:E(r.fp)});if(!r.wt)run('confirmIce',{id:a[0].id});break}
  case 'trip': run('trip',{date:d,driverId:r.d,farmId:r.f,routeId:r.r,supplierFare:E(r.sf),farmFare:r.f?E(r.ff):undefined});break; case 'exp': run('expense',{date:d,farmId:r.f,amount:E(r.amt),note:r.cat});break; case 'cx': run('companyExpense',{date:d,category:r.cat,amount:E(r.amt)});break;
  case 'box': run('box',{date:d,from:cs(r.from),to:cs(r.to),intact:r.ok,damaged:r.bad,driverId:r.d,negligence:r.neg?true:undefined,unsorted:r.w||undefined});break;
  case 'audit': run('audit',{date:d,loc:r.loc,intact:r.ok,damaged:r.bad});break;
  case 'settle': {const g=derive(L);run('settle',{date:d,farmId:r.f,num:4,den:96,commission:E(r.comm),reason:'x'});break}
  default: skip.push(r.type)}}catch(e){console.log('  ماتنقلتش',r.type,d,r.f||'',e.code,e.message)}}
 const s=derive(L),diff=[]; for(const e of x.db.E){const a=E(x.cash[e.id]||0),z=s.cash.get(e.id)||0;if(a!==z)diff.push([e.id,'فلوس',a/100,z/100]);const c=x.box[e.id]||0,w=s.boxes.get(e.id)?.intact||0;if(c!==w)diff.push([e.id,'بكش',c,w])} const wh=s.boxes.get('WH');
 console.log('==',f,'حركات',R.length,'فروق الأرصدة',JSON.stringify(diff),'المخزن',x.box.WH,x.bad.WH,JSON.stringify(wh),skip);
 console.log('  تصفيات النموذج',JSON.stringify(x.stl)); console.log('  المحرك',JSON.stringify(s.settlements.map(z=>[z.farmId,z.commissionNow/100,z.net/100])));
 if(x.late){const a=buyerAges(s,{today:T}),d2=[];for(const m in x.late){const l=x.late[m],y=a.get(m);if(E(l.old)!==y.older.owed)d2.push([m,l.old,y.older.owed/100])}console.log('  المتأخر: فروق',JSON.stringify(d2))}
 if(x.rm){const m=monthSummary(s,T.slice(0,7));console.log('  تقرير العمولة',JSON.stringify(x.rm),'\n  ملخص الشهر في المحرك: عمولة',m.commission/100,'صافي',m.net/100,'تلج',m.iceMargin/100,'رحلات',m.tripMargin/100,'خصم',m.discounts/100,'شركة',m.companyExpenses/100)} }
// تقريب العمولة: معادلة الشاشة مقابل المحرك
let bad=[],N=0;for(const [n,d] of [[4,96],[5,95],[3.5,96.5],[6,94],[4.5,95.5]])for(let t=25;t<=2000000;t+=25){N++;const a=Math.round((t*n/d)/50)*50,e=commissionOf(t*100,n,d)/100;if(a!==e)bad.push([t,n,d,a,e])}
console.log('تقريب العمولة: فروق',bad.length,'من',N,JSON.stringify(bad.slice(0,3))); await b.close();
