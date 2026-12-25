// ملاحظات المجرّبين التانيين: الفاتورة الراجعة، الاسم المسجّل، المبلغ البعيد، أول يوم، الفرز، الفرق بعد الدفع
require('./lib2').run('EO',async({p,shot,L,C,K,op,save,ok,DB,last,T,nav})=>{let r;const n=s=>p.locator(s).count(),v=s=>p.locator(s).first().innerText();
// اسم مسجّل من «مبيع جديد»
await op('sale');await C(/.+/,'#ppl .sg');const m=(await DB()).E.filter(e=>e.kind=='merch').at(-1).name;await C('مبيع جديد','#lnl');await shot('newname');ok(await n('.ed [data-a=opx]')==1&&await n('.ed [data-k^="O|"]')==0,'opening folded');
await p.keyboard.type(m);await shot('exists');ok((await v('.ed .go')).includes('اختيار '+m),'choose '+await v('.ed .go'));ok((await T('.ed .wn')).includes('يمكن اختياره'),'msg');await p.locator('.ed .go').click();await p.waitForTimeout(400);ok(await n('.ed')==0&&await n('.fd.on[data-v=ln0]')==1&&(await v('.sl')).includes(m),'picked, cursor on count');
const e0=(await DB()).E.length;
// قفل وفتح والفاتورة ناقصة
await K(['4']);await p.reload();await p.waitForTimeout(400);await C('العمليات','nav');ok(await n('.sl')==1,'kept');ok(await n('.fd.on')==0,'no active box');await shot('restored');await L('.fd[data-v=ln0]');await K(['8','8']);ok((await v('.fd[data-v=ln0]')).trim()=='88','88 not 488: '+await v('.fd[data-v=ln0]'));
// المبلغ البعيد
await L('.fd[data-v=lp0]');await K(['5','9']);await p.waitForTimeout(200);ok(await n('.ft .wn')==0,'quiet while typing');const sv=await p.locator('.ks2').boundingBox();await p.waitForTimeout(1000);ok((await T('.ft .wn')).startsWith(m+': البكشة بـ'),'names buyer '+await T('.ft .wn'));ok(await n('.pfx')==0,'no suggestion under 1000');ok(await n('.fd.odd[data-v=lp0]')==1,'orange');const s2=await p.locator('.ks2').boundingBox();ok(sv.y==s2.y&&sv.height==s2.height,'save did not move');await shot('odd');
await K(['0','0','0','0']);await p.waitForTimeout(1050);await shot('odd2');
await C('السائق').catch(()=>{});await save();await p.waitForTimeout(300);await shot('oddsaved');const t=await v('.tin');ok(t.includes('بعيد عن المعتاد')&&t.includes('تعديل')&&t.includes('تراجع'),'toast '+t);
await nav('الرئيسية');await L('.rwb[data-v=al]');await shot('alerts');ok((await T('[data-g=odd]')).includes(m),'alert row');const c0=await n('[data-g=odd] .wt2');await C('صحيح','[data-g=odd]');await p.waitForTimeout(100);ok(await n('[data-g=odd] .wt2')==c0-1,'confirmed row gone');
// الفرز بيعدّ البكش
const w=(await DB()).L.filter(r=>r.w);await L('.rwb[data-v=cf]');await shot('confirm');if(await n('[data-g=srt]')){const h=await T('[data-g=srt] h3');console.log(h);ok(!/^1 /.test(h),h)}
{const pl=await p.locator('.pl').boundingBox();for(const b of await p.locator('.cfg0 .wt2 button').all()){const q=await b.boundingBox();ok(q.x>pl.x+pl.width-1,'button away from + '+await b.innerText())}}
// مزرعة أخرى
await nav('الإعدادات');if(!await n('[data-v=client].sr'))await C(/الأسماء والأسعار/);await L('[data-v=client].sr');await L('[data-a=ed][data-v="client|"]');await p.fill('.ed [data-k=name]','عميل تجربة');await C('مزرعة أخرى','.ed');await p.waitForTimeout(200);ok(await p.evaluate(()=>document.activeElement.dataset.k)=='F1','focus new farm');await shot('farm2');await C('مزرعة أخرى','.ed');await p.keyboard.type('الشرقية');await p.locator('.ed .go').click();await p.waitForTimeout(200);
{const d=await DB(),c=d.E.find(e=>e.name=='عميل تجربة'&&e.kind=='client'),f=d.E.filter(e=>e.c==c?.id);ok(f.length==1&&f[0].def,'empty farms ignored '+JSON.stringify(f))}
// الملغاة
await op('coll');await C(/.+/,'#ppl .sg');await K(['7','7','7']);await save();r=(await last(1))[0];await nav('الحركة');await p.fill('#fq','777');await L('#flr .mv');await C('إلغاء الحركة');await C('تأكيد الإلغاء');await p.waitForTimeout(100);await nav('الحركة');await L('[data-a=flt][data-v=void]');await shot('void');ok(await n('#flr .mv')>=1&&(await T('#flr')).includes('777'),'voided listed');await L('#flr .mv');await p.waitForTimeout(100);ok(await n('.ov')==0,'read only');
// غلطة في السنة
await op('coll');await C(/.+/,'#ppl .sg');await K(['8','8']);await L('.kn');await L('.s0d');await p.fill('.dtr input','2006-12-20');await p.waitForTimeout(100);const nL=(await DB()).L.length;await save();await p.waitForTimeout(200);await shot('oldyear');ok((await DB()).L.length==nL&&(await T('.kpt')).includes('20/12/2006'),'asks once');await C('تعديل التاريخ');ok(await n('.dtr')==1,'date open');await shot('oldyear2');await save();await p.waitForTimeout(500);await C('حفظ بهذا التاريخ');await p.waitForTimeout(200);r=(await last(1))[0];ok(r.date=='2006-12-20'&&r.amt==88,'saved old');await C('تراجع','.tin');
// اسم من غير رقم مش مسودة
{const c=async()=>{await nav('الرئيسية');return +(await p.locator('.rwb[data-v=dr] .cn0').innerText())},c0=await c();await op('coll');await C(/النورس/,'#ppl');ok(await c()==c0,'name alone is no draft');await op('coll');if(await n('#ppl'))await C(/النورس/,'#ppl');await L('.fd[data-v=n]');await K(['5']);ok(await c()==c0+1,'typed number is')}
// وارد: خانة باينة
await op('in');await shot('in');ok((await v('.bx1 s'))=='0','faint zero');
});
