import {open,serve,run,seedSteps,D,sf,fs,PORT} from './base.mjs';const dir='/tmp/rev/small/p4';fs.rmSync('/tmp/rev/small/p',{recursive:true,force:true});fs.rmSync(dir,{recursive:true,force:true});const s=await serve(PORT);
let{c,p}=await open(dir,{args:['--disk-cache-size=1']});await run(p,seedSteps());
const one=()=>p.evaluate(async d=>{const t=HOST.book.begin();t.add([{op:'collect',input:{merchantId:'m1',amount:100,date:d,note:'س'.repeat(300)}}]);try{await HOST.book.commit(t);return'ok'}catch(e){return[e.name,e.code,e.message]}},D(0));
console.log(await one());fs.writeFileSync('/tmp/rev/small/fill','');try{for(;;)fs.appendFileSync('/tmp/rev/small/fill',Buffer.alloc(100000))}catch{}try{for(;;)fs.appendFileSync('/tmp/rev/small/fill',Buffer.alloc(500))}catch{}
let r,n=0;for(;n<300;n++){r=await one();if(r!='ok')break}console.log('بعد',n,'حفظة نجحت:',r,await one());
// نفس الحاجة من شاشة التحصيل
const f=sf(p);await f.evaluate(()=>APP.run('go','coll|a|m1'));await p.waitForTimeout(300);for(const k of['5','000'])await f.click(`button[data-a=key][data-v="${k}"]`);await f.click('button[data-a=save]');await p.waitForTimeout(800);await p.screenshot({path:'full.png'});console.log('الشاشة:',await f.evaluate(()=>document.getElementById('toast').innerText));
fs.rmSync('/tmp/rev/small/fill');console.log('بعد التفضية، نفس الجلسة:',await one(),await one());
await f.click('button[data-a=save]').catch(()=>{});await p.waitForTimeout(800);console.log('الشاشة بعد التفضية:',await f.evaluate(()=>document.getElementById('toast').innerText));
await p.reload();await p.waitForFunction(()=>window.HOST?.book&&!document.getElementById('splash')).catch(()=>{});console.log('بعد فتح من جديد:',await one(),await p.evaluate(async()=>{await HOST.store.checking;return HOST.store.health.ok}));await c.close();s.close();
