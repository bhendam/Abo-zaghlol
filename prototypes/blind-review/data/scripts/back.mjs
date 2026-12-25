// نسخة احتياطية من الزرار، وملف مقطوع/متعدّل، ودمج، واستبدال، وملف بنوع حركة جديد، ومشاركة
import {open,serve,run,seedSteps,D,sf,fs,PORT} from './base.mjs';const dir='/tmp/rev/pb'+PORT;fs.rmSync(dir,{recursive:true,force:true});const s=await serve(PORT);
let{c,p}=await open(dir);await run(p,seedSteps());for(let i=0;i<12;i++)await run(p,[{op:'collect',input:{merchantId:'m1',amount:5000+i,date:D(0)}}]);
const say=()=>p.evaluate(()=>document.getElementById('dlg').innerText);
const back=async()=>{p.evaluate(()=>{HOST.backupNow()});await p.waitForSelector('#dlg button[data-v=save]');const dl=p.waitForEvent('download');await p.click('#dlg button[data-v=save]');const f=await dl,path=dir+'-'+Math.random()+'.txt';await f.saveAs(path);await p.waitForSelector('#dlg button[data-v=y]');await p.click('#dlg button[data-v=y]');await p.waitForTimeout(300);return[path,f.suggestedFilename()]};
const rest=async(path,yes=true)=>{const fc=p.waitForEvent('filechooser');p.evaluate(()=>{HOST.restore()});await(await fc).setFiles(path);await p.waitForTimeout(700);const a=await say();if(yes){await p.click('#dlg button[data-v]').catch(()=>{});await p.waitForTimeout(700)}const b=await say();await p.click('#dlg button').catch(()=>{});return[a.replace(/\n/g,' '),b.replace(/\n/g,' ')]};
const st=()=>p.evaluate(()=>[HOST.store.ledger.length,HOST.book.state.cash.get('m1'),HOST.backup().since]);
const[b1,name]=await back();console.log('ملف',name,fs.statSync(b1).size,await st());
await run(p,[{op:'collect',input:{merchantId:'m1',amount:999,date:D(0)}}]);await run(p,[{op:'collect',input:{merchantId:'m1',amount:888,date:D(0)}}]);const[b2]=await back();
console.log('أقدم من الدفتر:',await rest(b1),await st());
const t=fs.readFileSync(b2,'utf8');fs.writeFileSync(dir+'x1.txt',t.slice(0,-50));fs.writeFileSync(dir+'x2.txt',t.replace('"amount":999','"amount":9990'));fs.writeFileSync(dir+'x3.txt','\ufeff'+t);
console.log('مقطوع:',await rest(dir+'x1.txt',false));console.log('متعدّل:',await rest(dir+'x2.txt',false));console.log('BOM:',await rest(dir+'x3.txt',false));
// ملف من نسخة أحدث فيها نوع حركة جديد بنفس format
const {chain}=await import('/tmp/app/src/chain.js');const j=JSON.parse(t);const extra=(await chain(j.tip,[{id:'zz1',opId:'zz1',type:'future_kind',date:D(0),createdAt:new Date().toISOString(),x:1}]))[0];j.ledger.push({...extra,seq:j.ledger.length+1});j.count++;j.tip=extra.hash;fs.writeFileSync(dir+'x4.txt',JSON.stringify(j));console.log('نوع جديد:',await rest(dir+'x4.txt',false));
// التنبيه بعد مشاركة وهمية: navigator.share رجعت ok
await run(p,[{op:'collect',input:{merchantId:'m2',amount:777,date:D(0)}}]);console.log('قبل المشاركة',await st());
await p.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async()=>{}});p.evaluate(()=>{HOST.backupNow()});await p.waitForSelector('#dlg button[data-v=share]');await p.click('#dlg button[data-v=share]');await p.waitForTimeout(400);console.log('بعد مشاركة من غير دليل وصول',await st(),'رسالة:',await say());
// استرجاع على موبايل فاضي
await c.close();fs.rmSync(dir,{recursive:true,force:true});({c,p}=await open(dir));console.log('فاضي:',await rest(b2),await st());
await run(p,[{op:'collect',input:{merchantId:'m1',amount:111,date:D(0)}}]);console.log('اتفرّع:',(await run(p,[{op:'collect',input:{merchantId:'m1',amount:222,date:D(0)}}]),await rest(b1,false)));
console.log('قديم كان مكتوب عليه قبل الاسترجاع →',await st());await c.close();s.close();
