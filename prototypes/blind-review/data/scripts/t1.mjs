import {open,serve,run,seedSteps,D,sf,fs} from './base.mjs';fs.rmSync('/tmp/rev/p1',{recursive:true,force:true});
const s=await serve(+process.env.PORT||8123);const{c,p}=await open('/tmp/rev/p1');
await run(p,seedSteps());
await run(p,[{op:'openCycle',input:{farmId:'f1',date:D(-20)}},{op:'sale',input:{farmId:'f1',merchantId:'m1',boxes:10,amount:9600000,date:D(-20)}}]);
await run(p,[{op:'settle',input:{farmId:'f1',date:D(-15)}}]);
await run(p,[{op:'openCycle',input:{farmId:'f1',date:D(-5)}},{op:'sale',input:{farmId:'f1',merchantId:'m1',boxes:5,amount:4800000,date:D(-5)}}]);
const id=await p.evaluate(()=>HOST.book.state.settlements[0].id);
const f=sf(p);await f.evaluate(id=>{APP.run('edit',id)},id);await p.waitForTimeout(300);
await p.screenshot({path:'a1.png'});
console.log(await f.evaluate(()=>document.body.innerText.slice(0,900)));
// تعديل العمولة بالضغط
await f.click('button[data-a=act][data-v=n]');for(const k of ['3','000'])await f.click(`button[data-a=key][data-v="${k}"]`);
await p.screenshot({path:'a2.png'});await f.click('button[data-a=save]');await p.waitForTimeout(600);await p.screenshot({path:'a3.png'});
console.log('AFTER',await f.evaluate(()=>document.querySelector('#toast').innerText),await p.evaluate(()=>document.getElementById('dlg').innerText),await p.evaluate(()=>[HOST.book.state.settlements[0].commissionNow,HOST.book.state.settlements.length]));
await c.close();s.close();
