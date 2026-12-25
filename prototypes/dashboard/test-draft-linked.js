// المسودة والفاتورة والبكش حركة واحدة: تعديل العدد من أي مكان يغيّر الباقي
require('./lib2').run('E7',async({p,shot,L,C,K,op,save,ok,DB,T,nav})=>{
await op('sale');await C(/القبلية/,'.pp');await p.fill('#pq','الدلتا');await C(/الدلتا/,'#lnl');await K(['7','0']);await save();
const id=async()=>(await DB()).L.filter(r=>r.type=='sale'&&r.f=='f2'&&r.m=='m10'&&!r.amt).pop().id;
const num=async()=>{const o={};await nav('الحسابات');await C('المزارع','.tabs');await p.fill('#q','شاكر');await p.locator('main .rw',{hasText:'القبلية'}).first().click();o.f=await T('.tot2 .bk');o.day=(await T('.dyg .bk'));o.n=await p.locator('.l3[data-v]').filter({hasText:'الدلتا'}).count();await L('header [data-a=back]');await C('المبايع','.tabs');await p.fill('#q','الدلتا');await p.locator('main .rw',{hasText:'الدلتا'}).first().click();o.m=await T('.tot2 .bk');await L('header [data-a=back]');await nav('الرئيسية');return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,+String(v).replace(/[^\d-]/g,'')]))};
const openCard=async()=>{if(await p.locator('.rwb[data-v=dr][aria-expanded=false]').count())await L('.rwb[data-v=dr]')};
const row=async()=>p.locator(`[data-a=edit][data-v="${await id()}"]`).first();
const a=await num();const seen=async(n,w)=>{await openCard();ok((await (await row()).innerText()).includes(String(n)),w+': draft card '+n);await nav('الحركة');await L('.tabs [data-v="bk"]');ok((await (await row()).innerText()).includes(String(n)),w+': boxes list');ok(await p.locator(`[data-v="${await id()}"]`).count()==1,w+': once');await L('.tabs [data-v=""]')};
const chk=async(d,w)=>{const b=await num();ok(b.f==a.f-d&&b.m==a.m+d&&b.day==a.day+d&&b.n==a.n,w+' '+JSON.stringify([a,b,d]))};
const setN=async n=>{await L('.fl .fd[data-v=n]');await K([...String(n)]);await save();await p.waitForTimeout(460)};
await openCard();await shot('drafts');await (await row()).click();await setN(75);await chk(5,'from draft');await seen(75,'from draft');
await nav('الحركة');await L('.tabs [data-v="bk"]');await (await row()).click();await shot('fromboxes');await setN(60);await nav('الرئيسية');await chk(-10,'from boxes');await seen(60,'from boxes');
await nav('الحسابات');await C('المزارع','.tabs');await p.fill('#q','شاكر');await p.locator('main .rw',{hasText:'القبلية'}).first().click();await shot('farmday');await (await row()).click();await setN(82);await nav('الرئيسية');await chk(12,'from farm day');await seen(82,'from farm day');
const L0=(await DB()).L,i=await id();await nav('الرئيسية');await openCard();await (await row()).click();await L('.fl .fd[data-v=pr]');await K(['9','0','000']);await save();const D=await DB();ok(D.L.length==L0.length+1&&D.L.at(-1).amt==90000&&D.L.at(-1).boxes==82&&D.L.at(-1).rep==i,'priced same record');await p.waitForTimeout(460);await chk(12,'priced');});
