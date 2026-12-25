import { serve, chromium, open } from './srv.mjs';
const {s,url}=await serve(), b=await chromium.launch(), c=await b.newContext(), p=await open(c,url);
const cdp=await c.newCDPSession(p); await cdp.send('Storage.overrideQuotaForOrigin',{origin:new URL(url).origin,quotaSize:3e6});
console.log('مليان:',await p.evaluate(async()=>{const quota=(await navigator.storage.estimate()).quota;const rnd=()=>{let o='';while(o.length<280000)o+=Math.random().toString(36).slice(2).replace(/\./g,'');return 'data:image/png;base64,'+o.slice(0,280000)};let n=0,err;for(;n<60;n++)try{await st.run('setCompany',{logo:rnd()})}catch(e){err=[e.name,e.code,e.message];break}
 const l=st.ledger.length;await st.reload();const small=await st.run('setCompany',{name:'x'}).then(()=>'حركة صغيرة اتحفظت',e=>e.name);return JSON.stringify({quota,اتحفظ:n,err,مطابق:l===st.ledger.length,سليم:(await st.verify()).ok,small})}));
const q=await b.newPage(); await q.route(/^https?:/,r=>r.abort()); await q.goto('file:///home/user/t/rep_x.html',{waitUntil:'domcontentloaded'});
await b.close();s.close();
