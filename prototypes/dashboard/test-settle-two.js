// تصفية مزرعتين ورا بعض: عمولة كل واحدة ومصاريفها بتاعتها، ومفيش رقم بيتنقل
require('./lib2').run('EI',async({p,shot,L,C,K,op,save,ok,last,T,nav,DB})=>{let r;
await nav('الإعدادات');await L('[data-a=sg][data-v=lk]');await C('تجربة دفتر فارغ');
const f=(i,k)=>p.locator(`[data-b="${i}|${k}"]`);
const add=async(v,A)=>{await L(`.stc [data-v=${v}]`);for(let i=0;i<A.length;i++)await f(i,'name').fill(A[i]);await f(0,'name').focus();await p.waitForTimeout(100);await nav('الرئيسية')};
await add('client',['عميل أول','عميل تاني']);await add('merch',['صالة ألف','صالة باء']);
const sale=async(re,n,a)=>{await op('sale');if(await p.locator('.pl2').count())await L('.pl2');if(await p.locator('#ppl button',{hasText:re}).count())await p.locator('#ppl button',{hasText:re}).first().click();else{await C('دورة جديدة');await C(re,'#ncl')}await C(/ألف/,'#lnl');await K([...n]);await L('.kn');await K([...a]);await save()};
await sale(/أول/,'50',['6','0','000']);await sale(/تاني/,'50',['4','8','000']);
const F=async k=>(await T(`.fd[data-v=${k}] .n`)).replace(/,/g,'');
await op('settle');if(await p.locator('#ppl button').count())await p.locator('#ppl button',{hasText:/أول/}).click();ok(await F('n')=='2500','first '+await F('n'));
await L('.fd[data-v=xs]');await K(['3','0','0']);await save();r=(await last(1))[0];ok(r.type=='settle'&&r.comm==2500&&r.xd==300,'saved '+JSON.stringify(r));
await p.waitForTimeout(200);await shot('second0');if(await p.locator('#ppl button').count())await p.locator('#ppl button',{hasText:/تاني/}).click();await shot('second');
ok(await F('n')=='2000','second commission '+await F('n'));ok(await F('xs')=='0','second expenses '+await F('xs'));ok(!(await T('main')).includes('بإيدك')&&!(await T('main')).includes('فرق مصاريف'),'nothing typed');
// اتكتبت نسبة وبعدين اتغيّرت المزرعة: مابتتنقلش. وبيعة جديدة والتصفية مفتوحة: العمولة بتتحسب من جديد
await nav('الرئيسية');await sale(/تاني/,'10',['1','2','000']);await op('settle');if(await p.locator('#ppl button').count())await p.locator('#ppl button',{hasText:/تاني/}).click();await shot('more');ok(await F('n')=='2500','after a later sale '+await F('n'));
await sale(/أول/,'10',['1','2','000']);await op('settle');ok(await F('n')=='2500','kept');await L('.fd[data-v=pc]');await K(['5']);await L('.fd[data-v=xs]');await K(['7','0','0']);await L('.kn').catch(()=>{});await L('.pl2');await p.locator('#ppl button',{hasText:/أول/}).click();await shot('switched');ok(await F('n')=='500','typed percent did not follow '+await F('n'));ok(await F('xs')=='0','typed expenses did not follow '+await F('xs'));
await L('.fd[data-v=n]');await K(['7','0','0']);await L('.kn').catch(()=>{});await L('.kn').catch(()=>{});await C('طريقة الحساب');ok((await T('main')).includes('معدّلة'),'typed is said');await save();ok((await last(1))[0].comm==700,'typed kept');
});
