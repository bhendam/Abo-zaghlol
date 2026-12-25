// قتل المتصفح بـSIGKILL في نص الحفظ، ونفس العملية فيها ٢ حركة (تصفية متصفّاة تتعدّل)
import { serve, chromium } from './srv.mjs'; import fs from 'node:fs'; import {execSync} from 'node:child_process';
const {s,url}=await serve(); let lost=0,half=0,broken=0,rounds=20,total=0,extra=0;
for(let i=0;i<rounds;i++){ const dir=`/tmp/kp${process.pid}_${i}`; let c=await chromium.launchPersistentContext(dir); let p=await c.newPage(); let ack=0;
 await p.exposeFunction('ack',n=>{ack=n}); await p.goto(url);
 await p.evaluate(async()=>{window.st=await(await import('/store.js')).openStore();
  await st.run('setEntity',{entityId:'c1',kind:'client',name:'ع',farmId:'f1'});await st.run('setEntity',{entityId:'m1',kind:'merchant',name:'م'});
  await st.run('sale',{date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:0,amount:10000000},{openCycle:true});await st.run('settle',{date:'2026-12-20',farmId:'f1',num:4,den:96});
  (async()=>{let a=10000000;for(;;){const cur=st.state.live.find(r=>r.type==='sale'),nx=a===10000000?90000000:10000000;
    try{await st.run('edit',{id:cur.id,amount:nx},{acceptNetDelta:0})}catch(e){if(e.code!=='CONFIRM')throw e;await st.run('edit',{id:cur.id,amount:nx},{acceptNetDelta:e.netDelta})}a=nx;await ack(st.ledger.length)}})()});
 await new Promise(r=>setTimeout(r,60+Math.random()*250)); const seen=ack;
 try{execSync(`pkill -9 -f -- "--user-data-dir=${dir}"`)}catch{} await c.close().catch(()=>{});
 c=await chromium.launchPersistentContext(dir); p=await c.newPage(); await p.goto(url);
 const r=await p.evaluate(async()=>{window.st=await(await import('/store.js')).openStore();const by={};st.ledger.forEach(x=>(by[x.opId]??=[]).push(x.type));
  return{n:st.ledger.length,ok:st.health.ok,half:Object.values(by).filter(v=>v.length===1&&v[0]==='sale').length,pend:st.state.settlements[0].commissionNow===st.state.settlements[0].expectedCommission}});
 total+=r.n; if(r.n<seen)lost++; if(r.n>seen)extra++; if(!r.ok)broken++; if(!r.pend||r.half)half++; await c.close(); fs.rmSync(dir,{recursive:true,force:true}); }
console.log({rounds,total,'حركة متأكدة ضاعت':lost,'عملية نصها بس':half,'سلسلة مكسورة':broken,'اتحفظت قبل ما الرد يوصل':extra}); s.close();
