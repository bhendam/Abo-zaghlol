// تصفية اتعدّلت فاتورتها: التنبيه وشاشة الدفع والمستحقات بنفس الرقم
require('./lib2').run('EM',async({p,shot,L,C,K,op,save,ok,DB,T,N})=>{
await op('settle');await C(/زهران/,'#ppl');await save();
const s=(await DB()).L.filter(r=>r.type=='settle').at(-1),sl=(await DB()).L.filter(r=>r.type=='sale'&&r.f==s.f&&r.amt&&s.ids.includes(r.id)).at(-1);ok(sl,'sale');await op('pay:farm');const nm0=x=>+x.match(/([\d,]{5,})/)[1].replace(/,/g,'');const t0=nm0(await p.locator('#ppl .sb',{hasText:'زهران'}).innerText());
await p.evaluate(id=>{const b=document.createElement('button');b.dataset.a='edit';b.dataset.v=id;b.id='zz';b.style.cssText='position:fixed;top:0;left:0;z-index:99;width:50px;height:50px';document.querySelector('#body').append(b)},sl.id);await L('#zz');await p.waitForTimeout(350);
await L('.fd[data-v=pr]');for(let i=0;i<8;i++)await K(['del']);const na=sl.amt-5000;await K([...String(na/1000),'000']);await shot('warn');const w=await T('.fl .wn'),n=+w.match(/ويصبح ([\d,]+)/)[1].replace(/,/g,'');await L('.fl [data-a=save]');await p.waitForTimeout(400);
const want=(t0-(s.net-n)).toLocaleString('en');
await op('pay:farm');await shot('tiles');const tile=await p.locator('#ppl .sb',{hasText:'زهران'}).innerText();await C(/زهران/,'#ppl');await shot('pay');const t=await T('.payx');console.log(n,want,tile.replace(/\n/g,' '),t.replace(/\s+/g,' '));ok(t.includes('بانتظار تأكيد التصفية'),'tag');ok(t.includes(want),'same number '+n+' '+t);ok(tile.includes(want),'tile')});
