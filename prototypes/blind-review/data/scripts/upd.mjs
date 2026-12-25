// تحديث من 0.1.2 لـ 0.1.3 وبيانات موجودة، وبعدها أوفلاين، وبعدها تحديث البرنامج القديم بيمسح الكاش
import {open,seedSteps,run,D,fs,PORT,U} from './base.mjs';import {serve} from './srv.mjs';
const dir='/tmp/rev/pu'+PORT,web='/tmp/rev/webu';fs.rmSync(dir,{recursive:true,force:true});fs.rmSync(web,{recursive:true,force:true});fs.mkdirSync(web);const link=t=>{try{fs.unlinkSync(web+'/Abo-zaghlol')}catch{}fs.symlinkSync(t,web+'/Abo-zaghlol')};link('/tmp/app012/docs');fs.symlinkSync('/home/user/bido',web+'/BIDO');
let s=await serve(PORT,web);let{c,p}=await open(dir);await run(p,seedSteps());await run(p,[{op:'collect',input:{merchantId:'m1',amount:5000,date:D(0)}}]);
const old=await p.evaluate(async()=>{await HOST.store.checking;return[HOST.version,JSON.stringify(HOST.store.ledger).length]});await p.waitForTimeout(1500);
link('/tmp/app/docs');await p.reload();await p.waitForFunction(()=>window.HOST?.info?.().update,null,{timeout:15000}).catch(()=>console.log('مافيش تحديث ظهر'));
console.log('قبل',old,'نسخة شغالة',await p.evaluate(()=>[HOST.version,HOST.info().update]));
await p.evaluate(()=>HOST.update());await p.waitForTimeout(2500);await p.waitForFunction(()=>window.HOST?.book&&!document.getElementById('splash'));
console.log('بعد',await p.evaluate(async()=>{await HOST.store.checking;return[HOST.version,JSON.stringify(HOST.store.ledger).length,HOST.store.health.ok,(await caches.keys())]}));
s.closeAllConnections();s.close();await c.setOffline(true);await p.reload();await p.waitForTimeout(2000);console.log('أوفلاين',await p.evaluate(()=>window.HOST?.version||document.body.innerText.slice(0,80)));
await c.setOffline(false);s=await serve(PORT,web);
const q=await c.newPage();await q.goto(`http://localhost:${PORT}/BIDO/`);await q.waitForTimeout(2500);
console.log('قواعد البيانات',await q.evaluate(async()=>[(await indexedDB.databases()).map(d=>d.name+' v'+d.version),await caches.keys(),Object.keys(localStorage)]));
await q.evaluate(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k)});// نفس كود forceUpdate في القديم
await q.close();await p.close();s.closeAllConnections();s.close();await c.setOffline(true);const p3=await c.newPage();await p3.goto(U).catch(e=>console.log('بعد تحديث القديم، أوفلاين:',e.message.split('\n')[0]));
await c.setOffline(false);s=await serve(PORT,web);await p3.goto(U);await p3.waitForFunction(()=>window.HOST?.book);console.log('رجع النت',await p3.evaluate(()=>HOST.store.ledger.length));
await c.close();s.closeAllConnections();s.close();
