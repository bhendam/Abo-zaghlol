// عدد تلج مكتوب من غير تأكيد: على المصنع بس، ومستني، ومابيضيعش
require('./lib2').run('E5',async({p,mode,shot,L,C,K,op,save,ok,last,T,nav,err})=>{
const pick=re=>p.locator('.pp .p',{hasText:re}).first().click();
await op('exp');await pick(/الجديدة/);await L('[data-v=q]');await K(['7','5']);await L('[data-v="c:0"]');await K(['3','0','0']);await save();
await shot('toast');const t=await T('.tin');ok(t.includes('300')&&t.includes('مستني تأكيدك'),'toast says pending: '+t);
const a=await last(2);ok(a.map(r=>r.type).join()=='ice,exp'&&a[0].wt&&a[0].q==75&&!a[0].cf,'waiting ice '+JSON.stringify(a));
await C('أكّد على المزرعة','.tin');const b=(await last(1))[0];ok(b.type=='ice'&&!b.wt&&b.cf&&b.rep==a[0].id&&b.q==75,'confirmed '+JSON.stringify(b));
await nav('الرئيسية');await shot('home')});
