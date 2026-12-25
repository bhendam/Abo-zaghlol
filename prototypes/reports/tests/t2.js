const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true});const p=await ctx.newPage();p.setDefaultTimeout(3000);let bad=0;const ok=(c,m)=>{console.log(c?'ok ':'BAD',m);if(!c)bad++};p.on('pageerror',e=>{ok(0,'ERR '+e.message)});
await p.route(/googleapis|gstatic/,r=>r.abort());await p.goto('file:///tmp/w/rep/index.html');await p.waitForTimeout(400);
const full=async n=>{const h=await p.evaluate(()=>{const m=document.querySelector('.ov .bd')||document.querySelector('main');return m.scrollHeight+innerHeight-m.clientHeight});await p.setViewportSize({width:390,height:Math.min(6000,h)});await p.waitForTimeout(200);await p.screenshot({path:`/tmp/w/s_${n}.png`});await p.setViewportSize({width:390,height:844})},shot=n=>p.screenshot({path:`/tmp/w/s_${n}.png`});
const tap=async(a,v,s='')=>{await p.waitForTimeout(470);await p.evaluate(()=>document.querySelector('.hft.off')?.classList.remove('off'));await p.locator(`${s} [data-a="${a}"]${v!=null?`[data-v="${v}"]`:''}`).first().click()},T=s=>p.locator(s).first().innerText(),DB=()=>p.evaluate(()=>JSON.parse(localStorage['samakrep-dash']).db);
const dl=async n=>{await p.waitForFunction(()=>document.querySelectorAll('.pv canvas').length);const[d]=await Promise.all([p.waitForEvent('download'),tap('psv')]);await d.saveAs('/tmp/w/'+n);if(n=='driver.pdf')console.log('NAME',d.suggestedFilename());await tap('hx')};
await full('fold');
// مراجعة
await tap('hrv');await shot('farm');await tap('hr','farms.f3');ok((await T('.hst2')).includes('تمت مراجعة 1'),'tick 1');
// إخفاء ورجوع
await tap('he');await tap('hh','ent:farms.f4');await tap('hh','sec:wh');await tap('hh','item:merch.net');await full('edit');await tap('hh','sec:wh');await tap('he');ok((await T('.hmo')).includes('بندان غير معروضين'),'hidden note '+await T('.hmo'));ok(await p.locator('[data-v="f4"]').count()==0,'f4 hidden');ok((await T('.hsm')).includes('550,000'),'totals unchanged');
await tap('hpdf');await dl('hidden.pdf');
await tap('hrs');ok(await p.locator('.hmo').count()==0,'reset');
// إضافة من يوم تاني
await tap('he');await tap('hsh','add');await full('add');await p.locator('.had').first().click();await tap('hx','','.ft');ok((await T('main')).includes('مضاف من أيام أخرى'),'added');await tap('he');
// تسليم
await tap('hdl');await p.waitForTimeout(100);ok((await T('.hst2')).includes('نسخة 1 سُلّمت'),'delivered '+await T('.hst2'));await shot('deliv');
// العيب القديم: تحصيل اتنقل من مبيع لمبيع بنفس المبلغ
const col=(await DB()).L.find(r=>r.type=='coll'&&r.m=='m8'&&r.amt==75000);
await tap('edit',col.id);await p.waitForTimeout(300);await shot('editop');await tap('repick','a');await p.locator('.pp button',{hasText:'صالة المرسى'}).first().click().catch(async()=>{await p.fill('#pq','المرسى');await p.locator('.pp button').first().click()});await tap('save');await p.waitForTimeout(300);
ok(await p.locator('.chc').count()==1,'swap caught');console.log(await T('.chc'));await full('changed');
await tap('hpdf');await dl('changed.pdf');await tap('hdl');ok((await T('.hst2')).includes('نسخة 2 سُلّمت'),'v2');ok(await p.locator('.hvs button').count()==2,'two versions');
await tap('hud');ok(await p.locator('.hvs button').count()==1,'undo deliver');await tap('hdl');await tap('hpdf');await dl('v2.pdf');await tap('hold','1');await dl('v1.pdf');
// تعديل حركة يوم قديم بيغيّر الصافي
await p.evaluate(()=>0);
// كتابة سعر مسودة من التسليم
await tap('edit',null,'[data-s=h-dr]');await p.waitForTimeout(300);await shot('price');await tap('close');
// الاسطمبات
await tap('shd0');await full('tpl');await tap('tt','drivers');ok((await T('.hch .on')).includes('شكلي 1'),'auto copy');await tap('tm','merch|-1');await p.fill('#tnm','تسليم المراجع');await tap('hx');ok(await p.locator('[data-a=shq1]').count()==1,'asks before dropping');await tap('shq1');await tap('shs','');ok((await T('.htl')).includes('تسليم المراجع'),'tpl name');ok(await p.locator('[data-s=h-drivers]').count()==0,'drivers off');ok(await p.evaluate(()=>document.querySelector('.hsec').dataset.s)=='h-merch','order');ok((await T('.hst2')).includes('شكل الورقة'),'layout change flagged');
await tap('shd0');await tap('tds');await tap('td');ok((await T('.hch .on')).includes('اليوم كامل'),'tpl deleted');await tap('hx');
// مدد
await tap('hg','y');ok((await T('.hti')).includes(['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][new Date(Date.now()-864e5).getDay()]),'yesterday');await full('yest');await tap('hm','per');await tap('hg','w');ok((await T('.hti')).includes('فترة'),'range');await tap('hpdf');await dl('week.pdf');await tap('hm','per');await tap('hg','c');await p.fill('#hfr','2026-12-20');await p.waitForTimeout(100);ok((await T('.hti')).length>5,'custom '+await T('.hti'));await tap('hg','t');
// كشوف
const st=async(id,n,x)=>{await p.evaluate(()=>0);await tap('tab','kk');const k={d:'driver',i:'ice',m:'merch',f:'farm'}[id[0]];await tap('kk',k);if(!await p.locator(`[data-a=st][data-v=${id}]`).count())throw Error('no '+id);await tap('st',id);await p.waitForTimeout(100);if(x)await x();await full('st_'+n);await tap('spf');await dl(n+'.pdf');await tap('back')};
await st('d1','driver');await st('i1','ice');await st('i1','iced',async()=>{await tap('fo');await p.fill('#rq','رجب');await tap('fp',null,'.fsg')});await st('m2','merch');await st('f3','farm',()=>tap('sp','a'));
await tap('tab','kk');await tap('kk','farm');await p.fill('#q','البرلسي');await p.locator('#krows [data-v=f2]').click();await tap('spd');await dl('settle.pdf');await tap('tab','hand','nav');await tap('hfp','f3');await dl('farmday.pdf');
// حفظ بعد قفل البرنامج
await p.reload();await p.waitForTimeout(400);ok(await p.locator('.hvs button').count()==2,'persisted');
console.log('bad',bad);await b.close()})().catch(async e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)})
