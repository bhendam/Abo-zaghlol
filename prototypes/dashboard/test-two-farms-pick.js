// من السيناريو التالت: مافيش مزرعة بتتاخد لوحدها، واللي عندها بكش تظهر وتتفتح دورتها من مكانها، والرقم المكتوب يتحسب
require('./lib2').run('EG',async({p,shot,L,C,K,op,save,ok,last,T,nav,DB})=>{let r;
await nav('الإعدادات');await L('[data-a=sg][data-v=lk]');await C('تجربة دفتر فارغ');
const f=(i,k)=>p.locator(`[data-b="${i}|${k}"]`);
const add=async(v,A)=>{await L(`.stc [data-v=${v}]`);for(let i=0;i<A.length;i++)await f(i,'name').fill(A[i]);await f(0,'name').focus();await p.waitForTimeout(100);await nav('الرئيسية')};
await add('client',['عميل أول','عميل تاني','عميل تالت']);await add('merch',['صالة ألف','صالة باء']);await add('driver',['سائق ألف','سائق باء']);
await L('.stc [data-v=ice]');await f(0,'name').fill('مصنع ألف');await f(0,'sp').fill('45');await f(0,'fp').fill('50');await f(1,'name').focus();await p.waitForTimeout(100);
const out=async(re,n)=>{await op('out');await C(re,'.pp');await K([...n]);await save()};
await out(/أول/,'120');await op('sale');await shot('pick1');let t=await T('#ppl');ok(t.includes('عميل أول')&&t.includes('تفتح دورة')&&!t.includes('عميل تاني'),'farm with boxes shows: '+t);
await C(/عميل أول/,'#ppl');ok((await T('main')).includes('دورة جديدة'),'says cycle opens');await C(/ألف/,'#lnl');await K(['5','0']);await save();r=(await last(1))[0];const f1=r.f;ok(r.boxes==50,'saved');
await shot('after');ok(await p.locator('#ppl .sb').count()==1&&!await p.locator('.s0 .sh0').count(),'one open farm is NOT picked by itself');
await out(/تاني/,'100');await op('sale');await shot('pick2');t=await T('#ppl');ok(t.includes('عميل أول')&&t.includes('عميل تاني')&&!t.includes('عميل تالت'),'both: '+t);
await C(/عميل تاني/,'#ppl');await C(/باء/,'#lnl');await K(['4','5']);await save();r=(await last(1))[0];ok(r.f!=f1&&r.boxes==45,'right farm');
await op('exp');await shot('exp0');await C(/عميل تاني/,'#ppl');await L('[data-v=q]');ok(await p.locator('.pad .k').count()>0,'number pad opens');await K(['2','5']);await L('[data-v="c:0"]');await K(['6','0','0']);await shot('exp');ok((await T('.xt .tt0')).includes('1,850'),'total has typed ice '+await T('.xt .tt0'));await save();
const d=await DB(),X=d.L.filter(x=>['ice','exp'].includes(x.type)&&x.f==r.f);ok(X.length==2&&!X.some(x=>x.wt)&&X[0].q==25,'ice counted '+JSON.stringify(X));ok((await T('.tin')).includes('1,850'),'toast');await shot('done');
});
