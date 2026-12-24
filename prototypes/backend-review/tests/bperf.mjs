import { serve, chromium, open } from './srv.mjs';
const {s,url}=await serve(), b=await chromium.launch();
for (const y of [1,5]) { const c=await b.newContext(), p=await open(c,url);
 const t=await p.evaluate(async y=>{const x=await (await fetch(`/book${y}.json`)).text();const a=performance.now();await st.importText(x);return Math.round(performance.now()-a)},y); await p.close();
 const q=await c.newPage(); await q.goto(url); const cdp=await c.newCDPSession(q); await cdp.send('Emulation.setCPUThrottlingRate',{rate:6});
 const r=await q.evaluate(async()=>{const o={},T=async(n,f)=>{const a=performance.now();await f();o[n]=Math.round(performance.now()-a)};
  const m=await import('/store.js');await T('open',async()=>{window.st=await m.openStore()});
  for(const k of ['save1','save2']) await T(k,()=>st.run('collect',{merchantId:'m1',amount:5000}));
  await T('preview',()=>st.preview('collect',{merchantId:'m1',amount:5000})); await T('alerts',()=>st.alerts()); await T('backupText',()=>st.prepareBackup()); await T('verify',()=>st.verify()); return o});
 console.log(y,'سنين: استرجاع من غير إبطاء',t,'ms · والمعالج أبطأ ٦ مرات',JSON.stringify(r)); await c.close(); }
await b.close(); s.close();
