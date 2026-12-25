import {open,serve,run,seedSteps,D,sf,fs,PORT} from './base.mjs';const dir='/tmp/rev/px'+PORT;fs.rmSync(dir,{recursive:true,force:true});const s=await serve(PORT);let{c,p}=await open(dir);await run(p,seedSteps());const f=()=>sf(p);
const dlg=()=>p.evaluate(()=>document.getElementById('dlg').innerText.replace(/\n+/g,' | ')),toast=()=>f().evaluate(()=>document.getElementById('toast').innerText.replace(/\n+/g,' | '));
const yes=async()=>{if(await dlg()){await p.click('#dlg button[data-v=y]');await p.waitForTimeout(400)}};
const keys=async(sel,ks)=>{await f().click(sel);for(const k of ks)await f().click(`button[data-a=key][data-v="${k}"]`)};
const bal=()=>p.evaluate(()=>HOST.book.state.cash.get('f1')/100);
// 1) تنازل عن مصاريف في التصفية، وبعدها إلغاء المصروف، وكله من الشاشة
await run(p,[{op:'openCycle',input:{farmId:'f1',date:D(-9)}},{op:'sale',input:{farmId:'f1',merchantId:'m1',boxes:10,amount:9600000,date:D(-9)}},{op:'expense',input:{farmId:'f1',category:'عمال',amount:100000,date:D(-9)}}]);
await f().evaluate(()=>APP.run('go','settle|a|f1'));await p.waitForTimeout(300);await keys('button[data-a=act][data-v=xs]',['4','0','0']);await p.screenshot({path:'c1.png'});await f().click('button[data-a=save]');await p.waitForTimeout(500);await yes();
console.log('تصفية',await toast(),await dlg(),await p.evaluate(()=>HOST.book.state.settlements.map(s=>[s.net/100,s.costsNow/100])),await bal());
const ex=await p.evaluate(()=>HOST.book.state.live.find(r=>r.type=='expense').id);await f().evaluate(id=>APP.run('edit',id),ex);await p.waitForTimeout(200);
const btns=await f().evaluate(()=>[...document.querySelectorAll('button')].filter(b=>/إلغاء الحركة|إلغاء/.test(b.innerText)).map(b=>[b.dataset.a,b.dataset.v,b.innerText]));console.log(JSON.stringify(btns));
await f().click('button:has-text("إلغاء الحركة")');await p.waitForTimeout(300);await p.screenshot({path:'c2.png'});
const y=await f().$('button.go:has-text("إلغاء"), button:has-text("تأكيد الإلغاء"), button:has-text("نعم")');if(y)await y.click();await p.waitForTimeout(500);await p.screenshot({path:'c3.png'});await yes();
console.log('بعد إلغاء المصروف',await toast(),await p.evaluate(()=>HOST.book.state.settlements.map(s=>[s.net/100,s.costsNow/100,!!s.pending])),await bal());
const sid=await p.evaluate(()=>HOST.book.state.settlements[0].id);await f().evaluate(id=>APP.run('edit',id),sid);await p.waitForTimeout(300);await p.screenshot({path:'c4.png'});const g=await f().$('button[data-a=save]:not([disabled])');if(g)await g.click();await p.waitForTimeout(600);await p.screenshot({path:'c5.png'});console.log('تأكيد من جديد →',await toast(),await dlg());await yes();console.log(await toast(),await p.evaluate(()=>!!HOST.book.state.settlements[0].pending));
await c.close();
// 2) ذيل السجل ضاع، والقاعدة كلها ضاعت
({c,p}=await open(dir));await run(p,[{op:'collect',input:{merchantId:'m1',amount:500000,date:D(0)}}]);await run(p,[{op:'collect',input:{merchantId:'m1',amount:600000,date:D(0)}}]);
const bk=await p.evaluate(async()=>{const x=await HOST.store.prepareBackup();await HOST.store.confirmBackup(x.token,'share');return HOST.store.ledger.length});
await p.evaluate(()=>new Promise((ok,no)=>{const r=indexedDB.open('daftar2');r.onsuccess=()=>{const t=r.result.transaction('ledger','readwrite'),o=t.objectStore('ledger');o.openCursor(null,'prev').onsuccess=e=>{const k=e.target.result.key;o.delete(k);o.delete(k-1)};t.oncomplete=()=>{r.result.close();ok()};t.onerror=no}}));
await p.reload();await p.waitForFunction(()=>window.HOST?.book&&!document.getElementById('splash'));
console.log('آخر حركتين اتمسحوا من التخزين: قبل',bk,'بعد',await p.evaluate(async()=>{await HOST.store.checking;return{n:HOST.store.ledger.length,health:HOST.store.health,strip:document.getElementById('strip').innerText,dlg:document.getElementById('dlg').innerText,mark:HOST.store.shared}}));
await c.close();
const idb=dir+'/Default/IndexedDB';console.log(fs.readdirSync(idb));for(const x of fs.readdirSync(idb))fs.rmSync(idb+'/'+x,{recursive:true,force:true});
({c,p}=await open(dir));await p.waitForTimeout(500);console.log('القاعدة ضاعت كلها:',await p.evaluate(()=>({n:HOST.store.ledger.length,strip:document.getElementById('strip').innerText,dlg:document.getElementById('dlg').innerText,ls:Object.keys(localStorage)})),(await sf(p).evaluate(()=>document.body.innerText)).slice(0,250).replace(/\n+/g,' | '));await p.screenshot({path:'c6.png'});
await c.close();s.close();
