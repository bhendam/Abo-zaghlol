// البحث والفلاتر في كل الحركة
require('./lib2').run('E9',async({p,shot,L,C,K,save,ok,DB,T,last})=>{
await C('دوّر في كل الحركة');await shot('all');const tot=async()=>+(await T('.fth b')).replace('عملية واحدة','1').replace('عمليتين','2').replace(/[^0-9]/g,''),rows=()=>p.locator('main .mv').allInnerTexts();const all=await tot();ok(all>20,'all');
await p.fill('#fq','107100');ok(await tot()==1&&(await rows())[0].includes('الكبيرة'),'by amount');await shot('amt');
await p.fill('#fq','النورس');await shot('sug');await L('#flr [data-a=fadd2]');const m=await tot();ok(m>3&&m<all,'by buyer');ok((await rows()).every(t=>t.includes('النورس')),'all his');
await p.fill('#fq','شاكر');await C(/كل مزارع شاكر/,'#flr');const mc=await tot();ok(mc>0&&mc<m,'buyer+client '+mc);await shot('two');
await C('النهارده','.fpc');const td=await tot();ok(td<=mc&&(await rows()).length==td,'today '+td);
await C('امسح الفلاتر');ok(await tot()==all,'cleared');await L('.tabs [data-v=fish]');await C('فاتورة بيع','.ops2');await C('الأسبوع','.fpc');await shot('saleweek');
const D=(await DB()).L,dead=new Set(D.flatMap(r=>[r.void,r.rep]).filter(Boolean)),x=new Date(Date.now()-6*864e5).toLocaleDateString('en-CA'),S=D.filter(r=>r.type=='sale'&&!dead.has(r.id)&&r.date>=x);const t=(await T('.fto')).replace(/,/g,'');ok(await tot()==S.length&&t.includes(String(S.reduce((a,r)=>a+r.boxes,0)))&&t.includes(String(S.reduce((a,r)=>a+r.amt,0))),'week totals '+t);
await C('من - لـ','.fpc');await shot('custom');await p.locator('[data-f=from]').fill(new Date().toLocaleDateString('en-CA'));await p.waitForTimeout(100);ok(await tot()<=S.length,'custom');
await p.locator('main .mv').first().click();ok(await p.locator('.fl .fd').count()>0,'tap edits');await L('.fl .fd[data-v=n]');await K(['3','3']);await save();ok((await last(1))[0].boxes==33&&await p.locator('.fpc .on').innerText()=='من - لـ','back to same filter');
await C('امسح الفلاتر');await L('.tabs [data-v=drv]');await C('الأسبوع','.fpc');ok((await T('.fwk')).includes('الخميس'),'driver week');await shot('drv')});
