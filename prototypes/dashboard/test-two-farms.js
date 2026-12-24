// مزرعتين بيطلّعوا في نفس الوقت
require('./lib2').run('E6',async({p,shot,L,C,K,op,save,ok,last,T,nav})=>{
await op('sale');await C(/البحرية/,'.pp');await C(/المرسى/,'#lnl');await K(['5','0']);await shot('one');const see=async t=>p.evaluate(t=>{const m=document.querySelector('main').getBoundingClientRect();return[...document.querySelectorAll('.cho b,.stk.on b,main>.swh .cu')].some(e=>{const r=e.getBoundingClientRect();return e.textContent.includes(t)&&r.top>=m.top-2&&r.bottom<=m.bottom&&r.height>8})},t);ok(await see('البحرية'),'farm visible one');
await C('مزرعة تانية','.swh');await C(/زهران/,'.pp');await C(/بدير/,'#lnl');await K(['3','0']);await shot('two');ok(await see('زهران'),'farm visible two');ok(await p.locator('.swh [data-a=held]').first().evaluate(e=>{const r=e.getBoundingClientRect(),m=document.querySelector('main').getBoundingClientRect();return r.top>=m.top&&r.bottom<=m.bottom}),'switch reachable while typing');
ok((await T('.swh')).includes('البحرية')&&(await T('.swh')).includes('زهران'),'both names');
await L('.swh [data-a=held]');ok((await T('.cho')).includes('البحرية')&&(await T('.lns')).includes('50'),'one tap switch');
await L('.fd[data-v=ln0]');await K(['6','0']);await L('.swh [data-a=held]');ok((await T('.cho')).includes('زهران')&&(await T('.lns')).includes('30'),'back');
await C('مزرعة تانية','.swh');await C(/الكبيرة/,'.pp');await C(/بدير/,'#lnl');await K(['9']);await shot('three');ok(await p.locator('.swh [data-a=held]').count()==2,'three open');
await save();ok((await T('.tin')).includes('الكبيرة'),'farm in message');await shot('after');ok(await p.locator('.swh [data-a=held]').count()==2,'two left');
await C(/البحرية/,'.swh');ok((await T('.lns')).includes('60'),'edit kept');await save();const r=(await last(1))[0];ok(r.f=='f1'&&r.boxes==60,'right farm '+JSON.stringify(r));
await p.reload();await p.waitForTimeout(400);await L('.rwb[data-v=dr]');await shot('home');ok(await p.locator('.unf').count()==1&&(await T('.unf')).includes('زهران'),'last still there');
await L('.unf button');await save();ok((await last(1))[0].f=='f4','third saved')});
