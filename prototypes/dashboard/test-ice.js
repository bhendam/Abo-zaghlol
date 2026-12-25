// التلج: أي عدد مكتوب بيتحسب مع الحفظ. الاقتراح اللي ماتلمسش بيفضل مستني والرسالة بتقول
require('./lib2').run('E5',async({p,mode,shot,L,C,K,op,save,ok,last,T,nav,err})=>{
const pick=re=>p.locator('.pp .sb',{hasText:re}).first().click();
await op('exp');await pick(/الجديدة/);await L('[data-v=q]');await K(['7','5']);await L('[data-v="c:0"]');await K(['3','0','0']);await shot('typed');await save();
await shot('toast');const t=await T('.tin');ok(t.includes('4,425')&&t.includes('بدون تأكيد'),'toast: '+t);
const a=await last(2);ok(a.map(r=>r.type).join()=='ice,exp'&&!a[0].wt&&a[0].q==75,'ice counted '+JSON.stringify(a));
// سحبة مسجّلة على المصنع، واتعدّل عددها في المصاريف
await op('exp');await pick(/البحرية/);await L('[data-v=q]');await K(['del','del','6','0']);await shot('wd');await save();const b=(await last(3)).findLast(r=>r.type=='ice');ok(b&&b.cf&&b.rep&&b.q==60,'withdrawal corrected and counted '+JSON.stringify(b));
await nav('الرئيسية');await shot('home')});
